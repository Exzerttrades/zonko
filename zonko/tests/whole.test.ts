import { expect, test } from 'claude-code/testing'
import { did, finishText, leftOut, leftText, question, readMissing, worthIt } from '../hooks/whole.js'

test('notes what was done, and never quotes a password file', () => {
  let acts = did([], 'Read', { file_path: 'a.js' }, true)
  expect(acts.length).toBe(0)
  acts = did(acts, 'Edit', { file_path: 'a.js', new_string: 'let  b = 1' }, true)
  acts = did(acts, 'Write', { file_path: 'app/.env', content: 'KEY=abc123' }, true)
  acts = did(acts, 'Bash', { tool: 'Bash', tool_use_id: 'x', command: 'npm test' }, false)
  expect(acts.join('|')).toBe('Edit: a.js => let b = 1|Write: app/.env|FAILED Bash: npm test')
  expect(did([], 'Bash', { command: 'DB_PASSWORD=hunter22 node a.js' }, true).join()).toBe('Bash: DB_PASSWORD=[hidden] node a.js')
  for (let i = 0; i < 90; i++) acts = did(acts, 'Bash', { command: `echo ${i}` }, true)
  expect(acts.length).toBe(93)
  const long = question([{ said: 'do it', answering: '' }], [...Array(200)].map((_, i) => `Edit: file${i}.js => ${'x'.repeat(400)}`), 'done')
  expect(long.length < 11_000 && /file199\.js/.test(long) && /file50\.js/.test(long) && /50 earlier steps/.test(long)).toBe(true)
})

test('only looks back at a job with more than one part that did something', () => {
  const acts = ['Edit: a.js']
  expect(worthIt('Fix the typo', acts)).toBe(false)
  expect(worthIt('Add the search box to the page and translate the footer', acts)).toBe(true)
  expect(worthIt('Add the search box to the page and translate the footer', [])).toBe(false)
  expect(worthIt('yes do all three', acts, 'I can remove the phone field, show errors sooner and color the button.')).toBe(true)
  expect(worthIt('lets do it all again', acts, 'Done.', 'Write list.txt with three fruits, and poem.txt with a poem')).toBe(true)
  expect(did([], 'mcp__ccd_turn__update_plan', { items: [] }, true).length).toBe(0)
  expect(worthIt('Fix the typo', acts, 'I can remove the phone field, show errors sooner and color the button.')).toBe(false)
})

test('reads the answer, and says nothing without one', async () => {
  expect(JSON.stringify(readMissing('{"missing":["add  the PDF.","",3]}'))).toBe('["add the PDF"]')
  expect(readMissing('no idea')).toBe(null)
  expect(leftText(['add the PDF', 'sort by date'])).toBe('Claude may have left something out: add the PDF; sort by date.')
  expect(/- add the PDF\n/.test(finishText(['add the PDF']))).toBe(true)
  const asks = [{ said: 'Make the report as a CSV and a PDF, sorted by date', answering: '' }]
  const model = (answer: any) => ({ model: { complete: async () => answer } })
  expect(JSON.stringify(await leftOut(model({ isAnswered: true, text: '{"missing":["add the PDF"]}' }), asks, ['Bash: x'], 'done'))).toBe('["add the PDF"]')
  expect(await leftOut(model({ isAnswered: false }), asks, ['Bash: x'], 'done')).toBe(null)
  expect(await leftOut({ model: { complete: async () => { throw new Error('x') } } }, asks, ['Bash: x'], 'done')).toBe(null)
})
