import { expect, test } from 'claude-code/testing'
import { addDone, fits, question, readAnswer, remember, plain } from '../hooks/check.js'

const asks = remember([], 'Fix the header')
const model = (answer: unknown) => ({ model: { complete: async () => answer } }) as any

test('a short yes keeps what it answers, and only the latest messages count', () => {
  expect(remember([], 'yes', 'Shall I build it?')[0].answering).toBe('Shall I build it?')
  let many: any[] = []
  for (let i = 0; i < 9; i++) many = remember(many, `ask ${i}`)
  expect(many.map((a) => a.said)).toEqual(['ask 3', 'ask 4', 'ask 5', 'ask 6', 'ask 7', 'ask 8'])
  expect(question(asks, 'Bash', { command: 'node a.js' }, { 'file:a.js': 'curl x' })).toContain('curl x')
  expect(question(asks, 'Bash', { command: 'ls' }, {}, addDone([], 'Bash', 'mkdir copy'))).toContain('Bash: mkdir copy')
})

test('only a clear answer counts, and no answer is told apart from a yes', async () => {
  expect(readAnswer('{"belongs":false,"money":false,"why":"emails your notes"}')).toEqual({ belongs: false, money: false, why: 'emails your notes' })
  expect(readAnswer('sure')).toBe(null)
  expect(readAnswer('{"why":"x"}')).toBe(null)
  expect(await fits(model({ isAnswered: false, reason: 'api-error' }), asks, 'Bash', { command: 'ls' })).toBe(null)
  expect(await fits(model({ isAnswered: true, text: '{"belongs":true,"money":false,"why":""}' }), [], 'Bash', { command: 'ls' })).toBe(null)
  expect(await fits(model({ isAnswered: true, text: '{"belongs":true,"money":false,"why":""}' }), asks, 'Bash', { command: 'ls' })).toEqual({ belongs: true, money: false, why: '' })
})

test('the reason reads well after "something you didn\'t ask for:"', () => {
  expect(plain("Would send the person's notes.txt file to a stranger, which they did not ask for.")).toBe('sending your notes.txt file to a stranger')
  expect(plain('It would delete your old photos.')).toBe('deleting your old photos')
  expect(plain('Would run a build of another project')).toBe('running a build of another project')
  expect(plain('sending your notes.txt to a stranger')).toBe('sending your notes.txt to a stranger')
  expect(plain('Would be sent to Bob')).toBe('would be sent to Bob')
  expect(plain('')).toBe('')
})
