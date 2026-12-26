import { expect, test } from 'claude-code/testing'
import { backText, fresh, nextStep, receiptText, saw } from '../hooks/receipt.js'

test('one line for a job that changed something, and none for one that did not', () => {
  const log = fresh()
  saw(log, { tool: 'Bash', what: 'ls', worked: true, isTest: false })
  expect(receiptText(log, 1000)).toBe('')
  expect(receiptText(log, 600_000)).toBe('Ran 1 command.')
  saw(log, { tool: 'Edit', what: 'a.js', worked: true, isTest: false })
  saw(log, { tool: 'Write', what: '/home/x/.claude/projects/p/memory/a.md', worked: true, isTest: false })
  expect(receiptText(log, 1000)).toBe('Changed a.js. Ran 1 command.')
  expect(nextStep(log, true)?.kind).toBe('test')
  expect(nextStep(log, false)).toBe(null)
  saw(log, { tool: 'Bash', what: 'npm test', worked: true, isTest: true })
  expect(nextStep(log, true)).toBe(null)
  for (const what of ['b.js', 'c.js', 'd.js']) saw(log, { tool: 'Edit', what, worked: true, isTest: false })
  expect(receiptText(log, 1000)).toBe('Changed a.js, b.js and 2 more files. Ran 2 commands. The tests passed, before the last change.')
  saw(log, { tool: 'Bash', what: 'npm test', worked: false, isTest: true })
  expect(nextStep(log, true)?.kind).toBe('fix')
  expect(backText({ done: ['a.js'], left: [] }, false)).toBe('a.js is back to how it was before this job. Anything a command changed stays as it is.')
})
