// Reads a shell line the way a shell would, so that a word is judged by what it does there.
// "vercel domains buy a.com" buys something. The same words in an echo, a commit message or a file name don't.

const MOST_DEPTH = 4
const SHELLS = /^(bash|sh|zsh|dash|ksh|pwsh|powershell)$/
const EVALS = /^(eval|iex|invoke-expression)$/
const PRINTS = /^(echo|printf|write-output|write-host|cat)$/
const LANGUAGES = /^(node|nodejs|tsx|ts-node|ts-node-esm|bun|deno|python[\d.]*|py|ruby|php|perl|elixir|lua|luajit|rscript|julia|groovy|kotlin|crystal|dart|swift)$/
const PACKAGES = /^(npm|pnpm|yarn|bun)$/
const KEYWORDS = /^(if|then|else|elif|do|while|until|time|!|\{|\}|\(|\))$/
const VERSION = /(?<=.)@[\w.^~-]+$/

// Splits text into commands: { words: [{ text, start, end }], start, end, piped, out: [file], heredoc }.
// Commands inside $( ) and backticks come out as commands of their own.
export function split(text, deep = 0) {
  if (deep > 12) return []
  const list = []
  const inner = []
  let words = []
  let word = null
  let from = 0
  let piped = false
  let out = []
  let expectFile = false
  let waiting = [] // heredocs whose text starts on the next line
  let last = null
  let hereString = false
  let given = null // the text after <<<

  const add = (c, i) => { word ??= { text: '', start: i, quoted: false }; word.text += c }
  const endWord = (i) => {
    if (!word) return
    const done = { ...word, end: i }
    if (expectFile) { out.push(done.text); expectFile = false } else if (hereString) { given = done; hereString = false } else words.push(done)
    word = null
  }
  const endCommand = (i, pipe = false) => {
    endWord(i)
    expectFile = false
    if (words.length || out.length) {
      last = { words, start: from, end: i, piped, out, heredoc: given }
      given = null
      list.push(last)
      for (const w of waiting) w.for ??= last
      piped = pipe
    } else if (!pipe) piped = false
    words = []
    out = []
  }
  // Where a $( or backtick ends. Quotes inside don't matter much here.
  const closing = (i, close) => {
    let deep = 1
    for (let j = i; j < text.length; j++) {
      if (text[j] === '\\') { j++; continue }
      if (close === ')' && text[j] === '(') deep++
      if (text[j] === close && --deep === 0) return j
    }
    return text.length
  }
  const nested = (i) => {
    const tick = text[i] === '`'
    const begin = tick ? i + 1 : i + 2
    const end = closing(begin, tick ? '`' : ')')
    inner.push(...split(text.slice(begin, end), deep + 1).map((c) => shift(c, begin)))
    add(text.slice(i, end + 1), i)
    return end
  }

  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (!word && !words.length && !out.length) from = i
    if (c === "'") {
      const end = text.indexOf("'", i + 1)
      if (end < 0) { add(c, i); continue }
      add(text.slice(i + 1, end), i)
      word.quoted = true
      i = end
    } else if (c === '"') {
      add('', i)
      word.quoted = true
      for (i++; i < text.length && text[i] !== '"'; i++) {
        if ((text[i] === '\\' || text[i] === '`') && /["$`\\]/.test(text[i + 1] ?? '')) add(text[++i], i)
        else if ((text[i] === '$' && text[i + 1] === '(') || (text[i] === '`' && text.indexOf('`', i + 1) > 0 && !/\s/.test(text[i + 1] ?? ' '))) i = nested(i)
        else add(text[i], i)
      }
    } else if (c === '$' && text[i + 1] === '(') i = nested(i)
    else if (c === '`' && /\r?\n/.test(text.slice(i + 1, i + 3))) i += text[i + 1] === '\r' ? 2 : 1 // PowerShell carries a line on
    else if (c === '`' && !word && text.indexOf('`', i + 1) > 0) i = nested(i)
    else if (c === '\\') {
      if (text[i + 1] === '\n') i++
      else if (/[\w.\\*-]/.test(text[i + 1] ?? '') && word) add(c, i) // a Windows path
      else if (i + 1 < text.length) add(text[++i], i)
    } else if (c === '<' && text[i + 1] === '<' && text[i + 2] !== '<') {
      const mark = /^<<-?\s*(['"]?)([\w-]+)\1/.exec(text.slice(i))
      if (!mark) { endWord(i); continue }
      endWord(i)
      waiting.push({ mark: mark[2], for: null })
      i += mark[0].length - 1
    } else if (c === '<' && text.startsWith('<<<', i)) {
      endWord(i)
      hereString = true
      i += 2
    } else if (c === '>' || c === '<') {
      if (word && /^\d$/.test(word.text)) word = null
      endWord(i)
      if (text[i + 1] === '>') i++
      if (text[i + 1] === '&') { i++; while (/[\d-]/.test(text[i + 1] ?? '')) i++; continue }
      expectFile = c === '>'
    } else if (c === '#' && !word && /^$|\s/.test(text[i - 1] ?? '')) {
      while (i + 1 < text.length && text[i + 1] !== '\n') i++
    } else if (c === '\n') {
      endCommand(i)
      for (const w of waiting) {
        const lines = text.slice(i + 1).split('\n')
        const at = lines.findIndex((l) => l.trim() === w.mark)
        const body = (at < 0 ? lines : lines.slice(0, at)).join('\n')
        const length = (at < 0 ? lines : lines.slice(0, at + 1)).join('\n').length
        if (w.for) w.for.heredoc = { text: body, start: i + 1, end: i + 1 + body.length }
        i += length
      }
      waiting = []
    } else if (c === '&' && text[i + 1] === '>') { /* &> file */ } else if (';|&'.includes(c)) {
      const pipe = c === '|' && text[i + 1] !== '|'
      endCommand(i, pipe)
      if (text[i + 1] === c) i++
    } else if ('(){}'.includes(c) && !(word && c !== ')' && c !== '(') && !(c === '{' && text[i + 1] === '}') && !(c === '}' && text[i - 1] === '{')) endCommand(i)
    else if (/\s/.test(c)) endWord(i)
    else add(c, i)
  }
  endCommand(text.length)
  return [...list, ...inner]
}

const shift = (c, by) => ({
  ...c, start: c.start + by, end: c.end + by,
  words: c.words.map((w) => ({ ...w, start: w.start + by, end: w.end + by })),
  heredoc: c.heredoc && { ...c.heredoc, start: c.heredoc.start + by, end: c.heredoc.end + by },
})

const slashes = (path) => path.replace(/\\/g, '/')
// "C:\Program Files\nodejs\node.exe" and "npm.cmd" are node and npm.
const nameOf = (word) => slashes(word).split('/').pop().replace(/\.(exe|cmd)$/i, '').toLowerCase()
const isPath = (word) => /[\\/]/.test(word) || /\.(sh|ps1|bat|cmd)$/i.test(word)

// Skips flags at the front. taking says which ones have their value in the next word.
function skipFlags(args, taking) {
  let i = 0
  while (i < args.length && args[i].startsWith('-') && args[i] !== '-') i += taking.test(args[i]) && !args[i].includes('=') ? 2 : 1
  return args.slice(i)
}

// Words that only start another command, and how many words belong to them.
const WRAPPERS = {
  sudo: (a) => skipFlags(a, /^-[ugpCRT]$/), doas: (a) => skipFlags(a, /^-[uC]$/), env: (a) => skipFlags(a, /^-[uC]$/), 'cross-env': (a) => a,
  timeout: (a) => skipFlags(a, /^-[sk]$/).slice(1), gtimeout: (a) => skipFlags(a, /^-[sk]$/).slice(1), nice: (a) => skipFlags(a, /^-n$/),
  nohup: (a) => a, command: (a) => (a[0]?.startsWith('-') ? [] : a), exec: (a) => a, builtin: (a) => a, setsid: (a) => a, caffeinate: (a) => skipFlags(a, /^-[tw]$/), stdbuf: (a) => skipFlags(a, /^$/),
  winpty: (a) => a, corepack: (a) => a, wsl: (a) => skipFlags(a, /^(-d|-u|--cd)$/), nodemon: (a) => (/\.[cm]?[jt]s$/.test(skipFlags(a, /^(-w|--watch|-e|--ext)$/)[0] ?? '') ? ['node', ...skipFlags(a, /^(-w|--watch|-e|--ext)$/)] : []), xargs: (a) => skipFlags(a, /^-[InPLdsE]$/), time: (a) => a,
  npx: (a) => skipFlags(a, /^(-p|--package)$/), pnpx: (a) => a, bunx: (a) => skipFlags(a, /^(-p|--package)$/), uvx: (a) => skipFlags(a, /^(--from|--with|-p)$/),
  watch: (a) => skipFlags(a, /^(-n|--interval)$/), entr: (a) => skipFlags(a, /^$/), flock: (a) => skipFlags(a, /^-[wE]$/).slice(1), parallel: (a) => skipFlags(a, /^(-j|--jobs|-n)$/).slice(0, a.includes(':::') ? skipFlags(a, /^(-j|--jobs|-n)$/).indexOf(':::') : undefined), direnv: (a) => (a[0] === 'exec' ? a.slice(2) : []), screen: (a) => skipFlags(a, /^-(\w*S|c)$/), 'systemd-run': (a) => skipFlags(a, /^$/),
  conda: (a) => (a[0] === 'run' ? skipFlags(a.slice(1), /^(-n|-p|--name|--prefix)$/) : []), mamba: (a) => (a[0] === 'run' ? skipFlags(a.slice(1), /^(-n|-p|--name|--prefix)$/) : []),
  dotenv: (a) => a.slice(a.indexOf('--') + 1), doppler: (a) => (a.includes('--') ? a.slice(a.indexOf('--') + 1) : a),
}
const RUNNERS = { poetry: 'run', uv: 'run', pipenv: 'run', bundle: 'exec', npm: 'exec', pnpm: 'exec', yarn: 'exec', bun: 'x', pdm: 'run', rye: 'run', hatch: 'run', mise: 'exec', volta: 'run' }
const VALUE_FLAGS = {
  node: /^(-r|--require|--import|--loader|--experimental-loader|--env-file|-C|--conditions)$/, python: /^-[WX]$/, deno: /^(-c|--config|--import-map)$/, bun: /^(-r|--preload|--env-file|--cwd|-c|--config)$/,
}
const BUILT_IN = /^(add|audit|bin|cache|ci|config|create|dedupe|dlx|exec|help|i|info|init|install|link|list|login|logout|ls|outdated|owner|pack|patch|prune|publish|rebuild|remove|rm|root|search|store|un|uninstall|unlink|up|update|upgrade|version|view|whoami|why|workspace|workspaces|x|pm|build)$/

const join = (dir, path) => tidy(path.replace(/^\$(\{?PWD\}?|PSScriptRoot|env:PWD)[\\/]/i, ''), dir)
const tidy = (path, dir) => (/^([a-z]:)?\//i.test(slashes(path)) || !dir ? slashes(path) : `${dir}/${slashes(path)}`).replace(/(^|\/)\.\//g, '$1').replace(/[^/]+\/\.\.\//g, '')

// What a command line starts, whatever it's wrapped in:
// { program, args } for a tool, { file } for a script, { script } for one in package.json, { target } for a Makefile, { code } for code typed right there.
// dir is the folder it runs in, when the line moves to another one first.
export function starts(text, dir = '', depth = 0) {
  if (depth > MOST_DEPTH) return []
  text = text.replace(/@\(([^()\n]*)\)/g, (_, items) => items.replace(/,/g, ' ')) // a PowerShell list
  const found = []
  const known = {} // X="..." a moment earlier, for $X
  const parts = split(text)
  // Lines that go into the timetable run later: "0 9 * * * node pay.js".
  if (parts.some((p) => p.words[0]?.text === 'crontab')) for (const p of parts) if (PRINTS.test(p.words[0]?.text ?? '')) for (const l of (p.heredoc?.text ?? p.words.slice(1).map((w) => w.text).join(' ')).split('\n')) { const job = /^\s*(?:@\w+|(?:[\d*,/-]+\s+){5})\s*(.+)$/.exec(l)?.[1]; if (job) found.push(...starts(job, dir, depth + 1)) }
  for (const [i, part] of parts.entries()) {
    const before = part.piped ? parts[i - 1] : null
    // A file that's poured into something that runs it.
    if (before && nameOf(before.words[0]?.text ?? '') === 'cat' && !before.heredoc && (LANGUAGES.test(nameOf(part.words[0]?.text ?? '')) || SHELLS.test(nameOf(part.words[0]?.text ?? '')))) for (const w of before.words.slice(1)) found.push({ file: join(dir, w.text), dir, shell: SHELLS.test(nameOf(part.words[0].text)) })
    // What's printed into it, for "echo ... | bash".
    const fed = part.heredoc?.text ?? (before && PRINTS.test(nameOf(before.words[0]?.text ?? '')) ? before.heredoc?.text ?? before.words.slice(1).map((w) => w.text).join(' ') : '')
    const words = part.words.flatMap((w) => { const name = /^[$@]\{?(\w+)\}?$/.exec(w.text)?.[1]; return name && Object.hasOwn(known, name) ? known[name] : [w.text.replace(/\$\{?(\w+)\}?(?=[\\/])/g, (all, n) => (Object.hasOwn(known, n) ? known[n].join(' ') : all))] })
    const set = /^\$?(\w+)=(.+)$/s.exec(words[0] ?? '') ?? (words[1] === '=' && /^\$\w+$/.test(words[0]) ? [0, words[0].slice(1), words.slice(2).join(' ')] : null)
    if (set) known[set[1]] = set[2].trim().split(/\s+/)
    while (words.length && (KEYWORDS.test(words[0]) || /^\w+=/.test(words[0]))) words.shift()
    if (/^\$[\w:]+$/.test(words[0] ?? '') && words[1] === '=') words.splice(0, 2) // $r = command
    if (/^\$[\w:]+=$/.test(words[0] ?? '')) words.shift()
    if (/^(cd|set-location|sl|pushd|push-location|chdir)$/i.test(words[0] ?? '')) { const to = words.slice(1).find((w) => !w.startsWith('-')); if (to) dir = join(dir, to).replace(/\/$/, ''); continue }
    found.push(...one(words, fed, dir, depth))
  }
  return found
}

function one(words, fed, dir, depth) {
  const again = (text) => starts(text, dir, depth + 1)
  for (let turns = 0; words.length && turns < 8; turns++) {
    while (words.length && /^\w+=/.test(words[0])) words = words.slice(1)
    while (/^\$\(/.test(words[0] ?? '')) words = words.slice(1)
    if (!words.length) return []
    const first = words[0]
    const name = nameOf(first).replace(VERSION, '')
    const args = words.slice(1)
    if (Object.hasOwn(WRAPPERS, name)) { words = WRAPPERS[name](args); continue }
    if (/^(start-process|saps|start)$/.test(name) && args.length) {
      const given = args.filter((a) => !/^-(FilePath|ArgumentList|NoNewWindow|Wait|PassThru)$/i.test(a))
      words = given.flatMap((a, i) => (i ? a.split(/[\s,]+/) : [a])).filter(Boolean)
      continue
    }
    if (Object.hasOwn(RUNNERS, name) || PACKAGES.test(name)) {
      let { rest, folder } = packageFlags(name, args)
      if (name === 'yarn' && rest[0] === 'workspace') { folder = rest[1] ?? ''; rest = rest.slice(2) }
      if (name === 'npm' && rest[0] === 'explore') { const at = rest.indexOf('--'); return at < 0 ? [] : one(rest.slice(at + 1), '', join(dir, rest[1] ?? ''), depth + 1) }
      if (rest[0] === RUNNERS[name] || rest[0] === 'dlx') { words = skipFlags(rest.slice(1), /^(-p|--package|--with)$/); if (words[0] === '--') words = words.slice(1); if (/\.py$/i.test(words[0] ?? '')) words = ['python', ...words]; continue }
      if (PACKAGES.test(name)) {
        const where = folder ? join(dir, folder).replace(/\/$/, '') : dir
        const run = /^(run|run-script)$/.test(rest[0])
        const script = run ? skipFlags(rest.slice(1), /^$/)[0] : rest[0]
        if (name === 'bun' && script && /\.(m?[jt]sx?|cjs)$/.test(script)) return [{ file: join(where, script), dir: where }]
        if (script && (run || /^(test|t|start|stop|restart)$/.test(script))) return [{ script: script === 't' ? 'test' : script, dir: where }]
        if (script && name !== 'npm' && !BUILT_IN.test(script)) return [{ script, dir: where, maybe: true }, { program: nameOf(script), args: rest.slice(1) }]
        return [{ program: name, args }]
      }
      return [{ program: name, args }]
    }
    if (/^(npm-run-all2?|run-s|run-p)$/.test(name)) return args.filter((a) => !a.startsWith('-')).map((script) => ({ script, dir }))
    if (name === 'nx' && /^(g|generate|add|graph|migrate|show|init|reset|report|list)$/.test(args[0])) return []
    if (/^(turbo|nx|lerna)$/.test(name)) return args.filter((a) => !a.startsWith('-') && a !== 'run').map((script) => ({ script: script.split(':').pop(), dir }))
    if (name === 'concurrently') return args.filter((a) => !a.startsWith('-')).flatMap((a) => again(a.replace(/^(npm|pnpm|yarn|bun):/, '$1 run ')))
    if (name === 'find') { const at = args.findIndex((a) => /^-(exec|execdir|ok)$/.test(a)); return at < 0 ? [{ program: name, args }] : one(args.slice(at + 1), '', dir, depth + 1) }
    if (name === 'ssh') { const rest = skipFlags(args, /^-[bcDEeFIiJLlmOopQRSWw]$/).slice(1); return rest.length ? again(rest.join(' ')) : [{ program: name, args }] }
    if (name === 'osascript') return args.flatMap((a) => [...a.matchAll(/do shell script\s+"((?:\\.|[^"\\])*)"/g)].flatMap((m) => again(m[1].replace(/\\"/g, '"'))))
    if (/^(docker|podman|docker-compose|kubectl|nerdctl)$/.test(name)) return [{ program: name, args }, ...inBox(name, args, dir, depth)]
    if (name === 'tmux') { const at = args.findIndex((a) => /^(new|new-session|neww|new-window|split-window|send-keys|send)$/.test(a)); return at < 0 ? [] : skipFlags(args.slice(at + 1), /^-[sntcxyeF]$/).flatMap((a, i, all) => (i && !/\s/.test(a) ? [] : again(/\s/.test(a) ? a : all.join(' ')))) }
    if (name === 'modal' && args[0] === 'run') return [{ program: name, args }, ...args.slice(1).filter((a) => /\.py\b/.test(a)).slice(0, 1).map((a) => ({ file: join(dir, a.replace(/::.*$/, '')), dir }))]
    if (/^(pm2|forever)$/.test(name) && /^(start|restart)$/.test(args[0]) && /\.([cm]?[jt]s|py|sh)$/.test(args[1] ?? '') && !/config\./.test(args[1])) return [{ file: join(dir, args[1]), shell: /\.sh$/.test(args[1]), dir }]
    if (/^(at|batch)$/.test(name)) return again(fed)
    if (EVALS.test(name)) return again(args.join(' ') || fed)
    if (name === 'cmd') { const at = args.findIndex((a) => /^\/[ck]$/i.test(a)); return at < 0 ? [] : again(args.slice(at + 1).join(' ')) }
    if (name === 'source' || name === '.') return args.length ? [{ file: join(dir, args[0]), shell: true, dir }] : []
    if (SHELLS.test(name)) {
      if (/sh$/.test(name) && !/^p/.test(name) && args[0] === '-n') return [] // only reads it for mistakes
      for (let i = 0; i < args.length; i++) {
        const a = args[i]
        if (/^-(c|lc|ec|xc|command)$/i.test(a)) return again(args.slice(i + 1, /^p/.test(name) ? undefined : i + 2).join(' '))
        if (/^-e(nc\w*)?$/i.test(a) && /^p/.test(name)) return again(decode(args[i + 1] ?? ''))
        if (/^-(executionpolicy|ex|ep|windowstyle|w|o|version|configurationname)$/i.test(a)) { i++; continue }
        if (!a.startsWith('-')) return [{ file: join(dir, a), shell: true, dir }]
      }
      return again(fed)
    }
    if (LANGUAGES.test(name)) {
      const kind = /^py/.test(name) ? 'python' : /^(node|ts|nodejs)/.test(name) ? 'node' : name
      let test = false
      if (args.some((a) => a === '--check') || (/^(node|ruby|perl)$/.test(name) && args[0] === '-c') || (name === 'php' && args[0] === '-l')) return [] // only reads it for mistakes
      for (let i = 0; i < args.length; i++) {
        const a = args[i]
        if (kind === 'deno' && i === 0) { if (a === 'eval') return [{ code: args.slice(1).join(' '), dir }]; if (a !== 'run') return [{ program: name, args }]; continue }
        if (kind === 'node' && a === 'watch') continue
        if (a === '--test') test = true
        if ((kind === 'python' && a === '-c') || (kind !== 'python' && /^(-e|-p|-pe|-r|--eval|--print)$/.test(a) && !(kind === 'node' && a === '-r'))) return [{ code: args[i + 1] ?? '', dir }]
        if (kind === 'python' && a === '-m') return [{ program: args[i + 1] ?? '', args: args.slice(i + 2) }, { file: join(dir, `${(args[i + 1] ?? '').replace(/\./g, '/')}.py`), dir }]
        if (VALUE_FLAGS[kind]?.test(a)) { i++; continue }
        if (a === '-') return [{ code: fed, dir }]
        if (!a.startsWith('-')) return test ? [] : [{ file: join(dir, a), dir }]
      }
      return fed ? [{ code: fed, dir }] : []
    }
    // "go run ." and "cargo run" run the program in this folder.
    if (name === 'go' && args[0] === 'run') { const at = skipFlags(args.slice(1), /^-(C|tags|ldflags|exec)$/)[0] ?? '.'; return [{ file: join(dir, /\.go$/.test(at) ? at : `${at.replace(/\/$/, '')}/main.go`), dir }] }
    if (name === 'cargo' && /^(run|r)$/.test(args[0])) { const bin = args[args.indexOf('--bin') + 1]; return [{ file: join(dir, args.includes('--bin') ? `src/bin/${bin}.rs` : args.includes('--example') ? `examples/${args[args.indexOf('--example') + 1]}.rs` : 'src/main.rs'), dir }] }
    if (name === 'kotlinc' && args.includes('-script')) return [{ file: join(dir, args[args.indexOf('-script') + 1] ?? ''), dir }]
    if (name === 'java' && /\.java$/.test(args.find((a) => !a.startsWith('-')) ?? '')) return [{ file: join(dir, args.find((a) => !a.startsWith('-'))), dir }]
    if (name === 'dotnet' && args[0] === 'run') { const at = args.indexOf('--project'); return [{ file: join(dir, at < 0 ? 'Program.cs' : `${args[at + 1].replace(/[\\/]?[^\\/]*\.csproj$/, '') || '.'}/Program.cs`), dir }] }
    if (/^(make|gmake|just)$/.test(name)) {
      if (args.some((a) => /^(-n|--dry-run|--just-print)$/.test(a))) return []
      const at = args.findIndex((a) => /^(-C|--directory)$/.test(a))
      const where = at >= 0 ? join(dir, args[at + 1] ?? '') : dir
      const targets = args.filter((a, i) => !a.startsWith('-') && !a.includes('=') && !/^-[CfIj]$/.test(args[i - 1] ?? ''))
      return (targets.length ? targets : ['']).map((target) => ({ target, dir: where }))
    }
    // "op run -- node a.js": a tool nobody listed that starts what comes after the dashes.
    const dashes = args.indexOf('--')
    if (dashes >= 0 && [LANGUAGES, SHELLS, PACKAGES, /^npx$/].some((r) => r.test(nameOf(args[dashes + 1] ?? '')))) { words = args.slice(dashes + 1); continue }
    if (isPath(first) && !/^([a-z]:)?\/(usr|bin|opt|sbin|program)/i.test(slashes(first)) && !/\.exe$/i.test(first)) return [{ file: join(dir, first), shell: /\.(sh|ps1|bat|cmd)$/i.test(first), dir }, { program: name, args }]
    return [{ program: name, args }]
  }
  return []
}

// The command that runs inside a container. Its folders aren't these, but /w/tools/a.js often is tools/a.js.
function inBox(name, args, dir, depth) {
  const at = args.findIndex((a) => /^(run|exec)$/.test(a))
  if (at < 0) return []
  const rest = args.slice(at + 1)
  const dashes = rest.indexOf('--')
  const words = dashes >= 0 ? rest.slice(dashes + 1) : skipFlags(rest, /^(-[velpwuhnmc]|--(name|env|env-file|volume|publish|workdir|user|network|mount|platform|entrypoint|label|memory|cpus|gpus|namespace|container))$/).slice(1)
  const mounts = rest.flatMap((a) => /^(?:\$\{?PWD\}?|\$\(pwd\)|\.):(\/[\w./-]+)/.exec(a)?.[1].replace(/\/$/, '') ?? [])
  return one(words.map((w) => mounts.reduce((path, m) => (path.startsWith(`${m}/`) ? path.slice(m.length + 1) : path), w)), '', dir, depth + 1)
}

// "npm --prefix shop run go" and "pnpm -C shop go" run in another folder.
function packageFlags(name, args) {
  const rest = []
  let folder = ''
  for (let i = 0; i < args.length; i++) {
    const to = /^(--prefix|--dir|--cwd)=(.+)$/.exec(args[i])
    if (to) folder = to[2]
    else if (/^(-w|--workspace)$/.test(args[i])) folder = args[++i] ?? ''
    else if (/^(--prefix|--dir|--cwd|-C)$/.test(args[i])) folder = args[++i] ?? ''
    else if (args[i] === '--') { rest.push(...args.slice(i)); break } else if (!rest.length && /^(--filter|-F|--loglevel)$/.test(args[i])) i++
    else if (rest.length || !args[i].startsWith('-')) rest.push(args[i])
  }
  return { rest, folder }
}

// PowerShell takes a whole command as base64 of UTF-16.
function decode(text) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const bytes = []
  let bits = 0
  let held = 0
  for (const c of text.replace(/=+$/, '')) {
    const n = letters.indexOf(c)
    if (n < 0) return ''
    held = (held << 6) | n
    bits += 6
    if (bits >= 8) { bits -= 8; bytes.push((held >> bits) & 255) }
  }
  let out = ''
  for (let i = 0; i + 1 < bytes.length; i += 2) out += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8))
  return out
}

const NAMES_ONLY = /\.(tsx?|jsx?|mjs|cjs|css|scss|html|svelte|vue|astro|mdx?|png|jpe?g|svg|gif|webp|mp4)$/i
const NOTES = /\.(mdx?|txt|csv|tsx?|jsx?|css|scss|html|svelte|vue|astro)$/i
const SEARCHES = /^(grep|egrep|fgrep|rg|ag|ack|findstr|select-string|sls)$/

// The line without the words that are only text there: what's printed, searched for, committed as a message or written into a note,
// and the names of source files. What's left is what the line does.
export function withoutText(text) {
  const parts = split(text)
  const names = parts.map((p) => nameOf(p.words[0]?.text ?? ''))
  // Text that's handed to something that runs it isn't only text.
  const runs = names.some((n) => SHELLS.test(n) || EVALS.test(n) || LANGUAGES.test(n) || /^(source|\.|xargs|parallel|cmd|chmod)$/.test(n)) || parts.some((p) => isPath(p.words[0]?.text ?? '') && !/\.exe$/i.test(p.words[0].text))
  const blank = []
  const hide = (w) => { if (!/\$\(|`/.test(text.slice(w.start, w.end))) blank.push(w) }
  for (const [i, part] of parts.entries()) {
    const [, ...args] = part.words
    const sub = args[0]?.text
    const notes = part.out.every((f) => NOTES.test(f) || f === '/dev/null')
    if (/^(echo|printf|write-output|write-host)$/.test(names[i]) && !runs && notes) args.filter((w) => w.quoted).forEach(hide)
    if (part.heredoc && !runs && notes && (/^(cat|tee)$/.test(names[i]) || (names[i] === 'git' && sub === 'commit'))) hide(part.heredoc)
    if (SEARCHES.test(names[i])) { const word = args.find((w, k) => !w.text.startsWith('-') || /^-(e|pattern)$/i.test(args[k - 1]?.text ?? '')); if (word) hide(word) }
    if (names[i] === 'git') {
      args.forEach((w, k) => { if (/^(-a?m|--message|--grep|-S|-G|--author)$/.test(args[k - 1]?.text ?? '')) hide(w) })
      const at = args.findIndex((w) => /^(-b|-B|-c|-C)$/.test(w.text))
      if (/^(checkout|switch)$/.test(sub) && at > 0 && args[at + 1]) hide(args[at + 1])
      if (/^(switch|merge)$/.test(sub) && args.length === 2) hide(args[1])
    }
    if (/^(npx|npm|pnpm|yarn|bun|jest|vitest|playwright|mocha)$/.test(names[i])) args.forEach((w, k) => { if (/^(-t|-g|--grep|--testNamePattern)$/.test(args[k - 1]?.text ?? '')) hide(w) })
    if (names[i] === 'mkdir') args.forEach(hide)
    const runner = LANGUAGES.test(names[i]) || SHELLS.test(names[i]) || isPath(part.words[0]?.text ?? '')
    const tool = args[names[i] === 'npx' ? 0 : -1]?.text ?? ''
    if (!runner && !LANGUAGES.test(tool)) args.filter((w) => NAMES_ONLY.test(w.text)).forEach(hide)
  }
  let out = ''
  let at = 0
  for (const w of blank.sort((a, b) => a.start - b.start)) {
    if (w.start < at) continue
    out += `${text.slice(at, w.start)}_`
    at = w.end
  }
  return out + text.slice(at)
}
