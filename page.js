{
  const cfg = window.ZONKO
  const $ = (s) => document.querySelector(s), $$ = (s) => document.querySelectorAll(s)
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }

  // launch settings
  const copy = (button, text) => button.addEventListener('click', async () => {
    const label = button.innerHTML
    if (button.disabled) return
    try { await navigator.clipboard.writeText(text); button.textContent = 'copied' } catch {
      const r = document.createRange(); r.selectNodeContents(button.querySelector('code') ?? button.parentElement.querySelector('code')); getSelection().removeAllRanges(); getSelection().addRange(r); return
    }
    button.disabled = true
    setTimeout(() => { button.innerHTML = label; button.disabled = false }, 1400)
  })
  $$('[data-x]').forEach((a) => { a.href = cfg.x })
  $$('[data-copy]').forEach((b) => copy(b, b.dataset.copy))
  $('[data-needs]').textContent = cfg.needs
  const box = $('[data-install]')
  if (cfg.install) {
    const b = el('button', { textContent: 'Copy' })
    box.append(el('code', { textContent: cfg.install }), b); copy(b, cfg.install)
  } else box.append(el('p', {}, 'He’s not out yet. The line you paste goes here the day he is, and ', el('a', { href: cfg.x, textContent: '@ZonkoLGTM' }), ' will say so.'))
  const links = $('[data-links]')
  if (cfg.windowsZip) {
    $('[data-windows]').hidden = false
    $('[data-zip]').href = cfg.windowsZip
  }
  if (cfg.source) links.append(el('a', { href: cfg.source, textContent: 'Read his code' }))
  const { live, ticker, address } = cfg.coin
  if (live && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    $('#coin').hidden = $('[data-coin]').hidden = false
    $('[data-ticker]').textContent = ticker
    $('[data-address]').textContent = address
    copy($('[data-copy-address]'), address)
    $('[data-pump]').href = `https://pump.fun/coin/${address}`
  }

  // the prompt he sleeps on
  const ask = $('#ask'), wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const show = (small, strong, code, buttons = [], under = '') => {
    const had = ask.contains(document.activeElement)
    const text = el('div', { className: 't' }, el('small', { textContent: small }), el('strong', { textContent: strong, className: code ? 'c' : 'big' }), el('small', { textContent: under }))
    text.setAttribute('aria-live', 'polite'); text.tabIndex = -1
    ask.replaceChildren(text, ...(buttons.length ? [el('div', { className: 'b' }, ...buttons)] : []))
    if (had) (buttons[0] ?? text).focus({ preventScroll: true })
  }
  const question = (small, command, options = ['Yes', 'No'], under, code = true) => new Promise((done) =>
    show(small, command, code, options.map((o) => el('button', { textContent: o, onclick: () => done(o) })), under))

  const run = async (command, under) => { show('Claude runs', command, true, [], under); await wait(1900) }
  async function play() {
    await question('You ask Claude', 'fix the header', ['Send'], 'Auto mode is on.', false)
    Zonko.play('asleep')
    await run('npm test', 'Part of the job. No pop-up.')
    await run('git commit -m "fix header"', 'Part of the job. No pop-up.')
    Zonko.play('alert')
    const answer = await question('Claude wants to run', 'npm install -g pm2', ['Yes', 'No'], 'Zonko: You didn’t ask for this.')
    show(answer === 'No' ? 'ok, it didn’t run.' : 'ok, it ran.', 'npm install -g pm2', true, [], 'That one was yours to decide.')
    await wait(1500)
    Zonko.play('doze')
    const pick = await question('', 'back to sleep.', ['Set up Zonko', 'Again'], undefined, false)
    if (pick !== 'Again') $('#install').scrollIntoView()
    Zonko.play('wake')
    play()
  }
  play()
}
