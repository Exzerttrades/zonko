{
  const cfg = window.ZONKO
  const $ = (s) => document.querySelector(s), $$ = (s) => document.querySelectorAll(s)
  const fill = (s, text) => $$(s).forEach((n) => { n.textContent = text })
  const said = (button, text) => { const label = button.dataset.label ??= button.textContent; button.textContent = text; clearTimeout(button.timer); button.timer = setTimeout(() => { button.textContent = label }, 1600) }
  const copy = async (button, text, near) => {
    try { await navigator.clipboard.writeText(text); said(button, 'Copied'); return true } catch {
      const r = document.createRange(); r.selectNodeContents(near); getSelection().removeAllRanges(); getSelection().addRange(r); return false
    }
  }

  fill('[data-install]', cfg.install); fill('[data-needs]', cfg.needs); fill('[data-version]', cfg.version)
  $$('[data-x]').forEach((a) => { a.href = cfg.x })
  $$('[data-source]').forEach((a) => { a.href = cfg.source })
  if (cfg.chrome) { $('[data-chrome]').href = cfg.chrome; $('[data-chrome]').hidden = false }

  // He gives a thumbs up when you take him with you, then goes back to dozing.
  let nap
  const thumbs = () => { Zonko.play('learned'); clearTimeout(nap); nap = setTimeout(() => Zonko.play('doze'), 5200) }
  $$('[data-copy-install]').forEach((b) => b.addEventListener('click', async () => { if (await copy(b, cfg.install, b.parentElement.querySelector('code'))) thumbs() }))
  $('[data-send]').addEventListener('click', async (e) => {
    const link = 'https://zonko.company/'
    if (navigator.share) { try { await navigator.share({ title: 'Zonko for Claude Code', url: link }); thumbs() } catch { /* they closed it */ } return }
    if (await copy(e.currentTarget, link, $('.on-phone strong'))) thumbs()
  })

  // Clicking him presses whichever button is showing: Copy on a computer, Send it on a phone.
  $('#poke').addEventListener('click', () => [...$$('#bar button')].find((b) => b.offsetParent)?.click())

  const tabs = [...$$('[role=tab]')]
  const pick = (tab) => tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on })
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t))
    t.addEventListener('keydown', (e) => { const to = { ArrowRight: i + 1, ArrowLeft: i - 1 }[e.key]; if (to === undefined) return; const n = tabs[(to + tabs.length) % tabs.length]; pick(n); n.focus() })
  })

  $('[data-app]').addEventListener('click', () => pick($('#t2')))

  const { live, ticker, address } = cfg.coin
  if (live && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    $('#coin').hidden = $('[data-coin]').hidden = false
    fill('[data-ticker]', ticker); fill('[data-address]', address)
    $('[data-copy-address]').addEventListener('click', (e) => copy(e.currentTarget, address, $('[data-address]')))
    $('[data-pump]').href = `https://pump.fun/coin/${address}`
  }

  // The film plays while it's on screen, unless the visitor stopped it or asked for less motion.
  const film = $('video'), play = $('#play')
  let stopped = matchMedia('(prefers-reduced-motion: reduce)').matches
  const tell = () => { play.textContent = film.paused ? 'Play' : 'Pause' }
  film.addEventListener('play', tell); film.addEventListener('pause', tell)
  play.addEventListener('click', () => { stopped = !film.paused; if (stopped) film.pause(); else film.play() })
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) film.pause(); else if (!stopped) film.play().catch(() => {}) }, { threshold: .4 }).observe(film)
}
