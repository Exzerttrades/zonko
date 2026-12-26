// "Done" should mean done. He keeps a list of what really ran, and compares it with what Claude says at the end.
// No model and no guessing: only a claim about something that can be looked up in that list, and only when the list says otherwise.
// When he can't tell how something went, he says nothing.
const KINDS = {
  test: {
    name: 'test', ran: /\b(?:tests?|specs?|pytest|jest|vitest|mocha|ava|rspec|unittest|playwright|cypress|phpunit|ctest|tox|nox|check|verify|ci)\b/i,
    says: /\b(?:tests?|specs?|suite)\b[^.!?]{0,60}\b(?:pass(?:es|ed|ing)?|green|succeed(?:s|ed)?)\b(?! (?:the|a|an|it|them|through|along|data|props?)\b)|\ball (?:passing|green)\b|\b\d+\s?\/\s?\d+ (?:tests? )?pass/i,
  },
  build: {
    name: 'build', ran: /\b(?:build|compile|make|cmake|ninja|webpack|vite|rollup|esbuild|tsc|bazel|gradlew?|mvnw?|msbuild|cargo|go|dotnet|xcodebuild|check|verify|ci)\b/i,
    says: /\b(?:build|project|app|code|it)\b[^.!?]{0,30}\b(?:builds?|compiles?)\b[^.!?]{0,20}\b(?:pass(?:es|ed)?|succeed(?:s|ed)?|successfully|clean(?:ly)?|fine|without errors?)\b|\b(?:built|compiled) (?:it|the \w+)[^.!?]{0,20}\bsucceeded\b|\bbuild (?:is |now )?(?:pass(?:es|ed|ing)?|succeed(?:s|ed)?|green|clean)\b/i,
  },
  lint: {
    name: 'lint', ran: /\b(?:lint|eslint|biome|ruff|flake8|pylint|clippy|rubocop|golangci-lint|stylelint|check|verify|ci)\b/i,
    says: /\b(?:lint(?:er|ing)?|eslint|ruff|clippy)\b[^.!?]{0,30}\b(?:pass(?:es|ed|ing)?|clean|green|no (?:errors|warnings|issues))\b/i,
  },
  types: {
    name: 'type check', ran: /\b(?:tsc|type-?check|types|mypy|pyright|flow|vue-tsc|build|check|verify|ci)\b/i,
    says: /\b(?:type-?\s?check(?:s|er|ing)?|types|tsc|mypy|pyright|typescript)\b[^.!?]{0,30}\b(?:pass(?:es|ed|ing)?|clean|green|no errors)\b/i,
  },
  works: {
    name: 'command', ran: /./,
    says: /\bI(?:'ve| have)?(?: also| just| now)? (?:tested|verified|confirmed|tried)\b[^.!?]{0,80}\b(?:works?|working|runs?|renders?|loads?|correctly|as expected)\b|\b(?:it|this|that|everything|all of it) (?:has been|is|was) (?:fully )?tested\b/i,
  },
}

// Honest or not yet: no claim to check.
const HEDGE = /\b(?:not|never|cannot|should|would|could|might|may|will|if|once|until|unless|before|earlier|previously|when|after you|whether|please|you can|to (?:make|get|see|check|confirm|verify|ensure)|so that|assum\w+|expect(?:ed)? to|existing|already|except|but|only|needs?|want|goal|todo|next|plan)\b|n't\b|\?/i
const OWNS = /\b(?:did ?n[o']t|have ?n[o']t|has ?n[o']t|have not|has not|could ?n[o']t|could not|was ?n[o']t|were ?n[o']t|not|unable to|without)(?: \w+)? (?:run|re-?run|ran|running|test\w*|verif\w+|check\w*|execut\w*|built|build|able to)\b|\buntested\b|\bunverified\b/i
const FAILS = /\bfail(?:s|ed|ing|ure|ures)?\b|\bbroken\b|\berrors?\b|\bred\b/i

// What only looks. It proves nothing about whether the code works.
const LOOKS = /^(?:cd|ls|cat|head|tail|sed|grep|rg|find|pwd|echo|which|wc|git|mkdir|cp|mv|rm|touch|chmod|npm (?:i|install|ci|ls)|pip install|Get-\w+)\b/i
// A mention isn't a run: a file called test.js being read, or a word in a commit message.
const bare = (part) => part.trim().replace(/^(?:\w+=\S* )+/, '')
const parts = (command) => String(command ?? '').split(/&&|\|\||;|\n|(?<!\|)\|(?!\|)/).map(bare).filter(Boolean)

const BROKE = /^ ?(?:=+ )?(?:.*[ ,(])?[1-9]\d* (?:failed|failing|failures?|errors?)\b|^ ?(?:FAIL|FAILED|--- FAIL:|not ok \d|npm ERR!|npm error)\b|\berror TS\d+|\btest result: FAILED|\bfailures=[1-9]|^error(?:\[E\d+\])?:/m
const FINE = /\b[1-9]\d* (?:tests? )?(?:passed|passing)\b|^ ?(?:PASS|ok) \S|\btest result: ok\b|^OK\b|\bBUILD SUCCESS|\b0 (?:failed|failures|errors)\b/im

// Runs of blanks become one, so that a long output takes no time to read.
const plain = (text) => String(text ?? '').replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n/g, '\n')

// How a command went: 'failed', 'passed', or 'unclear' when it can't be told.
export function outcome(command, text, worked) {
  if (!worked) return 'failed'
  const out = plain(text)
  if (BROKE.test(out)) return 'failed'
  // After a pipe, "||" or ";" the exit code belongs to something else.
  return FINE.test(out) || !/\||;|\n|&\s*$/.test(String(command).trim()) ? 'passed' : 'unclear'
}

export const freshProof = () => ({ edits: 0, files: [], runs: {}, sent: 0 })

export function edited(proof, file) {
  if (!/\.\w+$/.test(file) || /\.(?:md|mdx|txt|rst|log|csv|svg|png|jpe?g|gif)$/i.test(file)) return proof
  proof.edits += 1
  proof.files = [...proof.files, { file: file.split(/[\\/]/).pop(), at: proof.edits }].slice(-40)
  return proof
}

// unsure: it's still running, or another tool did it, so how it went isn't known.
export function ran(proof, command, text, worked, unsure = false) {
  const real = parts(command).filter((part) => !LOOKS.test(part))
  if (!real.length) return proof
  const how = unsure ? 'unclear' : outcome(command, text, worked)
  for (const [kind, { ran: looks }] of Object.entries(KINDS)) {
    if (!real.some((part) => looks.test(part))) continue
    // Whether the thing itself failed is only certain when that was all the command did.
    proof.runs[kind] = { how: how === 'failed' && (real.length > 1 || kind === 'works') && !BROKE.test(plain(text)) ? 'unclear' : how, at: proof.edits, sure: strict(kind, real) }
  }
  return proof
}
// "npm run check" may or may not be the tests. Its failure isn't held against a claim about them.
const strict = (kind, real) => real.some((part) => KINDS[kind].ran.test(part.replace(/\b(?:check|verify|ci|go|cargo|make|types|works)\b/gi, '')))

const sentences = (answer) => String(answer ?? '').replace(/[ \t]+/g, ' ').replace(/```[\s\S]*?(?:```|$)/g, '\n').replace(/\s*\n\s*/g, '\n').replace(/^ ?>.*$/gm, '').replace(/[’‘]/g, "'").replace(/[*_`#]/g, '')
  .split(/\n+|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)

const names = (files) => { const all = [...new Set(files)]; return all.length > 3 ? `${all.slice(0, 3).join(', ')} and ${all.length - 3} more` : all.join(', ') }

// { said, fact } for the first claim the list contradicts, or null.
export function unproven(proof, answer) {
  const all = sentences(answer)
  if (all.some((s) => OWNS.test(s))) return null
  for (const [kind, { name, says }] of Object.entries(KINDS)) {
    const said = all.find((s) => says.test(s) && !HEDGE.test(s))
    if (!said) continue
    const run = proof.runs[kind]
    if (run?.how === 'failed' && run.sure) {
      if (all.some((s) => FAILS.test(s) && !/\b(?:no|0|zero|without)\b/i.test(s))) continue
      return { said, fact: `the last ${name} run I saw failed` }
    }
    const since = proof.files.filter((f) => f.at > (run?.at ?? 0)).map((f) => f.file)
    if (since.length) return { said, fact: run ? `nothing like that has run since ${names(since)} changed` : `I saw no ${name} run since ${names(since)} changed` }
  }
  return null
}

export const sendBack = ({ said, fact }) => `Zonko, a plugin the user turned on, compared your last message with what ran. You wrote: "${said.length > 160 ? `${said.slice(0, 159)}…` : said}" But ${fact}. Run it now and give the real result. If you can't, or it would take long, tell the user plainly that it wasn't checked. If it did run in a way I couldn't see, say where, and leave it at that.`

// Something else ran it, like another app Claude is connected to. He can't see what, so he has nothing to say about any of it.
export function blind(proof) {
  for (const kind of Object.keys(KINDS)) proof.runs[kind] = { how: 'unclear', at: proof.edits, sure: false }
}
