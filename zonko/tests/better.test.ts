import { expect, test } from 'claude-code/testing'
import { edited, freshProof, ran, unproven } from '../hooks/proof.js'
import { freshStuck, stuck } from '../hooks/stuck.js'
import { moved, rememberText, settled } from '../hooks/work.js'

test('speaks up at the third same error, not at different ones', () => {
  const go = (texts: string[]) => { const seen = freshStuck(); return texts.map((text) => stuck(seen, '', { tool: 'Bash', what: 'npm test', text, worked: text === 'ok' })).join('') }
  expect(go(['a.js:4 Error: x in 2 ms', 'a.js:9 Error: x in 7 ms', 'a.js:5 Error: x in 3 ms'])).toBe('003')
  expect(go(['Error: x', 'Error: y', 'Error: z'])).toBe('000')
  expect(go(['Error: x', 'Error: x', 'ok', 'Error: x'])).toBe('0000')
  expect(go(['Exit code 1', 'Exit code 1', 'Exit code 1'])).toBe('000')
})

test('holds "tests pass" against what ran', () => {
  const proof = edited(freshProof(), '/p/a.js')
  expect(unproven(proof, 'Done. All tests pass.')?.fact).toBe('I saw no test run since a.js changed')
  expect(unproven(proof, "I didn't run the tests. They should pass.")).toBe(null)
  ran(proof, 'npm test', '3 failed, 2 passed', false)
  expect(unproven(proof, 'All tests pass.')?.fact).toBe('the last test run I saw failed')
  ran(proof, 'npm test', '5 passed', true)
  expect(unproven(proof, 'All tests pass.')).toBe(null)
})

test('someone who updated is told before Haiku is used, and keeps what they had', () => {
  const setup = { times: 1, extras: { shorter: true, proof: true }, answers: { small: true }, own: ['Use tabs'] }
  const first = moved(setup)
  expect(first?.id).toBe('work')
  expect(/Claude Haiku/.test(first?.text ?? '')).toBe(true)
  const kept = settled(setup, 'work', false)
  expect(Boolean(kept.extras.whole)).toBe(false)
  expect(kept.extras.proof).toBe(true)
  expect(moved(kept)?.id).toBe('answers')
  expect(/- Use tabs/.test(rememberText(kept))).toBe(true)
  const next = settled(kept, 'answers', true)
  expect(moved(next)?.id).toBe('gone')
  expect(moved(settled(next, 'gone', false))).toBe(null)
  expect(moved({ times: 1, extras: { stuck: true, proof: true, whole: true } })).toBe(null)
  expect(settled(setup, 'work', true).extras.whole).toBe(true)
})
