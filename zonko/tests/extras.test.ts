import { expect, test } from 'claude-code/testing'
import { briefText, fresh, nextStep, onlyGoOn, saw } from '../hooks/extras.js'

test('offers to go on only when Claude asks nothing else', () => {
  for (const said of ['Step 1 is done.\n\nShall I continue?', 'Tests pass. Should I go ahead with the next step?', 'Want me to keep going?', 'Let me know if you would like me to continue.', 'Do you want me to proceed?', "That's two of five files. Would you like me to do the rest?"])
    expect(`${said}: ${onlyGoOn(said)}`).toBe(`${said}: true`)
  for (const said of [
    'Shall I deploy it?', 'Should I continue and push to main?', 'Want me to go ahead and delete the old folder?', 'Shall I continue with Postgres or SQLite?', 'Which one do you want?', 'Shall I continue, or would you like to look first?',
    'Do you want me to go on? Also, what should the title be?', 'All done.', 'I continued with the next step.', '', 'Should I go ahead and install Redis?', 'Would you like me to proceed with the production migration?', 'Do you want me to proceed without the tests?',
  ]) expect(`${said}: ${onlyGoOn(said)}`).toBe(`${said}: false`)
})

test('offers one next step, the most pressing first', () => {
  const log = fresh()
  saw(log, { tool: 'Edit', what: 'a.js', worked: true, isTest: false })
  expect(nextStep(log, true)?.kind).toBe('test')
  expect(nextStep(log, false)).toBe(null)
  expect(nextStep(log, false, 'Step 1 is done. Shall I continue?')?.label).toBe('Keep going')
  saw(log, { tool: 'Bash', what: 'npm test', worked: true, isTest: true })
  expect(nextStep(log, true)).toBe(null)
  for (let i = 0; i < 2; i++) saw(log, { tool: 'Bash', what: 'npm test', worked: false, isTest: true })
  expect(nextStep(log, true)?.kind).toBe('fix')
  saw(log, { tool: 'Bash', what: 'npm test', worked: false, isTest: true })
  expect(nextStep(log, true)?.kind).toBe('loop')
  expect(briefText(log, 600_000)).toBe('10 min: 5 steps, 1 file changed, tests failed, no pop-ups.')
})
