// Everything that changes with a release lives here.
window.ZONKO = {
  version: '0.12.2',
  needs: '2.1.292',
  install: '/plugin install zonko --marketplace https://zonko.company/marketplace.json',
  source: 'https://github.com/Exzerttrades/zonko',
  windowsZip: 'https://github.com/Exzerttrades/zonko/raw/main/dist/zonko-windows.zip',
  x: 'https://x.com/ZonkoLGTM',
  // The store link. While it's null the page says "coming soon" and has no install button.
  chrome: null,
  // The coin section stays hidden until live is true AND the address looks real.
  coin: { live: true, ticker: '$ZONKO', address: 'GE64hKok6XZBTXvqeTC9qTBaxrhmU6mqbKXnzeUMpump' },
}
