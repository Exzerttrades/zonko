// A pretend Claude Code chat with the plugin's own Zonko in it.
// roamer.js is the file from the plugin (zonko/hooks/roamer.js), unchanged. This gives it what Claude Code would:
// where the text is, the pointer, a clock, and somewhere to draw.
const $ = (id) => document.getElementById(id)
const win = $('win'), chat = $('chat'), him = $('him'), sit = $('sit'), grip = $('grip'), ask = $('ask'), go = $('go'), typed = $('typed')
const CW = 7, CH = 16 // one character cell, the plugin's unit
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const ctx = him.getContext('2d')
let S = null, Roamer = null, props = { n: 0, working: false, roam: true }, tick = null, seen = false, W = 0, H = 0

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
      const g = document.createRange(), time = line.querySelector('em'); g.selectNodeContents(line)
      if (time) { g.setEndBefore(time); lines.push(time.getBoundingClientRect()) } // the time stays readable at the end of his line
      for (const b of g.getClientRects()) {
        const same = lines.find((l) => !time && Math.abs((l.top + l.bottom - b.top - b.bottom) / 2) < 9)
        if (same) { same.left = Math.min(same.left, b.left); same.right = Math.max(same.right, b.right); same.top = Math.min(same.top, b.top); same.bottom = Math.max(same.bottom, b.bottom) } else lines.push({ left: b.left, right: b.right, top: b.top, bottom: b.bottom })
      }
    }
    for (const l of lines) if (l.bottom - o.top > 0 && l.top - o.top < H) all.push({ x: (l.left - o.left) / CW, y: (l.top - o.top) / CH, columns: (l.right - l.left) / CW, rows: (l.bottom - l.top) / CH, kind: 'conversation' })
  }
  S.beneath = all
}
function paint(c, node, x, y, wide = 0) {
  if (!node) return
  const p = node.props
  if (node.text) { c.fillStyle = p.color; c.font = '16px Hanken, sans-serif'; c.textBaseline = 'middle'; c.fillText(p.children.join(''), x, y + CH / 2, wide || undefined); return }
  const l = x + (p.left ?? 0) * CW, t = y + (p.top ?? 0) * CH, w = p.width * CW, h = p.height * CH
  if (p.backgroundColor) { c.fillStyle = p.backgroundColor; c.fillRect(l, t, w, h) }
  if (p.overflow === 'hidden') { c.save(); c.beginPath(); c.rect(l, t, w, h); c.clip() }
  for (const k of p.children ?? []) paint(c, k, l, t, w)
  if (p.overflow === 'hidden') c.restore()
}
function draw() {
  if (!S) return
  const tree = Roamer(props, S)
  ctx.clearRect(0, 0, W, H); paint(ctx, tree, 0, 0)
  const z = S.state.zonko
  grip.hidden = Boolean(z.inside || z.away || props.tuck)
  if (z.x !== undefined) grip.style.transform = `translate(${z.x - 30}px,${z.y - 30}px)`
}
let onPointer = () => {}
const surface = (every, changed) => {
  const s = {
    elements: { Box: (p) => ({ props: p }), Text: (p) => ({ props: p, text: true }) }, state: undefined, setState(v) { s.state = v; changed() }, beneath: [],
    isWindowFocused: true, isMotionReduced: still, every(ms, f) { every(f); return () => {} }, onPointer() {}, onKey() {}, post() {},
  }
  return s
}
// By a question he sits beside it: that's a second, smaller drawing of his.
let seat = null
function sitDown() {
  const c = sit.getContext('2d'), d = Math.min(2, devicePixelRatio || 1), w = 105, h = 96
  sit.width = w * d; sit.height = h * d; c.setTransform(d, 0, 0, d, 0, 0)
  const again = () => { if (seat !== s) return; c.clearRect(0, 0, w, h); paint(c, Roamer({ sit: true }, s), 0, 0) }
  let step = () => {}
  const s = surface((f) => { step = f }, () => {})
  s.columns = w / CW; s.rows = h / CH; seat = s; again(); again()
  const timer = setInterval(() => { if (seat !== s) return clearInterval(timer); if (seen && !document.hidden) { step(); again() } }, 40)
}
function mount() {
  S = surface((f) => { tick = f }, () => { dirty = true })
  S.onPointer = (f) => { onPointer = f }
  props = { ...props, seen: props.n, margin: 8 / CW }
  size(); scan(); draw(); draw()
}
let dirty = false
function loop() {
  requestAnimationFrame(loop)
  if (!seen || document.hidden) return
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
const ready = async () => { while (!S) await wait(60) }
// One command: while it runs he's in its line, and when it worked he's glad.
let play = 0
async function run(command, extra = '') {
  const words = `Running ${command}`, p = add(`${words}<em>1s</em>`, 'did'); play++
  const line = (state) => { props = { ...props, line: state && { state, play, words } }; draw() }
  line('in'); await wait(2300)
  line('ok'); await wait(1100)
  p.innerHTML = `Ran <code>${command}</code> ${extra}<b>no pop-up</b>`; scan(); return line
}
let round = 0
async function session() {
  round++
  go.hidden = true; typed.textContent = 'Claude is working'
  await ready()
  chat.replaceChildren(); add('get the shop ready to launch', 'me')
  props = { ...props, working: true }; draw()
  await wait(700); await run('npm test', '<i>42 passed</i>')
  const line = await run('npm run build'); line(null)
  await wait(900); add('The shop’s ready. It needs a domain, so I’ll buy one.')
  await wait(1300)
  props = { ...props, tuck: true }; draw()      // down behind the message box, and up again beside the question
  await wait(still ? 0 : 650)
  ask.hidden = false; sitDown()
  const room = ask.offsetTop - 84 // leaves him space above the card
  while (chat.offsetHeight > room && chat.children.length > 2) chat.children[0].remove()
  const yes = await new Promise((r) => { ask.querySelector('[data-no]').onclick = () => r(false); ask.querySelector('[data-yes]').onclick = () => r(true) })
  const focused = ask.contains(document.activeElement)
  ask.hidden = true; seat = null
  props = { ...props, working: false, tuck: false, line: null }
  add(yes ? 'Bought it, because you said so. (Not really.)' : 'OK, I didn’t buy it. Everything else is ready.')
  typed.textContent = 'Type / for commands'; go.textContent = 'Again'; go.hidden = false
  if (focused) go.focus({ preventScroll: true })
}
go.addEventListener('click', session)

add('is the shop ready to launch?', 'me'); add('Not yet.'); 
new IntersectionObserver(async ([e]) => {
  seen = e.isIntersecting
  if (!seen || Roamer) return
  Roamer = (await import('./roamer.js?v=0.17.0')).default
  mount(); requestAnimationFrame(loop)
}, { rootMargin: '200px' }).observe(win)
// It starts by itself the first time it's properly on screen.
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (!still && !round) setTimeout(() => { if (!round) session() }, 900) } }, { threshold: .7 }).observe(win)
let w0 = 0
new ResizeObserver(() => { if (win.clientWidth !== w0) { w0 = win.clientWidth; size(); scan(); if (S) draw() } }).observe(win)
document.fonts.ready.then(() => { scan() })
