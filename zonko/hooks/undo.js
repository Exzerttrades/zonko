// Keeps a copy of a file from just before Claude's file tools change it, so the person can put it back.
// It has no say in what gets asked. Files changed by a command or a script aren't covered.
import { sensitive } from './classify.js'

const TOOLS = ['Edit', 'Write', 'NotebookEdit']
export const MOST_BYTES = 500_000 // one file
export const MOST_TOTAL = 2_000_000 // all copies together. The store holds 4 MiB, and the learned rules live there too.
export const MOST_COPIES = 200

const INDEX = 'copies' // [{ id, path, cwd, at, what, size, after }], oldest first
const keyOf = (id) => `copy:${id}`
const plain = (path) => path.replace(/\\/g, '/')
const project = (cwd) => plain(cwd).replace(/\/$/, '').toLowerCase()
export const nameOf = (path, cwd) => (plain(path).toLowerCase().startsWith(`${project(cwd)}/`) ? plain(path).slice(project(cwd).length + 1) : plain(path))

// One change to the list at a time, or two edits at once would lose one.
let line = Promise.resolve()
const inTurn = (work) => {
  const result = line.then(work)
  line = result.catch(() => {})
  return result
}

// { base64, state }, with null for a file that isn't there. state is its size and time, to tell whether it changed since. Or { no } with the reason it can't be copied.
async function look($, path) {
  if (!(await $.fs.exists(path))) return { base64: null, state: 'none' }
  const { kind, size, mtimeMs } = await $.fs.stat(path)
  if (kind !== 'file') return { no: "it isn't an ordinary file" }
  if (size > MOST_BYTES) return { no: "it's too big" }
  return { base64: (await $.fs.read(path, { as: 'bytes' })).base64, state: `${size}:${mtimeMs}` }
}

// Before the change. null when this isn't a file edit.
export async function before($, tool, input) {
  if (!TOOLS.includes(tool)) return null
  const path = String(input?.file_path ?? input?.notebook_path ?? '')
  if (!path) return null
  if (sensitive(tool, input) === 'secrets') return { path, no: "I don't keep copies of password and key files" }
  try { return { path, ...(await look($, path)) } } catch { return { path, no: "I couldn't read it" } }
}

async function add($, { path, base64 }, cwd, what) {
  const now = await look($, path)
  const after = now.no ? 'unknown' : now.state
  if (!now.no && now.base64 === base64) return null
  let copies = (await $.store.get(INDEX)) ?? []
  const id = ((await $.store.get('copies-last')) ?? 0) + 1
  const size = base64?.length ?? 0
  // The oldest make room for the new one.
  while (copies.length && (copies.length >= MOST_COPIES || copies.reduce((sum, c) => sum + c.size, size) > MOST_TOTAL)) {
    await $.store.delete(keyOf(copies[0].id))
    copies = copies.slice(1)
    await $.store.set(INDEX, copies)
  }
  await $.store.set('copies-last', id)
  await $.store.set(keyOf(id), { base64 })
  await $.store.set(INDEX, [...copies, { id, path, cwd, at: Date.now(), what, size, after }])
  return id
}

// After a change that worked.
export async function keep($, copy, cwd) {
  return inTurn(() => add($, copy, cwd, copy.base64 === null ? 'created' : 'changed'))
}

async function mine($, cwd) {
  return ((await $.store.get(INDEX)) ?? []).filter((c) => project(c.cwd) === project(cwd)).reverse()
}

export async function copiesText($, cwd) {
  const copies = await mine($, cwd)
  if (!copies.length) return "No file copies in this project yet. I keep one each time Claude's file tools change a file. Changes made by commands or scripts aren't covered."
  const when = (at) => new Date(at).toLocaleString()
  return `Newest first:\n${copies.slice(0, 15).map((c) => `${c.id}. ${nameOf(c.path, cwd)}, ${c.what} ${when(c.at)}`).join('\n')}${copies.length > 15 ? `\nand ${copies.length - 15} older` : ''}\nUndo the newest with /zonko restore last, or one of these with its number, like /zonko restore ${copies[0].id}. Changes made by commands or scripts aren't covered.`
}

export async function restore($, cwd, which, anyway) {
  return inTurn(() => putBack($, cwd, which, anyway))
}

// A whole job at once: every file back to how it was before Claude's first edit of it. edits: { path, id }, oldest first.
// A file that changed since, by the person or a command, is left alone. Returns what it did, and the edits that undo this in turn.
export async function undoEdits($, cwd, edits) {
  return inTurn(() => putJobBack($, cwd, edits))
}

async function putJobBack($, cwd, edits) {
  const copies = new Map(((await $.store.get(INDEX)) ?? []).map((c) => [c.id, c]))
  const files = new Map()
  for (const edit of edits) files.set(plain(edit.path), [...(files.get(plain(edit.path)) ?? []), edit])
  const done = [], left = [], back = [], ready = []
  for (const [, list] of files) {
    const name = nameOf(list[0].path, cwd)
    const first = copies.get(list[0].id), last = copies.get(list.at(-1).id)
    // Read them all before writing one, because putting back makes copies too, and the oldest make room for those.
    const held = first && last ? await $.store.get(keyOf(first.id)) : null
    if (held) ready.push({ name, first, last, held })
    else left.push({ name, why: 'I have no copy from before this job' })
  }
  for (const { name, first, last, held } of ready) {
    try {
      const now = await look($, first.path)
      if (now.no || now.state !== last.after) { left.push({ name, why: 'it changed again after Claude was done with it' }); continue }
      if (now.base64 === held.base64) continue
      if (held.base64 === null) await $.fs.remove(first.path)
      else await $.fs.write(first.path, { base64: held.base64 })
      const id = await add($, { path: first.path, base64: now.base64 }, cwd, 'put back')
      done.push(name)
      back.push({ path: first.path, id })
    } catch (error) { left.push({ name, why: error.message }) }
  }
  return { done, left, back }
}

async function putBack($, cwd, which, anyway) {
  const copies = await mine($, cwd)
  const copy = which === 'last' ? copies[0] : copies.find((c) => String(c.id) === which)
  if (!copy) return copies.length ? `I have no copy with that number. Type /zonko restore to see them.` : copiesText($, cwd)
  const saved = await $.store.get(keyOf(copy.id))
  if (!saved) return "That copy is gone, so I can't put it back."
  const name = nameOf(copy.path, cwd)
  try {
    const now = await look($, copy.path)
    if (!anyway && (now.no || now.state !== copy.after)) {
      return `${name} changed again after that. Putting this copy back would undo those later changes too. To do it, type /zonko restore ${copy.id} anyway.`
    }
    if (saved.base64 === null) {
      if (now.base64 === null) return `${name} is already gone.`
      // Removing is only safe while what's in the file now can be kept.
      if (now.no) return `${name} was new, so undoing it means deleting it, and I can't keep a copy first because ${now.no}. Delete it yourself if you want it gone.`
      await $.fs.remove(copy.path)
    } else await $.fs.write(copy.path, { base64: saved.base64 })
    // Putting back can be undone as well.
    const id = now.no ? null : await add($, { path: copy.path, base64: now.base64 }, cwd, 'put back')
    return `${saved.base64 === null ? `Removed ${name}, which Claude had created.` : `${name} is back to how it was.`}${id ? ` Changed your mind? /zonko restore ${id}` : ''}`
  } catch (error) {
    return `I couldn't put ${name} back. ${error.message}`
  }
}
