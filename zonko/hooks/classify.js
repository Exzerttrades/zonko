// Decides two things about a request: is it one that must always reach a person,
// and if not, what is the narrowest Claude Code permission rule that covers it.

export const ALWAYS = [
  { id: 'money', title: 'Money', text: 'payments, crypto wallets, buying domains' },
  { id: 'secrets', title: 'Passwords and keys', text: '.env files, private keys, wallet keys' },
  { id: 'publish', title: 'Publishing', text: 'putting a site live, pushing code, releases' },
  { id: 'delete', title: 'Deleting', text: 'removing files or throwing work away' },
]

const COMMANDS = {
  money: /\b(stripe|paypal|solana(-keygen)?|spl-token|coinbase|metamask|phantom|hardhat|anchor)\b|\b(cast|forge)\s+(send|create|script)\b|\bdomains?\s+(buy|add|transfer)\b|\b(buy|purchase|checkout-session|payout|refund)\b/i,
  secrets: /(^|[\s/\\'"=])\.(env|npmrc|netrc|pgpass|git-credentials)\b|\.(pem|key|p12|pfx|kdbx)\b|\.(ssh|aws|gnupg|kube)\b|\.docker[/\\]config|\bid_(rsa|ed25519|ecdsa)\b|\bprintenv\b|(^|[;&|]\s*)(env|export|set|declare\s+-x)\s*($|[;&|])|\benv:|\b(Get-Credential|cmdkey|keychain|mnemonic|find-generic-password)\b|\b(credentials?|passwords?|secrets?)\b|\bwallet\.json\b|\bseed[ -]?phrase\b|\b(auth|access-token)\s+(token|print)\b|\bprint-access-token\b|\b(op\s+read|pass\s+show|bw\s+get)\b|\baws\s+configure\b/i,
  delete: /(^|[\s;&|/'"(])(rm|rmdir|del|erase|rd|unlink|shred|truncate|rimraf|Remove-Item|ri|Clear-Content|Clear-RecycleBin|Format-Volume|dropdb|rmi|diskpart|dd)\b|\bformat\s+[a-z]:|\s-delete\b|\s--delete\b|\bdelete\s+from\b|\bdrop\s+(table|database|schema)\b|\b(kubectl|reg|sc)\s+delete\b|\bdestroy\b|\b(rmSync|unlinkSync|rmtree)\b|\bprune\b|\buninstall\b|\s\/MIR\b|\bcipher\b.*\/w|\bdown\b.*\s(-v|--volumes)\b|\b(migrate|db)[\s:]+(reset|drop)\b|\bmanage\.py\s+flush\b|\b(make|gradle|mvn|cargo|flutter)\s+clean\b|\bgit\b.*\b(reset|clean|restore|rebase|filter-branch|filter-repo|gc)\b|\bgit\b.*\b(stash\s+(drop|clear)|reflog\s+(expire|delete)|worktree\s+remove|update-ref\s+-d|(branch|tag)\s+(-d|--delete)|commit\b.*--amend)\b|\bgit\b.*\b(checkout|switch)\s+(.*\s)?(--|-f|--force|--discard-changes|\.)(\s|$)/i,
  publish: /\bgit\b.*\b(push|set-url)\b|\b(vercel|netlify|wrangler|firebase|surge|flyctl|fly|heroku|railway|amplify|serverless|gh-pages|vsce|clasp|terraform|pulumi|cdk|helm|gcloud|ansible-playbook)\b|\bkubectl\s+(apply|create|replace|rollout)\b|\b(sam|az)\s+\w+|\b(npm|pnpm|yarn|bun|cargo|docker|gem|twine|poetry)\b.*\b(publish|unpublish|push|upload|dist-tag)\b|\b(deploy|release|publish)\b|\b(gh|glab)\s+(pr|mr|repo|gist|workflow|api|issue)\b|\baws\s+s3\b|\bgsutil\b|\b(sendmail|Send-MailMessage)\b/i,
}
const SECRET_FILE = /(^|[/\\])\.(env|npmrc|netrc|pgpass)(\.|$)|\.(pem|key|p12|pfx|kdbx)$|[/\\]\.(ssh|aws|gnupg)[/\\]|(^|[/\\])id_(rsa|ed25519|ecdsa)|credentials?(\.|$)|[/\\]solana[/\\].*\.json$/i
const MONEY_TOOL = /stripe|paypal|payment|purchase|refund|buy|wallet|checkout/i

const isShell = (tool) => tool === 'Bash' || tool === 'PowerShell'
const isFile = (tool) => ['Read', 'Edit', 'Write', 'NotebookEdit'].includes(tool)
const fileOf = (input) => String(input?.file_path ?? input?.notebook_path ?? '')

// The always-ask group a request belongs to, or null.
export function sensitive(tool, input) {
  if (isShell(tool)) {
    // A commit message can mention passwords or releases without touching any.
    const command = String(input?.command ?? '').replace(/(\bgit\s+commit\b[^;&|]*?\s-a?m\s+)("[^"$`]*"|'[^']*')/gi, '$1')
    const unquoted = command.replace(/['"`^\\]/g, '') // r''m and \rm are still rm
    return Object.keys(COMMANDS).find((id) => COMMANDS[id].test(command) || COMMANDS[id].test(unquoted)) ?? null
  }
  if (isFile(tool)) return SECRET_FILE.test(fileOf(input)) ? 'secrets' : null
  if (tool.startsWith('mcp__') && MONEY_TOOL.test(tool)) return 'money'
  return null
}

// Only everyday project commands can be learned. Anything not on this list keeps asking, however often it's approved.
const ROUTINE = [
  /^(npm|pnpm|yarn|bun)\s+(test|start|(run|run-script)\s+[\w:.-]+)(\s|$)/,
  /^(npm\s+(ci|install)|(pnpm|yarn|bun)\s+install)$/, // what the project already lists, never a new package
  /^(node|tsx|ts-node|python3?|py|ruby|php)\s+[\w./-]+\.(js|mjs|cjs|ts|py|rb|php)(\s|$)/,
  /^(python3?|py)\s+-m\s+(pytest|unittest|mypy|ruff|black)(\s|$)/,
  /^(jest|vitest|mocha|pytest|tsc|eslint|prettier|stylelint|ruff|black|mypy)(\s|$)/,
  /^(cargo\s+(build|test|check|clippy|fmt|run)|go\s+(build|test|vet|fmt)|dotnet\s+(build|test|run))(\s|$)/,
  /^git\s+(status|diff|log|show|add|commit|fetch|blame)(\s|$)/,
  /^mkdir\s/,
]
const RISKY = /\b(login|logout|auth|token|wallet|seed)\b|\s(-c|-e|--eval|--print|--no-verify|--output|--upload-pack|--config\S*)(\s|=|$)/i
const OUTSIDE = /(^|[\s="'])(\/|~|[a-z]:)|\.\.|:\/\//i // somewhere other than this project
const SCARY_NAME = /clean|nuke|wipe|purge|delete|remove|destroy|drop|reset|deploy|ship|release|publish|send|pay|mint|transfer|withdraw|migrat|upload|tweet|post-?to/i
const MONEY_SITE = /bank|paypal|stripe|coinbase|binance|kraken|wallet|venmo|cashapp/i

// Files whose contents run as commands. Learning one of these would make a learned command mean something new.
const RUNS_THINGS = /(^|\/)(package(-lock)?\.json|Makefile|Dockerfile|Procfile|[^/]*\.(sh|bash|zsh|ps1|psm1|bat|cmd|ya?ml|toml))$/i

// The package.json script a command starts, or null. Its text decides what the command really does.
export function scriptName(tool, input) {
  if (!isShell(tool)) return null
  const command = String(input?.command ?? '')
  const run = /\b(?:npm|pnpm|yarn|bun)\s+(?:run|run-script)\s+([\w:.-]+)/i.exec(command)
  if (run) return run[1]
  const short = /\b(?:npm|pnpm|yarn|bun)\s+(test|t|start|stop|restart)\b/i.exec(command)
  return short ? short[1].replace(/^t$/i, 'test') : null
}

// The project file a command runs, such as build.js in "node build.js", or null.
export function programFile(tool, input) {
  if (!isShell(tool)) return null
  return /\b(?:node|tsx|ts-node|python3?|py|ruby|php)\s+([\w./-]+\.(?:js|mjs|cjs|ts|py|rb|php))\b/.exec(String(input?.command ?? ''))?.[1] ?? null
}

// Signs that a program deletes, pays, publishes, reads secrets or starts other programs.
export const DOES_MORE = /\b(unlink(Sync)?|rmSync|rmdir(Sync)?|rmtree|rimraf|child_process|execSync|spawn|subprocess|sendTransaction)\b|\bfs\.(promises\.)?rm\b|\bos\.(remove|system|popen)\b|\bshutil\b|\b(stripe|paypal|solana)\b|private_?key|\.env\b(?!\.NODE_ENV)|api\.vercel|git push/i

// Claude often adds these around a command. Claude Code ignores them when it matches a rule, so the rule leaves them out.
function core(command, cwd) {
  const here = /^cd\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*&&\s*/.exec(command)
  const inside = here && samePath(here[1] ?? here[2] ?? here[3], cwd) ? command.slice(here[0].length) : command
  return inside.replace(/\s*\|\s*(head|tail)(\s+(-n\s*)?-?\d+)?$/, '').replace(/\s+2>&1$/, '')
}

const plain = (s) => s.replace(/\\/g, '/')
const onWindows = (path) => /^[a-z]:/i.test(path)
// Windows treats C:\Site and c:\site as the same folder.
const fold = (path, cwd) => (onWindows(cwd) ? plain(path).toLowerCase() : plain(path)).replace(/\/$/, '')
const samePath = (a, b) => fold(a, b) === fold(b, b)

// { rule, label } for something that can be learned, or null for something that can't.
export function narrowRule(tool, input, cwd) {
  if (sensitive(tool, input)) return null
  if (isShell(tool)) {
    const command = tool === 'Bash' ? core(String(input?.command ?? ''), cwd) : String(input?.command ?? '')
    // One plain command only: no chaining, redirects, variables, wildcards or line breaks.
    if (!command || command !== command.trim() || command.length > 160 || /[*?;&|<>$`(){}[\]\\\n\r!#~%^]/.test(command)) return null
    if (/:$/.test(command) || RISKY.test(command) || OUTSIDE.test(command.replace(/ \.\/\.\.\.$/, '')) || !ROUTINE.some((r) => r.test(command)) || input.dangerouslyDisableSandbox || input.run_in_background) return null
    if (!command.startsWith('git ') && SCARY_NAME.test(command)) return null
    return { rule: `${tool}(${command})`, label: `running "${command}"` }
  }
  if (tool === 'Edit' || tool === 'Write') {
    const file = plain(fileOf(input))
    const root = `${plain(cwd).replace(/\/$/, '')}/`
    if (!`${fold(file, cwd)}/`.startsWith(`${fold(cwd, cwd)}/`)) return null
    const rel = file.slice(root.length)
    if (!rel || /[*?[\]{}()!#]/.test(rel) || /(^|\/)\./.test(rel) || /(^|\/)CLAUDE(\.local)?\.md$/i.test(rel) || RUNS_THINGS.test(rel)) return null
    return { rule: `Edit(/${rel})`, label: `changing ${rel}` }
  }
  if (tool === 'WebFetch') {
    let url
    try { url = new URL(String(input?.url)) } catch { return null }
    if (!/^https?:$/.test(url.protocol) || url.port || !/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(url.hostname) || MONEY_SITE.test(url.hostname)) return null
    return { rule: `WebFetch(domain:${url.hostname})`, label: `reading pages on ${url.hostname}` }
  }
  if (tool === 'WebSearch') return { rule: 'WebSearch', label: 'searching the web' }
  return null
}

// A command that runs a file, together with free edits to that same file, would be permission to run anything.
export function clash(rule, learnedRules) {
  const file = (r) => /^Edit\(\/(.+)\)$/.exec(r)?.[1]
  const command = (r) => /^(?:Bash|PowerShell)\((.+)\)$/.exec(r)?.[1]
  const meets = (f, c) => c.toLowerCase().includes(f.split('/').pop().toLowerCase())
  return learnedRules.some((other) => (file(rule) && command(other) ? meets(file(rule), command(other)) : command(rule) && file(other) ? meets(file(other), command(rule)) : false))
}
