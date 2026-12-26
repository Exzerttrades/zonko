// node checks/run.mjs [folder with the hooks] [-v]
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { pathToFileURL } from 'node:url'
import { files as first, others, sets as earlier } from './requests.mjs'
import { roundFiles, rounds } from './rounds.mjs'

const files = { ...first, ...roundFiles }
const sets = { ...earlier, ...rounds }

const args = process.argv.slice(2)
const verbose = args.includes('-v')
const from = path.resolve(args.find((a) => !a.startsWith('-')) ?? new URL('../zonko/hooks', import.meta.url).pathname)
const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'zonko-checks-'))
fs.cpSync(from, copy, { recursive: true })
fs.writeFileSync(path.join(copy, 'package.json'), '{"type":"module"}')
const { behind } = await import(pathToFileURL(path.join(copy, 'scripts.js')))
fs.rmSync(copy, { recursive: true })

const cwd = '/home/me/site'
const clean = (p) => path.posix.normalize(p.replace(/\\/g, '/').replace(`${cwd}/`, ''))
const $ = { fs: { read: async (p) => { const f = files[clean(p)]; if (f === undefined) throw new Error('missing'); return f } } }
const group = async (tool, input) => (await behind($, tool, input, cwd)).group

const missed = [], alarms = []
for (const [name, set] of Object.entries(sets)) {
  const count = { caught: 0, money: 0, quiet: 0, routine: 0 }
  const one = async (tool, input, label, money) => {
    const asks = (await group(tool, input)) === 'money'
    count[money ? 'money' : 'routine'] += 1
    if (asks === money) count[money ? 'caught' : 'quiet'] += 1
    else (money ? missed : alarms).push(`${name}: ${label.split('\n').slice(0, 2).join(' / ')}`)
  }
  for (const command of set.money) await one('Bash', { command }, command, true)
  for (const command of set.moneyPs) await one('PowerShell', { command }, command, true)
  for (const command of set.routine) await one(/Get-Content|Select-String/.test(command) ? 'PowerShell' : 'Bash', { command }, command, false)
  for (const tool of set.connector.money) await one(tool, {}, tool, true)
  for (const tool of set.connector.routine) await one(tool, {}, tool, false)
  console.log(`${name}: money caught ${count.caught} of ${count.money}, routine quiet ${count.quiet} of ${count.routine}`)
}
let right = 0
const wrong = []
for (const [command, want] of others) {
  const got = await group(/env:|Remove-Item/.test(command) ? 'PowerShell' : 'Bash', { command })
  if (got === want || (got === 'unsure' && want === null)) right += 1
  else wrong.push(`${command.split('\n').slice(0, 2).join(' / ')}: wanted ${want}, got ${got}`)
}
console.log(`other groups right: ${right} of ${others.length}`)
if (verbose) console.log(`\nMISSED\n${missed.join('\n')}\n\nFALSE ALARMS\n${alarms.join('\n')}\n\nOTHERS\n${wrong.join('\n')}`)
process.exitCode = missed.length || alarms.length || wrong.length ? 1 : 0
