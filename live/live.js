// A pretend Claude Code chat with the plugin's own Zonko in it.
// roamer.js is the file from the plugin (zonko/hooks/roamer.js), unchanged. This gives it what Claude Code would:
// where the text is, the pointer, a clock, and somewhere to draw.
const $ = (id) => document.getElementById(id)
const win = $('win'), chat = $('chat'), him = $('him'), grip = $('grip'), ask = $('ask'), go = $('go'), typed = $('typed')
const CW = 7.2, CH = 18 // one character cell, the plugin's unit
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const ctx = him.getContext('2d')
let S = null, Roamer = null, props = { n: 0, working: false, roam: true }, tick = null, seen = false, out = true, W = 0, H = 0

function size() {
  W = win.clientWidth; H = win.querySelector('.box').offsetTop
  const d = Math.min(2, devicePixelRatio || 1)
  him.width = W * d; him.height = H * d; him.style.height = H + 'px'
  ctx.setTransform(d, 0, 0, d, 0, 0)
  if (S) { S.columns = W / CW; S.rows = H / CH }
}
// Every line of text, so he can keep off it.
function scan() {
  if (!S) return
  const o = win.getBoundingClientRect(), all = []
  for (const line of chat.children) {
    const lines = []
    if (line.matches('.me')) lines.push(line.getBoundingClientRect())
    else {
      const g = document.createRange(); g.selectNodeContents(line)
      for (const b of g.getClientRects()) {
        const same = lines.find((l) => Math.abs((l.top + l.bottom - b.top - b.bottom) / 2) < 9)
        if (same) { same.left = Math.min(same.left, b.left); same.right = Math.max(same.right, b.right); same.top = Math.min(same.top, b.top); same.bottom = Math.max(same.bottom, b.bottom) } else lines.push({ left: b.left, right: b.right, top: b.top, bottom: b.bottom })
      }
    }
    for (const l of lines) if (l.bottom - o.top > 0 && l.top - o.top < H) all.push({ x: (l.left - o.left) / CW, y: (l.top - o.top) / CH, columns: (l.right - l.left) / CW, rows: (l.bottom - l.top) / CH, kind: 'conversation' })
  }
  S.beneath = all
}
function paint(node, x, y) {
  if (!node) return
  const p = node.props, l = x + (p.left ?? 0) * CW, t = y + (p.top ?? 0) * CH
  if (p.backgroundColor) { ctx.fillStyle = p.backgroundColor; ctx.fillRect(l, t, p.width * CW, p.height * CH) }
  for (const c of p.children ?? []) paint(c, l, t)
}
function draw() {
  if (!S || !out) return
  const tree = Roamer(props, S)
  ctx.clearRect(0, 0, W, H); paint(tree, 0, 0)
  const z = S.state.zonko
  if (z.x !== undefined) grip.style.transform = `translate(${z.x - 30}px,${z.y - 30}px)`
}
let onPointer = () => {}
function mount() {
  S = {
    elements: { Box: (p) => ({ props: p }) }, state: undefined, setState(v) { S.state = v; dirty = true }, beneath: [],
    isWindowFocused: true, isMotionReduced: still, every(ms, f) { tick = f; return () => {} }, onPointer(f) { onPointer = f }, onKey() {}, post() {},
  }
  props = { ...props, seen: props.n, margin: 8 / CW }
  size(); scan(); draw(); draw()
}
let dirty = false
function loop() {
  requestAnimationFrame(loop)
  if (!seen || !out || document.hidden) return
  tick?.()
  if (dirty) { dirty = false; draw() }
}
const at = (type, e) => { const o = win.getBoundingClientRect(), x = (e.clientX - o.left) / CW, y = (e.clientY - o.top) / CH; onPointer({ type, x: Math.floor(x), y: Math.floor(y), fine: { x, y }, button: 'left' }) }
grip.addEventListener('pointerdown', (e) => { e.preventDefault(); grip.setPointerCapture(e.pointerId); grip.classList.add('held'); at('down', e) })
grip.addEventListener('pointermove', (e) => { if (grip.hasPointerCapture(e.pointerId)) at('move', e) })
const drop = (e) => { if (!grip.classList.contains('held')) return; grip.classList.remove('held'); at('up', e) }
grip.addEventListener('pointerup', drop); grip.addEventListener('pointercancel', drop)

// ---- the pretend session ----
const add = (html, kind = '') => {
  const p = document.createElement('p'); p.className = kind; p.innerHTML = html; chat.append(p)
  while (chat.offsetHeight > H - 84 && chat.children.length > 2) chat.children[0].remove()
  scan(); draw(); return p
}
const act = (type) => { props = { ...props, n: props.n + 1, kind: type }; draw() }
const START = () => { chat.replaceChildren(); add('get the shop ready to launch', 'me') }
let round = 0
async function session() {
  round++
  go.hidden = true; typed.textContent = 'Claude is working'
  START(); props = { ...props, working: true }; draw()
  for (const [ms, html] of [[900, 'Ran <code>npm install</code>'], [1000, 'Ran <code>npm test</code> <i>42 passed</i>'], [1100, 'Edited <code>src/cart.js</code>'], [1100, 'Ran <code>npm run build</code>']]) { await wait(ms); add(html + '<b>no pop-up</b>', 'did'); if (html.includes('test')) act('tests') }
  await wait(1500); add('The shop’s ready. It needs a domain, so I’ll buy one.')
  await wait(1500)
  out = false; ctx.clearRect(0, 0, W, H); grip.hidden = true
  ask.hidden = false
  const room = ask.offsetTop - 66 // leaves him space above the card
  while (chat.offsetHeight > room && chat.children.length > 2) chat.children[0].remove()
  const yes = await new Promise((r) => { ask.querySelector('[data-no]').onclick = () => r(false); ask.querySelector('[data-yes]').onclick = () => r(true) })
  const focused = ask.contains(document.activeElement)
  ask.hidden = true; out = true; grip.hidden = false
  add(yes ? 'Bought it, because you said so. (Not really.)' : 'OK, I didn’t buy it. Everything else is ready.')
  props = { ...props, working: false }; mount()
  typed.textContent = 'Type / for commands'; go.textContent = 'Again'; go.hidden = false
  if (focused) go.focus({ preventScroll: true })
}
go.addEventListener('click', session)

add('is the shop ready to launch?', 'me'); add('Not yet.'); 
new IntersectionObserver(async ([e]) => {
  seen = e.isIntersecting
  if (!seen || Roamer) return
  Roamer = (await import('./roamer.js')).default
  mount(); requestAnimationFrame(loop)
}, { rootMargin: '200px' }).observe(win)
// It starts by itself the first time it's properly on screen.
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (!still && !round) setTimeout(() => { if (!round) session() }, 900) } }, { threshold: .7 }).observe(win)
let w0 = 0
new ResizeObserver(() => { if (win.clientWidth !== w0) { w0 = win.clientWidth; size(); scan(); if (S) draw() } }).observe(win)
document.fonts.ready.then(() => { scan() })
