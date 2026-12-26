import { lineArt } from './rider.js'

// The character. motion/<mood>.svg moves by itself, in the desktop app and VS Code. A terminal gets the still art/<mood>.png.
const WORDS = { waiting: 'Waiting', notice: 'Noted', count: 'Two of three', learned: '"looks good to me"', alert: 'You decide this one', trick: 'Doing a trick', cheer: 'Doing a trick', tests: 'Doing a trick' }
const FILES = { cheer: 'trick', tests: 'trick' }
const files = new Map()

async function load($, path, options) {
  if (!files.has(path)) {
    const full = `${$.plugin.root}/${path}`
    files.set(path, (await $.fs.exists(full)) ? await $.fs.read(full, options) : null)
  }
  return files.get(path)
}

export function canMove($, e) {
  return Boolean($.ui.resolve(e).Svg)
}

// `play` goes up by one for each new moment, so the same movement starts over instead of resting on its last frame.
export async function character($, e, mood, play, columns, rows) {
  const { Image, Svg } = $.ui.resolve(e)
  const moving = Svg && (await load($, `motion/${FILES[mood] ?? mood}.svg`))
  if (moving) {
    const source = moving.replace('id="zonko"', `id="zonko-${play}"`)
    return Svg({ source, alt: WORDS[mood], width: columns * 8, height: columns * 6, isInteractive: true })
  }
  const still = Image && (await load($, `art/${WORDS[mood] === WORDS.trick ? 'learned' : mood}.png`, { as: 'bytes' }))
  return still ? Image({ key: 'character', source: { png: still.base64 }, columns, rows, alt: WORDS[mood] }) : null
}

// Him inside a command's line. An image, so that the mouse still reaches the chat under it.
export async function linePicture($, e, state, width, play) {
  const { Svg } = $.ui.resolve(e)
  const source = await load($, `motion/line-${state}.svg`)
  return source && Svg({ ...lineArt(source, width, play), alt: { in: 'Zonko is checking this one', ok: '"looks good to me"', out: "Zonko is out of this one", stop: 'You decide this one' }[state] })
}
