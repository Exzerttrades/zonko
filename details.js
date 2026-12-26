{
  const cfg = window.ZONKO
  const fill = (s, text) => document.querySelectorAll(s).forEach((n) => { n.textContent = text })
  fill('[data-needs]', cfg.needs); fill('[data-version]', cfg.version)
  document.querySelector('[data-source]').href = cfg.source
  // The newest version is whatever the install file points to right now. config.js is only the fallback.
  fetch('/marketplace.json').then((r) => r.text()).then((t) => { const v = t.match(/zonko-(\d+\.\d+\.\d+)\.zip/); if (v) fill('[data-version]', v[1]) }).catch(() => {})
}
