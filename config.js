// Everything that changes at launch lives here.
window.ZONKO = {
  // The one line people paste into Claude Code. null shows "not out yet" everywhere.
  install: '/plugin install zonko --marketplace https://zonko.company/marketplace.json',
  // Where the code can be read, and the optional Windows zip. null hides the link.
  source: 'https://github.com/Exzerttrades/zonko',
  windowsZip: 'https://github.com/Exzerttrades/zonko/raw/main/dist/zonko-windows.zip',
  needs: '2.1.292',
  x: 'https://x.com/ZonkoLGTM',
  // The coin section stays hidden until live is true AND the address looks real.
  coin: { live: true, ticker: '$ZONKO', address: 'GE64hKok6XZBTXvqeTC9qTBaxrhmU6mqbKXnzeUMpump' },
}
