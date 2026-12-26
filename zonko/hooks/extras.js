// Things that save the person a step, or Claude some work. Each has its own switch in /zonko, all off until they're picked.
export const EXTRAS = [
  { id: 'brief', title: 'Sum up a long turn', text: 'what ran, what changed and how the tests went, in one line' },
  { id: 'next', title: 'Offer the next step', text: 'one press to say "keep going", run the tests, fix them, or get Claude out of a loop' },
  { id: 'ping', title: 'Ping me when Claude waits', text: 'a notification when a question has waited a minute' },
  { id: 'shorter', title: 'Cut noise from command output', text: 'progress bars, repeats and long lists of passed tests. Errors stay word for word' },
  { id: 'stuck', title: 'Step in when Claude is stuck', text: 'when the same error comes back a third time, he tells Claude to stop and rethink' },
  { id: 'proof', title: 'Check "done"', text: "when Claude says something passed that failed or never ran, he sends it back once" },
  { id: 'whole', title: 'Look for what was left out', text: "after a bigger job, Claude Haiku compares what you asked with what Claude did, on your plan. You're told what's missing" },
]

// These three watch how Claude works, so they're offered together, once, and turned on with one press.
export const SAVERS = ['shorter', 'stuck', 'proof']
export const OFFER = "New: I can keep an eye on how Claude works. I tell it when the same error keeps coming back, and if it says something passed that didn't, or never ran, I send it back once to check. That one uses a little more of your plan. When a command prints a lot of noise, I cut that too, and the full output stays in a temporary file on this computer."
export const helpedText = ({ left, stuck, sent }) => [
  left >= 4000 && `cut about ${(Math.round(left / 4000) * 1000).toLocaleString('en-US')} tokens of noise`,
  stuck && `stepped in ${stuck === 1 ? 'once' : `${stuck} times`} when Claude was stuck`,
  sent && `sent Claude back ${sent === 1 ? 'once' : `${sent} times`} to check a "done"`,
].filter(Boolean).join(', ')

export const BRIEF_AFTER = 180_000
export const PING_AFTER = 60_000
const LOOP = 3

export const TEXTS = {
  on: 'Yes, go on.',
  test: 'Run the tests, and fix what fails.',
  fix: 'The tests still fail. Find out why and fix it.',
  loop: 'You keep trying the same thing and it keeps failing. Stop, tell me in a few lines what you know and what you ruled out, then try a different way.',
}

// Claude only asks whether to go on. Anything more in the question means there's something to decide, so there's no button for it.
// He never answers by himself: what comes next can cost money or reach other people, and words can't rule that out.
const NEXT = "(?: with (?:step|part|phase|task|file|chapter|section) \\d+| with (?:the |step |phase |part )?(?:next|remaining|rest|other)?(?: of)?(?: the| these| those)?(?: (?:step|part|phase|task|file|item|section|chapter|one|two|three|four|five|\\d+))?s?)?"
const ONLY = new RegExp(`^(?:(?:ok|okay|alright|great|so)[,.]? )?(?:(?:shall|should|can|may) i|(?:do you |would you )?(?:want|like) me to|do you want me to|would you like me to|ready for me to|is it (?:ok|okay) if i|(?:just )?let me know if you(?:'d| would)? (?:like|want) me to) (?:now )?(?:continue|keep going|go on|go ahead|proceed|carry on|move on|do the rest|finish the rest|start on the next (?:one|step|part|file))${NEXT}(?: now)?(?:, or[^?]*)?[?.]$`, 'i')
export function onlyGoOn(answer) {
  const text = String(answer ?? '').replace(/```[\s\S]*?(```|$)/g, ' code ').replace(/[*_`#>]/g, '').replace(/[’‘]/g, "'").trim()
  const last = text.split(/\n+/).pop().trim().split(/(?<=[.!?])\s+/).pop()
  return ONLY.test(last) && !/, or\b/i.test(last) && (text.match(/\?/g) ?? []).length <= 1
}

const short = (text, most = 60) => { const line = String(text).replace(/\s+/g, ' ').trim(); return line.length > most ? `${line.slice(0, most - 1)}…` : line }
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`

// What happened since the person last wrote.
export const fresh = () => ({ ran: 0, files: new Set(), dirty: new Set(), tests: null, asked: 0, odd: 0, fails: { what: '', n: 0 } })

// worked: whether it finished well. isTest: whether it was the project's tests.
export function saw(log, { tool, what, worked, isTest }) {
  log.ran += 1
  if (['Edit', 'Write', 'NotebookEdit'].includes(tool) && worked) { log.files.add(what); if (/\.\w+$/.test(what) && !/\.(md|txt)$/i.test(what)) log.dirty.add(what) }
  if (isTest) { log.tests = worked ? 'passed' : 'failed'; if (worked) log.dirty.clear() }
  if (tool === 'Bash' || tool === 'PowerShell') log.fails = worked ? { what: '', n: 0 } : { what, n: log.fails.what === what ? log.fails.n + 1 : 1 }
  return log
}

export function briefText(log, ms) {
  const parts = [many(log.ran, 'step')]
  if (log.files.size) parts.push(`${many(log.files.size, 'file')} changed`)
  if (log.tests) parts.push(log.tests === 'passed' ? (log.dirty.size ? 'tests passed before the last changes' : 'tests passed') : 'tests failed')
  parts.push(log.asked ? `asked you ${log.asked === 1 ? 'once' : `${log.asked} times`}` : 'no pop-ups')
  if (log.odd) parts.push(`${many(log.odd, 'thing')} you didn't ask for`)
  return `${Math.max(1, Math.round(ms / 60_000))} min: ${parts.join(', ')}.`
}

// { kind, text, label } for the one thing most worth offering, or null.
export function nextStep(log, hasTests, answer = '') {
  if (log.fails.n >= LOOP) return { kind: 'loop', text: `Claude has tried "${short(log.fails.what)}" ${log.fails.n} times and it keeps failing.`, label: 'Try another way' }
  if (onlyGoOn(answer)) return { kind: 'on', text: 'Claude asks whether to go on.', label: 'Keep going' }
  if (log.tests === 'failed') return { kind: 'fix', text: 'The tests still fail.', label: 'Fix them' }
  if (hasTests && log.dirty.size) return { kind: 'test', text: `${many(log.dirty.size, 'file')} changed since the tests last passed.`, label: 'Run the tests' }
  return null
}
