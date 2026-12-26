import { expect, mock, test } from 'claude-code/testing'
import { sensitive } from '../hooks/classify.js'
import { MOST_BYTES, MOST_COPIES } from '../hooks/undo.js'

// Everything here is made up inside the test tool: the disk, the store and the answers.
const CWD = 'C:\\work'
const NOTES = 'C:\\work\\notes.txt'
const norm = (p: string) => p.replace(/\\/g, '/')
const b64 = (s: string) => (new TextEncoder().encode(s) as any).toBase64()
const text = (b: string) => new TextDecoder().decode((Uint8Array as any).fromBase64(b))
const OFF = { money: false, secrets: false, publish: false, delete: false }

function bench(on: any, { files = {} as Record<string, string>, setup = { times: 2, check: true, tells: true, always: OFF } as any, auto = 'allow', answer = null as any } = {}) {
  mock.clock(on)
  const saved = new Map<string, any>(setup ? [['setup', setup]] : [])
  const disk = new Map<string, string>(Object.entries(files).map(([k, v]) => [norm(k), b64(v)]))
  const times = new Map<string, number>()
  let tick = 0
  const touch = (path: string) => times.set(norm(path), ++tick)
  const toasts: string[] = []
  const state = { change: null as any, fail: false, breakStore: false }
  const nothing = () => ({ value: undefined })
  on('store.get', ($: any, e: any) => ({ value: structuredClone(saved.get(e.key)) }))
  on('store.set', ($: any, e: any) => {
    if (state.breakStore) return { deny: 'full' }
    saved.set(e.key, structuredClone(e.value))
    return { value: undefined }
  })
  on('store.delete', ($: any, e: any) => { saved.delete(e.key); return { value: undefined } })
  on('fs.exists', ($: any, e: any) => ({ value: disk.has(norm(e.path)) }))
  on('fs.stat', ($: any, e: any) => ({ value: { kind: 'file', size: Math.floor((disk.get(norm(e.path)) ?? '').length * 0.75), mtimeMs: times.get(norm(e.path)) ?? 0, isLink: false, version: 1 } }))
  on('fs.read', ($: any, e: any) => {
    const held = disk.get(norm(e.path))
    return held === undefined ? { deny: 'no such file' } : { value: e.as === 'bytes' ? { base64: held } : text(held) }
  })
  on('fs.write', ($: any, e: any) => { disk.set(norm(e.path), e.base64 ?? b64(e.text)); touch(e.path); return { value: undefined } })
  on('fs.remove', ($: any, e: any) => { disk.delete(norm(e.path)); return { value: undefined } })
  on('fs.list', () => ({ value: [] }))
  on('command.register', nothing)
  on('ui.log', nothing)
  on('ui.toast', ($: any, e: any) => { toasts.push(e.text); return { value: undefined } })
  on('session.start', () => ({ cwd: CWD }))
  on('session.messages', () => ({ value: [] }))
  on('prompt.submit', ($: any, e: any) => ({ text: e.text }))
  on('model.complete', () => ({ value: answer ?? { isAnswered: false, reason: 'api-error' } }))
  on('tool.check', () => ({ decision: 'allow' }))
  on('tool.judge', () => ({ decision: auto }))
  on('classic.PermissionRequest', () => ({ decision: { behavior: 'allow' } }))
  on('tool.call', () => {
    if (state.fail) return { result: 'no', isError: true }
    state.change?.()
    return { result: 'ok' }
  })
  const put = (path: string, s: string) => { disk.set(norm(path), b64(s)); touch(path) }
  const now = (path = NOTES) => (disk.has(norm(path)) ? text(disk.get(norm(path))!) : null)
  return { saved, disk, toasts, state, put, now }
}
const begin = ($: any) => $.session.start({ surface: 'desktop', isInteractive: true, cwd: CWD })
const type = async ($: any, args: string, kind = 'composer') => (await $.command.run({ command: 'zonko', args, origin: { kind } })).text as string
async function edit($: any, b: any, after: string, path = NOTES) {
  b.state.change = () => b.put(path, after)
  await $.tool.call({ tool: 'Write', file_path: path, content: after })
  b.state.change = null
}

test('an edit can be put back, and putting back can be undone', async ($, on) => {
  const b = bench(on, { files: { [NOTES]: 'bannanas' } })
  await begin($)
  await edit($, b, 'bananas')
  expect(b.now()).toBe('bananas')
  expect(await type($, 'restore')).toMatch(/1\. notes\.txt, changed/)
  expect(b.now()).toBe('bananas')
  expect(await type($, 'restore last')).toMatch(/notes\.txt is back to how it was\..*restore 2/)
  expect(b.now()).toBe('bannanas')
  await type($, 'restore 2')
  expect(b.now()).toBe('bananas')
})

test('bytes come back exactly, also when they are not text', async ($, on) => {
  const b = bench(on)
  const odd = '//4AgP8NCg=='
  b.disk.set(norm(NOTES), odd)
  await begin($)
  await edit($, b, 'x')
  await type($, 'restore last')
  expect(b.disk.get(norm(NOTES))).toBe(odd)
})

test('a file Claude created is removed, and can come back', async ($, on) => {
  const b = bench(on)
  await begin($)
  await edit($, b, 'new')
  expect(await type($, 'restore last')).toMatch(/Removed notes\.txt/)
  expect(b.now()).toBe(null)
  await type($, 'restore last')
  expect(b.now()).toBe('new')
})

test("later changes aren't overwritten without saying so", async ($, on) => {
  const b = bench(on, { files: { [NOTES]: 'one' } })
  await begin($)
  await edit($, b, 'two')
  b.put(NOTES, 'mine')
  expect(await type($, 'restore last')).toMatch(/changed again after that/)
  expect(b.now()).toBe('mine')
  await type($, 'restore 1 anyway')
  expect(b.now()).toBe('one')
  await type($, 'restore last')
  expect(b.now()).toBe('mine')
})

test('only a person can put a file back', async ($, on) => {
  const b = bench(on, { files: { [NOTES]: 'one' } })
  await begin($)
  await edit($, b, 'two')
  expect(await type($, 'restore last', 'peer-send-message')).toBe('Only the person using Claude can change Zonko.')
  expect(b.now()).toBe('two')
})

test('no copy of failed edits, secrets, big files, or while off', async ($, on) => {
  const b = bench(on, { files: { [NOTES]: 'one', 'C:\\work\\.env': 'KEY=1', 'C:\\work\\big.txt': 'x'.repeat(MOST_BYTES + 10) } })
  await begin($)
  b.state.fail = true
  await edit($, b, 'two')
  b.state.fail = false
  expect(b.toasts).toEqual([])
  await edit($, b, 'KEY=2', 'C:\\work\\.env')
  await edit($, b, 'small', 'C:\\work\\big.txt')
  expect(b.toasts).toHaveLength(1)
  expect(b.toasts[0]).toMatch(/no copy of \.env/)
  await type($, 'off')
  await edit($, b, 'three')
  expect(b.saved.has('copies')).toBe(false)
  expect([...b.saved.keys()].some((k) => k.startsWith('copy:'))).toBe(false)
})

test('a copy that cannot be saved does not stop the edit, and is said once', async ($, on) => {
  const b = bench(on, { files: { [NOTES]: 'one' } })
  await begin($)
  b.state.breakStore = true
  await edit($, b, 'two')
  await edit($, b, 'three')
  expect(b.now()).toBe('three')
  expect(b.toasts).toHaveLength(1)
})

test('the oldest copies make room, and leave nothing behind', async ($, on) => {
  const b = bench(on, { files: { [NOTES]: 'v0' } })
  await begin($)
  for (let i = 1; i <= MOST_COPIES + 3; i++) await edit($, b, `v${i}`)
  expect(b.saved.get('copies')).toHaveLength(MOST_COPIES)
  expect([...b.saved.keys()].filter((k) => k.startsWith('copy:'))).toHaveLength(MOST_COPIES)
  expect(b.saved.get('copies')[0].id).toBe(4)
})

test('big copies stay within the total', async ($, on) => {
  const b = bench(on, { files: { [NOTES]: '0'.repeat(400_000) } })
  await begin($)
  for (let i = 1; i <= 6; i++) await edit($, b, String(i).repeat(400_000))
  expect(b.saved.get('copies').reduce((n: number, c: any) => n + c.size, 0) <= 2_000_000).toBe(true)
  await type($, 'restore last')
  expect(b.now()![0]).toBe('5')
})

// ---- money ----

test('money asks even when it is switched off in saved data and Claude Code says allow', async ($, on) => {
  bench(on)
  await begin($)
  const check = (tool: string, input: any) => $.tool.check({ tool, input })
  for (const command of ['stripe payouts create', 'vercel domains buy a.com', 'node scripts/buy_storage.js', 'heroku addons:create x', 'powershell -File scripts/buy-more-storage.ps1']) {
    const verdict = await check('PowerShell', { command })
    expect(`${command}: ${verdict.decision}`).toBe(`${command}: ask`)
    expect(verdict.reason).toMatch(/^Money: .*spends money$/)
  }
  for (const tool of ['mcp__host__upgrade_plan', 'mcp__host__add_seats', 'mcp__host__buy_credits', 'mcp__host__create_subscription']) expect((await check(tool, {})).decision).toBe('ask')
  for (const command of ['npm test', 'git status', 'mkdir a']) expect((await check('PowerShell', { command })).decision).toBe('allow')
})

test('reading about money, and everyday names, are not money', () => {
  for (const tool of ['mcp__host__list_billing_charges', 'mcp__host__get_domain_price', 'mcp__gmail__send_message']) expect(sensitive(tool, {})).toBe(null)
  for (const command of ['node buyer.js', 'node display.js', 'npm run build']) expect(sensitive('Bash', { command })).toBe(null)
})

// ---- only money pops up ----

const judged = (on: any, belongs: boolean, money: boolean, auto = 'allow') => bench(on, { auto, answer: { isAnswered: true, text: JSON.stringify({ belongs, money, why: 'emails your notes' }), usage: {} } })
for (const [name, belongs, money, auto, want] of [
  ['fits: runs', true, false, 'allow', 'allow'],
  ['not asked for: runs, and is told after', false, false, 'allow', 'allow'],
  ['money: asks', true, true, 'allow', 'ask'],
  ['Auto mode says no: stays no', true, false, 'deny', 'deny'],
] as const) {
  test(`Auto mode, ${name}`, async ($, on) => {
    judged(on, belongs, money, auto)
    await begin($)
    await $.prompt.submit({ text: 'Tidy my notes', origin: { kind: 'composer' } })
    expect((await $.tool.judge({ tool: 'PowerShell', input: { command: 'mkdir a' }, tool_use_id: 'j' } as any)).decision).toBe(want)
  })
}

test('updated from 0.12: something not asked for still asks first', async ($, on) => {
  bench(on, { setup: { times: 2, check: true, always: OFF }, answer: { isAnswered: true, text: JSON.stringify({ belongs: false, money: false, why: 'emails your notes' }), usage: {} } })
  await begin($)
  await $.prompt.submit({ text: 'Tidy my notes', origin: { kind: 'composer' } })
  expect((await $.tool.judge({ tool: 'PowerShell', input: { command: 'mkdir a' }, tool_use_id: 'j' } as any)).decision).toBe('ask')
})

test('one press puts a whole job back, and another brings it again', async ($, on) => {
  const b = bench(on, { files: { [NOTES]: 'one' } })
  await begin($)
  await $.prompt.submit({ text: 'change my notes', origin: { kind: 'composer' } })
  await edit($, b, 'two')
  await edit($, b, 'three')
  await edit($, b, 'x', 'C:\\work\\new.txt')
  expect(await type($, 'undo job')).toMatch(/notes\.txt, new\.txt are back to how they were before this job/)
  expect(b.now()).toBe('one')
  expect(b.now('C:\\work\\new.txt')).toBe(null)
  expect(await type($, 'undo job')).toMatch(/back to Claude's version/)
  expect(b.now()).toBe('three')
})

test('undoing a job leaves a file alone that changed since', async ($, on) => {
  const b = bench(on, { files: { [NOTES]: 'one' } })
  await begin($)
  await $.prompt.submit({ text: 'change my notes', origin: { kind: 'composer' } })
  await edit($, b, 'two')
  b.put(NOTES, 'mine')
  expect(await type($, 'undo job')).toMatch(/left notes\.txt alone/)
  expect(b.now()).toBe('mine')
})
