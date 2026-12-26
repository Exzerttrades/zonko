// While a command is checked and runs, he's in its line of the chat. This keeps which command that is and what he does there:
// 'in' while it's checked and runs, 'ok' with a thumbs up, 'out' when it failed or was refused, 'stop' while the person is asked.
// Claude never waits for any of it. When commands come faster than he can move, he skips to the newest one.
const LASTS = { in: 1700, ok: 1300, out: 500, stop: 0 } // how long each is seen at least: he needs over half a second to get there
const OVER = { ok: 1900, out: 720 } // when he has left again

export const freshRider = () => ({ id: null, state: null, at: 0, next: null, timer: null, play: 0 })

// after(ms, f) runs f later and can be cancelled. redraw() has the chat drawn again.
export function ride(r, id, state, { after, redraw, now = Date.now }) {
  const show = (want) => {
    r.timer?.cancel()
    Object.assign(r, { ...want, at: now(), next: null, play: r.play + 1 })
    r.timer = OVER[want.state] ? after(OVER[want.state], () => { Object.assign(r, { id: null, state: null, timer: null }); redraw() }) : null
    redraw()
  }
  const take = () => { if (r.next) show(r.next) }
  // Only what he was in can end. A line he never got to is left alone.
  if (r.next?.id !== id && r.id !== id && state !== 'in' && state !== 'stop') return
  r.next = { id, state }
  const left = !r.state || state === 'stop' ? 0 : r.at + LASTS[r.state] - now()
  if (left <= 0) return take()
  r.timer?.cancel()
  r.timer = after(left, take)
}

export function off(r) {
  r.timer?.cancel()
  Object.assign(r, freshRider(), { play: r.play })
}

export const label = (input) => String(input?.description ?? input?.command ?? input?.file_path ?? input?.url ?? '')
// What's written on him while he's in the line: the command in a few words, or what's being written, without the folders before it.
export function inLineOf(call) {
  const file = call?.input?.file_path ?? call?.input?.notebook_path
  if (file) return `${call.tool === 'Write' ? 'Write' : 'Edit'} ${String(file).split(/[\\/]/).pop()}`.slice(0, 140)
  return label(call?.input).split('\n')[0].slice(0, 140)
}
// How far the goo runs: about as far as the words do.
export const widthOf = (input, room = 640) => Math.round(Math.min(room, 560, Math.max(190, label(input).length * 7.2 + 100)))

export function lineArt(source, width, play) {
  const at = width - 42
  return { width: at + 62, height: 84, source: source.replaceAll('__W__', at + 62).replaceAll('__P__', width).replaceAll('__X__', at).replaceAll('__R__', width).replace('id="line"', `id="line-${play}"`).replaceAll('id="g"', `id="g${play}"`).replaceAll('id="c"', `id="c${play}"`).replaceAll('url(#g)', `url(#g${play})`).replaceAll('url(#c)', `url(#c${play})`) }
}
