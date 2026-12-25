// Everything that changes at launch lives here.
window.ZONKO = {
  // The one line people paste into Claude Code. null shows "not out yet" everywhere.
  install: null,
  // Where the code can be read, and the optional Windows zip. null hides the link.
  source: null,
  windowsZip: null,
  needs: '2.1.287',
  x: 'https://x.com/ZonkoLGTM',
  // The coin section stays hidden until live is true AND the address looks real.
  coin: { live: false, ticker: '', address: '' },
}
