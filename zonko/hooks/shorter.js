// Takes the noise out of what a command printed before Claude reads it, because Claude pays for every line again on each later step.
// Only lines that say nothing new: a progress bar's older states, colour codes, the same line again, and long runs of tests that passed.
// Anything that looks like a problem stays word for word, and he says what he left out.
const LEAST = 1500 // characters. Shorter output isn't worth touching
const WORTH = 600 // and neither is a small saving
const KEEP = 3 // lines of a long run that stay, so Claude sees what it was

const BAD = /\b(?:\w*error|\w*exception|errors?|err|fail(?:ed|s|ure|ures|ing)?|fatal|panic(?:ked)?|exception|traceback|warn(?:ing|ings)?|denied|refused|not found|cannot|can't|unable|invalid|missing|undefined|expected|received|assert\w*|critical|deprecated|vulnerabilit\w+|skipp(?:ed|ing)|todo|timed? ?out|flaky|retry\w*|slow)\b|[✗✕✘×❌⚠]|\bE\s{2,}/i

// Runs of lines that each say "this one is fine". Every kind has to look like its tool's own line from start to end.
const FINE = [
  ['passing tests', /^\s*(?:[✓✔√]|ok \d+\b|PASS\b|--- PASS:|\[\s*OK\s*\]|\[ RUN\s+\]|=== (?:RUN|PAUSE|CONT)\b)/],
  ['passing tests', /^\S+(?:::\S+)+(?:\[.*\])?(?: <- \S+)? PASSED\b.*$/],
  ['passing tests', /^test \S.* \.\.\. ok$/],
  ['passing tests', /^\S.* \.\.\. ok$/],
  ['downloads', /^\s*(?:Downloading|Downloaded|Fetching|Fetched|Get:\d+|Hit:\d+|Ign:\d+|Collecting|Using cached|Requirement already satisfied:|Pulling fs layer|Verifying Checksum|Download complete|Pull complete|Already exists)\b.*$/],
  ['downloads', /^[0-9a-f]{12}: (?:Pulling fs layer|Waiting|Verifying Checksum|Download complete|Extracting|Pull complete|Already exists|Downloading|Pushed|Preparing|Layer already exists).*$/],
  ['build steps', /^\s*(?:Compiling|Checking|Fresh|Locking|Adding|Updating) \S+ v?\d\S*(?: \(.*\))?$/],
  ['install steps', /^(?:Preparing to unpack|Unpacking|Selecting previously unselected package|Setting up|Processing triggers for|\(Reading database) .*$/],
  ['build steps', /^\[\s*\d+(?:%|\/\d+)\] (?:Building|Linking|Built target|Generating|CC|CXX|AR|LD|Compiling)\b.*$/],
]
const kind = (line) => (line.length > 600 || BAD.test(line) ? null : FINE.find(([, looks]) => looks.test(line))?.[0] ?? null)

const COLOUR = /\x1b\[[0-9;:?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][A-Z0-9]/g
// A bar that redraws itself prints every state after a carriage return. The screen only ever shows the last one.
const settled = (line) => {
  if (!line.includes('\r')) return line
  const states = line.replace(/\r+$/, '').split('\r')
  return [...states.slice(0, -1).filter((s) => BAD.test(s)), states.at(-1)].join('\n')
}

// { text, left } with how many characters went, or null when there's nothing worth taking out.
export function shorter(text) {
  if (typeof text !== 'string' || text.length < LEAST) return null
  const lines = text.replace(COLOUR, '').split('\n').flatMap((line) => settled(line).split('\n'))
  const out = []
  for (let i = 0; i < lines.length;) {
    let j = i + 1
    while (j < lines.length && lines[j] === lines[i]) j++
    if (j - i > 3 && lines[i].trim()) { out.push(lines[i], `[Zonko: the line above, ${j - i - 1} more times]`); i = j; continue }
    if (j - i > 2 && !lines[i].trim()) { out.push(''); i = j; continue }
    const what = kind(lines[i])
    if (what) {
      let k = i + 1
      while (k < lines.length && kind(lines[k]) === what) k++
      if (k - i > KEEP + 5) { out.push(...lines.slice(i, i + KEEP - 1), `[Zonko: ${k - i - KEEP} more lines of ${what} left out]`, lines[k - 1]); i = k; continue }
    }
    out.push(...lines.slice(i, Math.max(j, i + 1)))
    i = Math.max(j, i + 1)
  }
  const now = out.join('\n')
  return text.length - now.length >= WORTH ? { text: now, left: text.length - now.length } : null
}

// Output that is the content of something, which Claude may be about to edit or quote. That stays exactly as it was.
const VIEW = /^(?:sudo )?(?:cat|bat|sed|awk|head|tail|less|more|nl|grep|egrep|rg|ag|jq|yq|xxd|od|hexdump|strings|diff|find|fd|ls|tree|echo|printf|env|printenv|type|Get-Content|gc|Select-String|git (?:-C \S+ )?(?:diff|show|log|blame|grep|status|cat-file)|gh (?:api|pr|issue)|curl|wget|sqlite3|psql|mysql)\b/i
// A plain echo beside the real command only says a word of its own, like `npm test; echo "exit $?"`. With anything else in it, such as
// `x=$(cat notes.txt); echo "$x"`, it may be showing a file.
const ECHO = /^(?:echo|printf|Write-Output|Write-Host)\b/i, CODE = /\$(?:\?|LASTEXITCODE\b|PIPESTATUS\b|\{(?:\?|PIPESTATUS(?:\[[^\]]*\])?)\})/gi
export function viewing(command) {
  const parts = String(command ?? '').split(/&&|\|\||;|\n/).map((part) => part.trim().replace(/^(?:\w+=\S* )+/, '')).filter(Boolean)
  // rc=$? only holds an exit code as well.
  const codes = new Set(parts.map((part) => part.replace(CODE, '#').match(/^\$?(\w+)\s*=\s*"?#"?$/)?.[1]).filter(Boolean))
  const says = (part) => /^(['"])[^'"]*\1$/.test(part) || (ECHO.test(part) && !/[$`|<>]/.test(part.replace(CODE, '').replace(/\$(?:\{(\w+)\}|(\w+))/g, (all, a, b) => (codes.has(a ?? b) ? '' : all))))
  const real = parts.filter((part) => !says(part))
  return !real.length || real.some((part) => VIEW.test(part) || ECHO.test(part))
}
