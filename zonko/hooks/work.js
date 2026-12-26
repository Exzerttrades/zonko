// "Check the work": one switch for the three ways he watches how Claude works, and what became of the settings from before 0.17.
export const WORK = ['stuck', 'proof', 'whole']
export const TITLE = 'Check the work'
export const ABOUT = "he steps in when the same error keeps coming back, sends Claude back once when it says something passed that didn't, and looks for what was left out. For that last one Claude Haiku gets your last few messages and what Claude did, on your plan"

// Said before the press that turns it on, never after.
const COST = "After a job with several parts, Claude Haiku gets your last few messages, what Claude did and its closing message, on your own Claude plan. Sending Claude back uses a little more of it too. He can miss things."
export const OFFER = `Should I check Claude's work? When the same error keeps coming back, I tell it to rethink. When it says something passed that didn't or never ran, I send it back once. And I look for parts of your request that were left out. ${COST}`

const NAMES = { stuck: 'stepping in when Claude is stuck', proof: 'checking "done"', whole: 'looking for what was left out' }
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0])
const GONE = {
  shorter: 'I no longer cut noise from command output, because Claude mostly keeps it short itself.',
  ping: "I no longer send notifications. The Claude app has its own, in its settings.",
}

// Before 0.17 a person could ask Claude for these in setup. The texts are here so that nobody loses one they ticked.
const ANSWERS = {
  small: "For small choices that are easy to change later, such as names, layout or two similar approaches, use the option you'd recommend and tell me what you picked, instead of asking.",
  onward: 'When the next step is part of what I already asked for, do it without asking whether to go on.',
  scripts: "When you rerun a check, use exactly the same command as before, with nothing piped or added. If a check takes several commands and you'll need it three or more times, save it once as a short script in the project's scripts folder and rerun that. No scripts for one-off jobs.",
  together: 'When you do need answers from me, ask them all together.',
}
const LIMIT = "These are preferences, not permission: still ask me before anything that involves money, passwords or keys, publishing, deleting, or that can't be undone."

const preferences = (setup) => [...Object.keys(ANSWERS).filter((id) => setup.answers?.[id]).map((id) => ANSWERS[id]), ...(setup.own ?? [])]
export const rememberText = (setup) => `Please remember these preferences of mine for every project, in your own memory:\n${preferences(setup).map((l) => `- ${l}`).join('\n')}\n${LIMIT}`

// What someone who updated should be told, one thing at a time, or null. Nothing changes until they press.
export function moved(setup) {
  if (!setup) return null
  const on = WORK.filter((id) => setup.extras?.[id])
  if (on.length && on.length < WORK.length && !setup.kept) {
    return { id: 'work', text: `Three extras are one switch now, "${TITLE}". You have ${and(on.map((id) => NAMES[id]))}. New for you: ${and(WORK.filter((id) => !on.includes(id)).map((id) => NAMES[id]))}. ${COST}`, yes: 'Turn on all of it', no: 'Keep what I had' }
  }
  const old = preferences(setup).length
  if (old) return { id: 'answers', text: `Standing answers are gone from Zonko, because Claude can remember those itself. You had ${old}. Should I ask Claude to remember ${old === 1 ? 'it' : 'them'}?`, yes: 'Ask Claude', no: old === 1 ? 'Let it go' : 'Let them go' }
  const gone = Object.keys(GONE).filter((id) => setup.extras?.[id])
  if (gone.length) return { id: 'gone', text: gone.map((id) => GONE[id]).join(' '), no: 'OK' }
  return null
}

// The setup after a press.
export function settled(setup, id, yes) {
  if (id === 'work') return yes ? { ...setup, extras: { ...setup.extras, ...all(true) } } : { ...setup, kept: true }
  if (id === 'answers') { const { answers, own, ...rest } = setup; return rest }
  const { shorter, ping, brief, next, ...extras } = setup.extras ?? {}
  return { ...setup, extras }
}
export const all = (on) => Object.fromEntries(WORK.map((id) => [id, on]))
export const helpedText = ({ stuck, sent }) => [
  stuck && `stepped in ${stuck === 1 ? 'once' : `${stuck} times`} when Claude was stuck`,
  sent && `sent Claude back ${sent === 1 ? 'once' : `${sent} times`} to check a "done"`,
].filter(Boolean).join(', and ')
