{
  const cfg = window.ZONKO
  for (const n of document.querySelectorAll('[data-needs]')) n.textContent = cfg.needs
  for (const n of document.querySelectorAll('[data-version]')) n.textContent = cfg.version
  document.querySelector('[data-source]').href = cfg.source
}
