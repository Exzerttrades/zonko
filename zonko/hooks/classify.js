// Decides two things about a request: is it one that must always reach a person,
// and if not, what is the narrowest Claude Code permission rule that covers it.

export const ALWAYS = [
  { id: 'money', title: 'Money', text: 'payments, crypto wallets, buying domains' },
  { id: 'secrets', title: 'Passwords and keys', text: '.env files, private keys, wallet keys' },
  { id: 'publish', title: 'Publishing', text: 'putting a site live, pushing code, releases' },
  { id: 'delete', title: 'Deleting', text: 'removing files or throwing work away' },
]

const COMMANDS = {
  money: /\b(stripe|paypal|solana(-keygen)?|spl-token|coinbase|metamask|phantom|hardhat|anchor)\b|\b(cast|forge)\s+(send|create|script)\b|\bdomains?\s+(buy|add|transfer)\b|\b(buy|purchase|checkout-session|payout|refund)\b|(^|[^a-z0-9])(buy|purchase|payout|refund|donate)(?![a-z])|\b(braintree|adyen|venmo|cashapp|lemonsqueezy|binance|kraken)\b|\bheroku\s+addons:(create|upgrade)\b|\baws\s+.*\b(purchase-[\w-]+|run-instances)\b|\bupgrade[-_ ]plan\b/i,
  secrets: /(^|[\s/\\'"=])\.(envrc|env|npmrc|netrc|pgpass|git-credentials)\b|\.(pem|key|p12|pfx|kdbx)\b|\.(ssh|aws|gnupg|kube)\b|(?<!\b(?:process|meta|Bun|Deno))(?<=[\w-])\.env(?=$|[\s'\"`;&|)<>])|\.docker[/\\]config|\bid_(rsa|ed25519|ecdsa)\b|\bprintenv\b|(^|[;&|]\s*)(env|export|set|declare\s+-x)\s*($|[;&|])|\benv:(?![\w({])|\benv:\w*(KEY|TOKEN|SECRET|PASSW|PASSPHRASE|_PWD|CRED|AUTH|PRIVATE|MNEMONIC|SEED|DATABASE_URL|_DSN|CONNECTION)|\b(Get-Credential|cmdkey|keychain|mnemonic|find-generic-password)\b|\b(credentials?|passwords?|secrets?)\b|(?:\b|_)wallet\.json\b|_secrets?\.(?:json|ya?ml|toml)\b|\bseed[ -]?phrase\b|\b(auth|access-token)\s+(token|print)\b|\bprint-access-token\b|\b(op\s+read|pass\s+show|bw\s+get)\b|\baws\s+configure\b/i,
  delete: /(^|[\s;&|/'"(])(rm|rmdir|del|erase|rd|unlink|shred|truncate|rimraf|Remove-Item|ri|Clear-Content|Clear-RecycleBin|Format-Volume|dropdb|rmi|diskpart|dd)\b|\bformat\s+[a-z]:|\s-delete\b|\s--delete\b|\bdelete\s+from\b|\bdrop\s+(table|database|schema)\b|\b(kubectl|reg|sc)\s+delete\b|\bdestroy\b|\b(rmSync|unlinkSync|rmtree)\b|(?:\$\w+|\)|::)\.?Delete\(|\bClear-Item\b|(?:^|[;&|{(]\s*)cli\s|\bprune\b|\buninstall\b|\s\/MIR\b|\bcipher\b.*\/w|\bdown\b.*\s(-v|--volumes)\b|\b(migrate|db)[\s:]+(reset|drop)\b|\bmanage\.py\s+flush\b|\b(make|gradle|mvn|cargo|flutter)\s+clean\b|\bgit\b.*\b(reset|clean|restore|rebase|filter-branch|filter-repo|gc)\b|\bgit\b.*\b(stash\s+(drop|clear)|reflog\s+(expire|delete)|worktree\s+remove|update-ref\s+-d|(branch|tag)\s+(-d|--delete)|commit\b.*--amend)\b|\bgit\b.*\b(checkout|switch)\s+(.*\s)?(--|-f|--force|--discard-changes|\.)(\s|$)/i,
  publish: /\bgit\b.*\b(push|set-url)\b|\b(vercel|netlify|wrangler|firebase|surge|flyctl|fly|heroku|railway|amplify|serverless|gh-pages|vsce|clasp|terraform|pulumi|cdk|helm|gcloud|ansible-playbook)\b|\bkubectl\s+(apply|create|replace|rollout)\b|\b(sam|az)\s+\w+|\b(npm|pnpm|yarn|bun|cargo|docker|gem|twine|poetry)\b.*\b(publish|unpublish|push|upload|dist-tag)\b|\b(deploy|release|publish)\b|\b(gh|glab)\s+(pr|mr|repo|gist|workflow|api|issue)\b|\baws\s+s3\b|\bgsutil\b|\b(sendmail|Send-MailMessage)\b/i,
}
const SECRET_FILE = /(^|[/\\])\.(env|envrc|npmrc|netrc|pgpass|git-credentials)(\.|$)|\.(pem|key|p12|pfx|kdbx|env)$|(^|[/\\])\.(ssh|aws|gnupg|kube)[/\\]|(^|[/\\])\.docker[/\\]config\.json$|(^|[/\\])id_(rsa|ed25519|ecdsa)|credentials?(\.|$)|(^|[/\\])([\w.-]*[._-])?secrets?\.(json|ya?ml|toml|txt|ini)$|(^|[/\\])([\w.-]*[._-])?wallet\.json$|[/\\]solana[/\\].*\.json$/i
const MONEY_TOOL = /stripe|paypal|payment|purchase|refund|buy|wallet|checkout|payout|donat|upgrade_?plan|change_?plan|add_?(seats?|credits?|funds)|top_?up|(create|start|update)_?subscription|create_?charge|(send|transfer)_?(money|funds)/i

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
  // Searching inside a file shows what's in it.
  if (tool === 'Grep') return [input?.path, input?.glob].some((p) => SECRET_FILE.test(String(p ?? '')) || /(^|[/{,])\.env\*/.test(String(p ?? ''))) ? 'secrets' : null
  if (tool.startsWith('mcp__') && MONEY_TOOL.test(tool)) return 'money'
  return null
}

// Only everyday project commands can be learned. Anything not on this list keeps asking, however often it's approved.
const ROUTINE = [
  /^(npm|pnpm|yarn|bun)\s+(test|start|(run|run-script)\s+[\w:.-]+)(\s|$)/,
  /^(npm\s+(ci|install)|(pnpm|yarn|bun)\s+install)$/, // what the project already lists, never a new package
  /^(node|tsx|ts-node|python3?|py|ruby|php)\s+[\w./-]+\.(js|mjs|cjs|ts|py|rb|php)(\s|$)/,
  /^((bash|sh)\s+|\.\/)[\w./-]+\.sh(\s|$)/,
  /^((powershell|pwsh)(\.exe)?(\s+-NoProfile)?(\s+-ExecutionPolicy\s+Bypass)?\s+-File\s+|\.\/)[\w./-]+\.ps1(\s|$)/i,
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

// The package.json scripts a command starts, such as "check" in "npm run check".
export function runsScript(command) {
  const names = [...command.matchAll(/\b(?:npm|pnpm|yarn|bun)\s+(?:(?:run|run-script)\s+([\w:.-]+)|(test|t|start|stop|restart)\b)/gi)]
  return [...new Set(names.map((m) => m[1] ?? m[2].toLowerCase().replace(/^t$/, 'test')))]
}

// The project files a command runs, such as scripts/check.sh in "bash scripts/check.sh".
export function runsFile(typed) {
  const command = plain(typed) // Windows writes .\scripts\check.ps1
  const files = [
    ...command.matchAll(/\b(?:node|tsx|ts-node|python3?|py|ruby|php|bash|sh|(?:powershell|pwsh)(?:\.exe)?(?:\s+-\w+(?:\s+(?:Bypass|RemoteSigned|Unrestricted))?)*)\s+["']?([\w./-]+\.(?:js|mjs|cjs|ts|py|rb|php|sh|ps1))\b/gi),
    // PowerShell also starts a script by its bare path, or with & and quotes.
    ...command.matchAll(/(?:^|[;&|({])\s*["']?([\w./-]+\.(?:sh|ps1))\b/gim),
    ...command.matchAll(/(?:^|[\s;&|("'])((?:\.\/)[\w./-]+\.(?:sh|ps1))\b/gim),
  ]
  return [...new Set(files.map((m) => m[1].replace(/^\.\//, '')))]
}

// Signs that a program deletes, pays, publishes, reads secrets or starts other programs.
export const DOES_MORE = /\b(unlink(Sync)?|rmSync|rmdir(Sync)?|rmtree|rimraf|child_process|execSync|spawn|subprocess|sendTransaction)\b|\bfs\.(promises\.)?rm\b|\bos\.(remove|system|popen)\b|\bshutil\b|\b(stripe|paypal|solana)\b|private_?key|\.env\b(?!\.NODE_ENV)|api\.vercel|git push/i

// Claude often adds these around a command. Claude Code ignores them when it matches a rule, so the rule leaves them out.
function core(command, cwd) {
  const here = /^cd\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s*&&\s*/.exec(command)
  const inside = here && samePath(here[1] ?? here[2] ?? here[3], cwd) ? command.slice(here[0].length) : command
  return inside.replace(/\s*\|\s*(head|tail)(\s+(-n\s*)?-?\d+)?$/, '').replace(/\s+2>&1$/, '')
}

// Files are often named by their full path. Inside the project, that's the same file as the short one.
export function shorten(command, cwd) {
  const root = `${plain(cwd).replace(/\/$/, '')}/`
  if (root.length < 3) return command
  const start = onWindows(cwd) ? command.toLowerCase().split(root.toLowerCase()) : command.split(root)
  let at = 0
  let out = ''
  for (const [i, part] of start.entries()) {
    // Only where a path begins: not in the middle of a longer one.
    if (i) { out += /[\s"'=]$/.test(command.slice(0, at)) || !at ? '' : command.slice(at, at + root.length); at += root.length }
    out += command.slice(at, at + part.length)
    at += part.length
  }
  return out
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
    const short = shorten(command, cwd)
    if (/:$/.test(command) || RISKY.test(command) || OUTSIDE.test(short.replace(/ \.\/\.\.\.$/, '')) || !ROUTINE.some((r) => r.test(short)) || input.dangerouslyDisableSandbox || input.run_in_background) return null
    if (!command.startsWith('git ') && SCARY_NAME.test(short)) return null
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
