import { expect, test } from 'claude-code/testing'
import { edited, freshProof, ran, unproven } from '../hooks/proof.js'
import { shorter, viewing } from '../hooks/shorter.js'
import { freshStuck, stuck } from '../hooks/stuck.js'

test('cuts passing tests and progress, and keeps every problem line', () => {
  const lines = Array.from({ length: 200 }, (_, i) => `tests/test_a.py::test_number_${i} PASSED [ ${i}%]`)
  lines.splice(90, 0, 'tests/test_a.py::test_bad FAILED [ 45%]', 'DeprecationWarning: old call')
  const cut = shorter(lines.join('\n'))
  expect(cut?.text.includes('test_bad FAILED')).toBe(true)
  expect(cut?.text.includes('DeprecationWarning: old call')).toBe(true)
  expect((cut?.text.length ?? 9e9) < 1000).toBe(true)
  expect(shorter('short')).toBe(null)
  const states = Array.from({ length: 100 }, (_, i) => `building ${i}% of the thing`)
  states.splice(50, 0, 'error: disk is full')
  expect(shorter(states.join('\r'))?.text).toBe('error: disk is full\nbuilding 99% of the thing')
})

test('leaves what Claude reads on purpose alone', () => {
  for (const command of ['cat a.js', 'cd x && git diff', 'sed -n 1,9p a', 'FOO=1 rg x', 'npm test; cat log', 'echo hi', 'npm test; echo "$(cat log)"', 'npm test; echo done; cat log', 'x=$(cat a.txt); echo "$x"', '$t = Get-Content a.txt; Write-Output $t']) expect(`${command} ${viewing(command)}`).toBe(`${command} true`)
  for (const command of ['npm test', 'npm test 2>&1 | tail -50', 'pip install x', 'cd a && make', 'npm test; echo "exit $?"', './test.ps1; "exit code: $LASTEXITCODE"', 'echo start && make', 'npm test; rc=$?; echo "exit $rc"']) expect(`${command} ${viewing(command)}`).toBe(`${command} false`)
})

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
