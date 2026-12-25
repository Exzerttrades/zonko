// The character. Put a transparent PNG for each mood in the plugin's art folder and it appears:
// waiting.png, notice.png, count.png (two dots of three), learned.png, alert.png. With no picture, nothing is drawn.
const WORDS = { waiting: 'Waiting', notice: 'Noted', count: 'Two of three', learned: '"looks good to me"', alert: 'You decide this one' }
const pictures = new Map()

export async function character($, e, mood, columns, rows) {
  const { Image } = $.ui.resolve(e)
  if (!Image) return null
  if (!pictures.has(mood)) {
    const path = `${$.plugin.root}/art/${mood}.png`
    pictures.set(mood, (await $.fs.exists(path)) ? (await $.fs.read(path, { as: 'bytes' })).base64 : null)
  }
  const png = pictures.get(mood)
  return png ? Image({ key: 'character', source: { png }, columns, rows, alt: WORDS[mood] }) : null
}
