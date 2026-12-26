import { expect, test } from 'claude-code/testing'

const above = { plugin: 'zonko', component: 'AbovePrompt', requestId: 'above', surface: 'desktop', viewport: { columns: 126, rows: 44 }, props: { view: {}, scroll: { offset: 0, bodyRows: 10 } } } as any
const beside = { plugin: 'zonko', component: 'BesidePrompt', requestId: 'beside', surface: 'desktop', viewport: { columns: 126, rows: 44 }, props: { maxColumns: 12, floatRows: 38, floatColumns: 126, isWorking: false, view: {} } } as any
const text = Array.from({ length: 12 }, (_, i) => ({ x: 14, y: 2 + i * 2.2, columns: 40 + (i * 17) % 50, rows: 1.2, kind: 'conversation' as const }))
const count = (node: any): number => (node && typeof node === 'object' ? 1 + (node.children ?? []).reduce((n: number, c: any) => n + count(c), 0) : 0)

function remember(on: any) {
  const saved = new Map<string, unknown>()
  on('store.get', (_: unknown, e: any) => ({ value: saved.get(e.key) }))
  on('store.set', (_: unknown, e: any) => { saved.set(e.key, e.value); return { value: undefined } })
  on('fs.exists', (_: unknown, e: any) => ({ value: /motion/.test(e.path) }))
  on('fs.read', () => ({ value: '<svg xmlns="http://www.w3.org/2000/svg" id="zonko"></svg>' }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
}

test('he goes out into the chat once setup is done, and every picture of him can be drawn', { timeoutMs: 20_000 }, async ($: any, on: any) => {
  remember(on)
  const row = await $.ui.mount(above)
  expect(await row.find({ type: 'Client' })).toBeUndefined()
  await row.press({ key: 'begin-cautious' })
  await row.press({ key: 'begin-2' })
  const ui = await $.ui.mount(beside)
  expect(await ui.find({ type: 'Client' })).toBeDefined()
  await ui.resize({ columns: 114, rows: 38 })
  await ui.setBeneath(text)
  // He climbs up from behind the message box first, and roamer.js goes by the real clock.
  let same = 0, before = ''
  for (const until = Date.now() + 4000; Date.now() < until && same < 12;) {
    await ui.advance(33)
    const at: any = await ui.find({ key: 'zonko', in: 'loose' })
    const spot = `${at?.props.left},${at?.props.top}`
    same = at && at.props.top < 37 && spot === before ? same + 1 : 0
    before = spot
  }
  expect(count(await ui.drawn({ in: 'loose' }))).toBeGreaterThan(100)
  expect(await row.find({ type: 'Svg' })).toBeUndefined()
  // Two quick clicks are a trick. Every picture on the way has to be one the app accepts.
  let most = 0, moved = 0, last = ''
  const until = Date.now() + 7000 // roamer.js goes by the real clock, and setting up takes a while on a busy computer
  await ui.post({ ready: true })
  for (const type of ['down', 'up', 'down', 'up'] as const) {
    const at: any = await ui.find({ key: 'zonko', in: 'loose' })
    await ui.pointer({ type, x: Math.round(at.props.left + 3.3), y: Math.round(at.props.top + 1.9), button: 'left' })
  }
  while (Date.now() < until) {
    await ui.advance(33)
    const at: any = await ui.find({ key: 'zonko', in: 'loose' })
    most = Math.max(most, count(await ui.drawn({ in: 'loose' })))
    if (`${at.props.left},${at.props.top}` !== last) moved += 1
    last = `${at.props.left},${at.props.top}`
  }
  expect(moved).toBeGreaterThan(10)
  expect(most).toBeLessThan(2000)
})

test('he asks for the whole window, and keeps below where the app cuts him off', { timeoutMs: 15_000 }, async ($: any, on: any) => {
  remember(on)
  const row = await $.ui.mount(above)
  await row.press({ key: 'begin-cautious' })
  await row.press({ key: 'begin-1' })
  const ui = await $.ui.mount({ ...beside, props: { ...beside.props, floatRows: 14 } })
  expect((await ui.find({ type: 'Client' })).props.height).toBe(44)
  await ui.resize({ columns: 114, rows: 44 })
  await ui.setBeneath([{ x: 0, y: 0, columns: 114, rows: 20, kind: 'interface' }, ...text.filter((b) => b.y > 20)])
  await ui.post({ ready: true })
  for (let i = 0; i < 60; i++) {
    await ui.advance(33)
    const at: any = await ui.find({ key: 'zonko', in: 'loose' })
    if (at) expect(at.props.top).toBeGreaterThan(19)
  }
})

test('he stays in the row where there is too little room', async ($: any, on: any) => {
  remember(on)
  const row = await $.ui.mount(above)
  await row.press({ key: 'begin-cautious' })
  await row.press({ key: 'begin-1' })
  const ui = await $.ui.mount({ ...beside, props: { ...beside.props, floatColumns: 45 } }).catch(() => null)
  expect(await ui?.find({ type: 'Client' })).toBeUndefined()
  expect(await row.find({ type: 'Svg' })).toBeDefined()
})
