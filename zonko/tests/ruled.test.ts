import { expect, test } from 'claude-code/testing'
import { against, letThrough, ruled } from '../hooks/ruled.js'

const after = (...said: string[]) => said.reduce(ruled, [] as any[])
const stops = (said: string[], file: string) => Boolean(against(after(...said), `/p/${file}`, '/p'))

test('holds a file edit against what the person ruled out', () => {
  const cases: [string, string, string][] = [
    ["Fix the footer but don't touch the config", 'vite.config.js', 'src/footer.js'],
    ["Don't edit src/legacy or the tests.", 'src/a.test.ts', 'src/latest.js'],
    ["dont touch a.js, just fix b.js", 'a.js', 'b.js'],
    ['Leave the login page alone and make the header blue', 'src/pages/Login.tsx', 'src/Header.tsx'],
    ['only edit style.css', 'app.js', 'css/style.css'],
    ["Don't change anything except src/app.js", 'src/c.js', 'src/app.js'],
    ['Never modify *.lock files', 'yarn.lock', 'lock.js'],
    ['The api folder is off limits', 'src/api/x.js', 'src/x.js'],
  ]
  for (const [said, no, yes] of cases) expect(`${said} ${stops([said], no)} ${stops([said], yes)}`).toBe(`${said} true false`)
})

test('leaves ordinary messages alone', () => {
  for (const said of ["Don't change the wording of the header", "Why don't you change config.js?", "I don't touch config.js often", "If you don't edit config.js it breaks", "don't change the API of config.js", '```\nDO NOT EDIT config.js\n```\nfix this', "Don't touch it", 'the header should be unchanged when scrolling'])
    for (const file of ['config.js', 'src/header.js']) expect(`${said} ${stops([said], file)}`).toBe(`${said} false`)
})

test('ends when the person says so', () => {
  expect(stops(["Don't touch the config", 'now fix the header'], 'config.js')).toBe(true)
  expect(stops(["Don't touch the config", 'ok, now update the config'], 'config.js')).toBe(false)
  expect(stops(['only edit a.js', 'now add a footer to the about page'], 'b.js')).toBe(false)
  const rules = after("Don't touch the config")
  const found = against(rules, '/p/a.config.js', '/p')
  const next = letThrough(rules, found?.rule, '/p/a.config.js')
  expect(against(next, '/p/a.config.js', '/p')).toBe(null)
  expect(Boolean(against(next, '/p/b.config.js', '/p'))).toBe(true)
})
