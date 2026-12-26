// Real output of real tools, saved in output/. How much goes, and whether a line that tells of a problem ever does. node checks/shorter.mjs
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const temp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'zonko-shorter-')), 'shorter.mjs')
fs.copyFileSync(new URL('../zonko/hooks/shorter.js', import.meta.url).pathname, temp)
const { shorter } = await import(temp)
const from = new URL('output/', import.meta.url).pathname
let before = 0, after = 0, lost = 0
for (const name of fs.readdirSync(from).sort()) {
  const text = fs.readFileSync(from + name, 'utf8')
  const now = shorter(text)?.text ?? text
  const lines = text.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '').split(/[\r\n]+/).map((l) => l.trim())
  // A passed test may have "error" in its name.
  const gone = lines.filter((l) => /fail|error|warn|panic|expected/i.test(l) && !/^=== |^--- PASS|PASSED|✓/.test(l) && !now.includes(l))
  // Zonko leaves commands that failed as they are, so those count for the lost lines only.
  const failed = /fail|npm-warn|^pytest\.txt/.test(name)
  if (!failed) { before += text.length; after += now.length }
  lost += gone.length
  console.log(`${name.padEnd(26)}${String(text.length).padStart(7)} ->${String(now.length).padStart(7)}${failed ? '  (failed, so left alone for real)' : ''}${gone.length ? `  LOST: ${gone[0]}` : ''}`)
}
console.log(`commands that worked: ${before} -> ${after} characters, ${Math.round(100 - (after / before) * 100)}% less\nproblem lines lost: ${lost}`)
process.exitCode = lost ? 1 : 0
