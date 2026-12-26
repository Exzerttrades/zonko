// What a command really runs. "npm run check" and "bash scripts/check.sh" say nothing by themselves, so read what's behind them.
import { DOES_MORE, runsFile, runsScript, sensitive, shorten } from './classify.js'
import { follow as followMoney } from './money.js'

const MOST_FILES = 10
const MOST_TEXT = 40_000

// Installing runs these scripts of the project too, without naming them.
const INSTALL = /(?:^|[\s;&|(])(?:npm|pnpm|yarn|bun)\s+(?:ci|install|i)(?=\s*(?:$|[;&|)<>]|\s-|\d>))/i
const ALONG = ['preinstall', 'install', 'postinstall', 'preprepare', 'prepare', 'postprepare']
const LISTS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'overrides', 'resolutions', 'workspaces', 'pnpm', 'trustedDependencies']
export const installs = (rule) => INSTALL.test(/^\w+\((.*)\)$/.exec(rule)?.[1] ?? '')

const slashes = (path) => String(path ?? '').replace(/\\/g, '/').replace(/(.)\/+$/, '$1')
const isWhole = (path) => /^(\/|[a-z]:\/)/i.test(path)
function join(dir, path) {
  if (isWhole(path)) return path
  const parts = dir.split('/')
  for (const part of path.split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/') || '/'
}

// The parts of a command, each with the folder it runs in. That's null where the folder can't be told.
const MOVES = /^\s*[({]?\s*(?:cd|chdir|pushd|sl|Set-Location|Push-Location)\s+(?:(?:--|-Path|-LiteralPath|\/d)\s+)?(?:"([^"]*)"|'([^']*)'|(\S+?))\s*[)}]?\s*$/i
function placed(command, start, unknown) {
  let dir = start
  return command.split(/&&|\|\||[;\n]/).map((text) => {
    const found = MOVES.exec(text)
    if (!found) return { text, dir }
    const to = slashes(found[1] ?? found[2] ?? found[3])
    dir = /[$`%*?~]|^-$/.test(to) || dir === null ? unknown(dir) : join(dir, to)
    return { text: '', dir }
  })
}

async function readOrNull($, path) {
  try { return await $.fs.read(path) } catch { return null }
}

// Everything a command starts: { group, entries }.
// group is an always-ask group, 'unsure' (keeps asking, but isn't in a group), or null when nothing stands out.
// where is the file that spends, if it's in one.
// texts is what's in the files it starts, for the check against what the person asked for. It isn't kept.
// moved is true when it starts in another folder than the project's.
// entries maps each package.json script and file the command names to all the text behind it, or to null if that can't be read.
export async function behind($, tool, input, cwd) {
  const own = sensitive(tool, input)
  const entries = {}
  if (tool !== 'Bash' && tool !== 'PowerShell') return { group: own, entries }
  let group = own
  const worse = (found) => { if (found && (!group || group === 'unsure')) group = found }
  // Claude may have stepped into another folder with an earlier cd, and that's where this one runs.
  let stands
  try { stands = slashes(await $.session.cwd()) } catch { /* then it's the project's own */ }
  const root = slashes(cwd)
  const start = stands || root
  const moved = start.toLowerCase() !== root.toLowerCase()
  const at = (dir, file) => (dir === start ? file : join(dir, file))
  const read = (dir, file) => (dir === null ? null : readOrNull($, at(dir, file)))
  const scriptsIn = async (dir) => {
    try { return JSON.parse(await read(dir, 'package.json')) ?? {} } catch { return {} }
  }
  const body = async (part, seen, dir) => {
    worse(sensitive('Bash', { command: part }))
    if (HIDES_MORE.test(part)) worse('unsure')
    return follow(part, seen, dir)
  }
  const script = async (name, seen, dir) => {
    const key = `script:${name}`
    if (seen.has(`${dir} ${key}`)) return ''
    seen.add(`${dir} ${key}`)
    const { scripts = {} } = await scriptsIn(dir)
    if (!scripts[name]) { worse('unsure'); return `\n${key} missing` }
    const parts = [`pre${name}`, name, `post${name}`].map((k) => String(scripts[k] ?? ''))
    let text = `\n${key} ${JSON.stringify(parts)}`
    for (const part of parts.filter(Boolean)) text += await body(part, seen, dir)
    return text
  }
  const install = async (seen, dir) => {
    if (seen.has(`${dir} install`)) return ''
    seen.add(`${dir} install`)
    const project = await scriptsIn(dir)
    const parts = ALONG.map((k) => String(project.scripts?.[k] ?? ''))
    let text = `\ninstall ${JSON.stringify([parts, LISTS.map((k) => project[k] ?? null)])}`
    // Where the packages come from counts too. Only the addresses are looked at, without any name or password in them.
    const from = [...String(await read(dir, '.npmrc') ?? '').matchAll(/^\s*((?:@[\w.-]+:)?registry)\s*=\s*(\S+)/gim)].map((m) => `${m[1]}=${m[2].replace(/\/\/[^/]*@/, '//')}`)
    if (from.length) text += `\nfrom ${from.join(' ')}`
    for (const part of parts.filter(Boolean)) text += await body(part, seen, dir)
    return text
  }
  const started = async (file, seen, dir) => {
    const key = `file:${file}`
    if (seen.has(`${dir} ${key}`)) return ''
    seen.add(`${dir} ${key}`)
    const said = await read(dir, file)
    if (said === null || seen.size > MOST_FILES || said.length > MOST_TEXT) { worse('unsure'); return `\n${key} unread` }
    const shell = /\.(sh|ps1)$/i.test(file)
    // A saved script is held to its exact text. The project's own code changes all day, so for that
    // only a new sign counts: it starts deleting, paying, publishing or running other programs.
    const more = DOES_MORE.test(said)
    const text = shell || file.startsWith('scripts/') ? `\n${key}\n${said}` : `\n${key} ${more ? 'does more' : 'plain'}`
    if (!shell) { if (more) worse('unsure'); return text }
    // A shell script is a list of commands, so it's held to the same groups as a typed command.
    const lines = said.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
    if (SHELL_MORE.test(lines)) worse('unsure')
    return text + await body(lines, seen, dir)
  }
  const follow = async (command, seen, from) => {
    let text = ''
    // Inside a script, a folder that can't be told is most often the script's own.
    const parts = placed(command, from, (dir) => dir)
    for (const part of parts) for (const name of runsScript(part.text)) text += await script(name, seen, part.dir)
    for (const part of parts) if (INSTALL.test(part.text)) text += await install(seen, part.dir)
    for (const part of parts) for (const file of runsFile(part.text)) text += await started(file, seen, part.dir)
    return text
  }
  const typed = String(input?.command ?? '')
  const line = typed.replace(/\\/g, '/')
  const add = (key, text) => { entries[key] = Object.hasOwn(entries, key) && entries[key] !== text ? `${entries[key]}${text}` : text }
  for (const part of placed(line, start, () => null)) {
    const command = shorten(part.text, cwd)
    for (const name of runsScript(command)) add(`script:${name}`, await script(name, new Set(), part.dir))
    if (INSTALL.test(command)) add('install', await install(new Set(), part.dir))
    // A file named by its full path is the same one from any folder.
    for (const file of runsFile(command)) add(`file:${file}`, await started(file, new Set(), line.toLowerCase().includes(`${root}/${file}`.toLowerCase()) ? root : part.dir))
  }
  // Spending is looked for further than the rest: through other folders, files that files bring in, make, and scripts started by scripts.
  const look = (path) => (sensitive('Read', { file_path: path }) ? null : readOrNull($, path))
  const short = shorten(typed, start)
  let { spends, where, texts } = await followMoney(look, short)
  if (!spends && entries.install) {
    for (const part of placed(short.replace(/\\/g, '/'), '.', () => null)) {
      if (spends || part.dir === null || !INSTALL.test(part.text)) continue
      const { scripts = {} } = await scriptsIn(join(start, part.dir))
      const go = part.dir === '.' ? '' : `cd "${part.dir}" && `
      const more = await followMoney(look, go + ALONG.filter((k) => scripts[k]).map((k) => `npm run ${k}`).join(' && '))
      ;({ spends, where } = more)
      texts = { ...texts, ...more.texts }
    }
  }
  return { group: spends ? 'money' : group, entries, texts, where, moved }
}

// Downloads, building a command out of text, and other ways to start a program that this can't follow.
const HIDES_MORE = /\b(curl|wget|Invoke-(WebRequest|RestMethod|Expression|Command)|iwr|irm|iex|eval|Start-Process|saps|nohup|ssh|scp|rsync|sudo|Set-ExecutionPolicy|New-Object|Add-Type|crontab|schtasks|base64|FromBase64String)\b|\b(node|python3?|py|ruby|php|bash|sh|pwsh|powershell)(\.exe)?\s+(-c|-e|-Command|-Enc\w*|-)(\s|$)/i
// Held against shell scripts only: a package.json build often copies a file or runs a tool with npx.
const SHELL_MORE = /\b(exec|source|xargs|chmod|chown|npx|pnpx|bunx|dlx|Set-Content|Out-File|Move-Item|Copy-Item|mv|cp|tee)\b|(^|[\n;&|]\s*)(\.\s|&\s*[$"'(]|["']?\$)|\bnpm\s+(i|install|add|exec)\b|\b(pnpm|yarn|bun)\s+(add|install)\b|\[(System\.)?(IO|Net|Reflection)\./i
