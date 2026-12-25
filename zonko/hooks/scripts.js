// What a command really runs. "npm run check" and "bash scripts/check.sh" say nothing by themselves, so read what's behind them.
import { DOES_MORE, runsFile, runsScript, sensitive, shorten } from './classify.js'

const MOST_FILES = 10
const MOST_TEXT = 40_000

async function readOrNull($, path) {
  try { return await $.fs.read(path) } catch { return null }
}

// Everything a command starts: { group, entries }.
// group is an always-ask group, 'unsure' (keeps asking, but isn't in a group), or null when nothing stands out.
// entries maps each package.json script and file the command names to all the text behind it, or to null if that can't be read.
export async function behind($, tool, input, cwd) {
  const own = sensitive(tool, input)
  const entries = {}
  if (tool !== 'Bash' && tool !== 'PowerShell') return { group: own, entries }
  let group = own
  const worse = (found) => { if (found && (!group || group === 'unsure')) group = found }
  const follow = async (command, seen) => {
    let text = ''
    for (const name of runsScript(command)) {
      const key = `script:${name}`
      if (seen.has(key)) continue
      seen.add(key)
      let scripts = {}
      try { scripts = JSON.parse(await $.fs.read('package.json')).scripts ?? {} } catch { /* handled below */ }
      if (!scripts[name]) { worse('unsure'); text += `\n${key} missing`; continue }
      const parts = [`pre${name}`, name, `post${name}`].map((k) => String(scripts[k] ?? ''))
      text += `\n${key} ${JSON.stringify(parts)}`
      for (const part of parts.filter(Boolean)) {
        worse(sensitive('Bash', { command: part }))
        if (HIDES_MORE.test(part)) worse('unsure')
        text += await follow(part, seen)
      }
    }
    for (const file of runsFile(command)) {
      const key = `file:${file}`
      if (seen.has(key)) continue
      seen.add(key)
      const body = await readOrNull($, file)
      if (body === null || seen.size > MOST_FILES || body.length > MOST_TEXT) { worse('unsure'); text += `\n${key} unread`; continue }
      const shell = /\.(sh|ps1)$/i.test(file)
      // A saved script is held to its exact text. The project's own code changes all day, so for that
      // only a new sign counts: it starts deleting, paying, publishing or running other programs.
      const more = DOES_MORE.test(body)
      text += shell || file.startsWith('scripts/') ? `\n${key}\n${body}` : `\n${key} ${more ? 'does more' : 'plain'}`
      if (shell) {
        // A shell script is a list of commands, so it's held to the same groups as a typed command.
        const lines = body.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n')
        worse(sensitive('Bash', { command: lines }))
        if (HIDES_MORE.test(lines) || SHELL_MORE.test(lines)) worse('unsure')
        text += await follow(lines, seen)
      } else if (more) worse('unsure')
    }
    return text
  }
  const command = shorten(String(input?.command ?? '').replace(/\\/g, '/'), cwd)
  for (const name of runsScript(command)) entries[`script:${name}`] = await follow(`npm run ${name}`, new Set())
  for (const file of runsFile(command)) entries[`file:${file}`] = await follow(`node ${file}`, new Set())
  return { group, entries }
}

// Downloads, building a command out of text, and other ways to start a program that this can't follow.
const HIDES_MORE = /\b(curl|wget|Invoke-(WebRequest|RestMethod|Expression|Command)|iwr|irm|iex|eval|Start-Process|saps|nohup|ssh|scp|rsync|sudo|Set-ExecutionPolicy|New-Object|Add-Type|crontab|schtasks|base64|FromBase64String)\b|\b(node|python3?|py|ruby|php|bash|sh|pwsh|powershell)(\.exe)?\s+(-c|-e|-Command|-Enc\w*|-)(\s|$)/i
// Held against shell scripts only: a package.json build often copies a file or runs a tool with npx.
const SHELL_MORE = /\b(exec|source|xargs|chmod|chown|npx|pnpx|bunx|dlx|Set-Content|Out-File|Move-Item|Copy-Item|mv|cp|tee)\b|(^|[\n;&|]\s*)(\.\s|&\s*[$"'(]|["']?\$)|\bnpm\s+(i|install|add|exec)\b|\b(pnpm|yarn|bun)\s+(add|install)\b|\[(System\.)?(IO|Net|Reflection)\./i
