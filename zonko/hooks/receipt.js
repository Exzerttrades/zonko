// The receipt: one line after a job that changed something, with what changed, what ran and how the tests went.
// It's put together from what really happened, with no model. One press puts back the files Claude edited.

const LONG = 180_000 // a job this long gets a receipt even when no file changed
export const TEXTS = {
  test: 'Run the tests, and fix what fails.',
  fix: 'The tests still fail. Find out why and fix it.',
}

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
// Claude's notes to itself and its temporary files aren't part of anyone's project.
const ITS_OWN = /[\\/]\.claude[\\/](?:projects|plans|todos|jobs)[\\/]|[\\/](?:tmp|temp)[\\/]claude/i

// What happened in this job. edits: { path, id } for each change to a file, id being the copy from just before, or none. again: the last press put them back.
export const fresh = (dirty = new Set()) => ({ ran: 0, files: new Set(), dirty, tests: null, edits: [], again: false, shown: '' })

// worked: whether it finished well. isTest: whether it was the project's tests.
export function saw(log, { tool, what, worked, isTest }) {
  if (['Edit', 'Write', 'NotebookEdit'].includes(tool) && worked && !ITS_OWN.test(what)) { log.files.add(what); if (/\.\w+$/.test(what) && !/\.(md|txt)$/i.test(what)) log.dirty.add(what) }
  if (tool === 'Bash' || tool === 'PowerShell') log.ran += 1
  if (isTest) { log.tests = worked ? 'passed' : 'failed'; if (worked) log.dirty.clear() }
  return log
}

// name: how a file is written for the person. '' when there's nothing worth a line.
export function receiptText(log, ms, name = (path) => path) {
  if (!log.files.size && log.tests !== 'failed' && !(ms >= LONG && log.ran)) return ''
  const files = [...log.files].map(name)
  const shown = files.length > 3 ? files.slice(0, 2) : files
  const list = files.length > 3 ? `${shown.join(', ')} and ${files.length - 2} more files` : shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0]
  return [
    files.length && `Changed ${list}.`,
    log.ran && `Ran ${many(log.ran, 'command')}.`,
    log.tests && (log.tests === 'failed' ? 'The tests failed.' : log.dirty.size ? 'The tests passed, before the last change.' : 'The tests passed.'),
  ].filter(Boolean).join(' ')
}

// { kind, label } for the one thing worth offering, or null.
export function nextStep(log, hasTests) {
  if (log.tests === 'failed') return { kind: 'fix', label: 'Fix them' }
  if (hasTests && log.files.size && log.dirty.size) return { kind: 'test', label: 'Run the tests' }
  return null
}

// What the buttons put back, said to the person.
export function backText({ done, left }, again) {
  const list = (names) => (names.length > 3 ? `${names.length} files` : names.join(', '))
  const one = done.length === 1
  const parts = []
  if (done.length) parts.push(`${list(done)} ${one ? 'is' : 'are'} back to ${again ? "Claude's version" : `how ${one ? 'it was' : 'they were'} before this job`}.`)
  for (const { name, why } of left.slice(0, 3)) parts.push(`I left ${name} alone: ${why}.`)
  if (left.length > 3) parts.push(`${left.length - 3} more were left alone too.`)
  if (done.length && !again) parts.push('Anything a command changed stays as it is.')
  return parts.join(' ') || 'There was nothing to put back.'
}

// Claude doesn't see the button, so it's told, or it would go on from a file that isn't there anymore.
export const undoneText = (names, again) => (again
  ? `The user used the Zonko plugin to bring your version of these files back: ${names.join(', ')}. Read them again before you rely on them.`
  : `The user used the Zonko plugin to undo your edits from the last job. These files are back to how they were before it: ${names.join(', ')}. Read them again before you change them, and don't redo those edits unless asked.`)
