// The head start: routine things a person can allow in one go for the project they're in.
import { narrowRule, scriptName, sensitive } from './classify.js'

export const START = [
  { id: 'checks', title: "This project's own tests, builds and checks" },
  { id: 'docs', title: 'Reading well-known docs sites' },
]

// Reference sites whose pages are written by the project itself, not by visitors.
const DOCS = ['developer.mozilla.org', 'docs.python.org', 'nodejs.org', 'react.dev', 'nextjs.org', 'www.typescriptlang.org', 'vite.dev', 'tailwindcss.com', 'doc.rust-lang.org', 'go.dev', 'learn.microsoft.com', 'code.claude.com']

const CHECK_NAME = /^(test|build|lint|typecheck|type-check|check|format|fmt|compile)([:_-][\w:.-]+)?$/
// Every part of the script has to start with a tool that only tests, builds or checks.
const CHECK_TOOL = /^(tsc|vite build|next (build|lint)|webpack|rollup|esbuild|tsup|astro (build|check)|svelte-check|jest|vitest|mocha|ava|playwright test|cypress run|eslint|prettier|biome|stylelint)(\s|$)/

const isCheck = (body) => !sensitive('Bash', { command: body }) && !/[|;<>`$]|(^|[^&])&([^&]|$)/.test(body) && body.split('&&').every((part) => CHECK_TOOL.test(part.trim()))

async function commandsHere($) {
  const has = (file) => $.fs.exists(file)
  const commands = []
  if (await has('package.json')) {
    const manager = (await has('pnpm-lock.yaml')) ? 'pnpm' : (await has('yarn.lock')) ? 'yarn' : (await has('bun.lock')) || (await has('bun.lockb')) ? 'bun' : 'npm'
    const scripts = JSON.parse(await $.fs.read('package.json')).scripts ?? {}
    for (const name of Object.keys(scripts)) {
      const parts = [`pre${name}`, name, `post${name}`].map((key) => scripts[key]).filter(Boolean).map(String)
      if (!CHECK_NAME.test(name) || !parts.every(isCheck)) continue
      commands.push(`${manager} run ${name}`)
      if (name === 'test') commands.push(`${manager} test`)
    }
  }
  if ((await has('pytest.ini')) || (await has('pyproject.toml'))) commands.push('pytest', 'python -m pytest')
  if (await has('Cargo.toml')) commands.push('cargo check', 'cargo build', 'cargo test', 'cargo clippy')
  if (await has('go.mod')) commands.push('go build ./...', 'go test ./...', 'go vet ./...')
  return commands
}

// What the head start would allow in this project: [{ label, rules, scripts }]
export async function headStart($, cwd, picked) {
  const items = []
  if (picked.checks) {
    let commands = []
    try { commands = await commandsHere($) } catch { /* an unreadable package.json gets no head start */ }
    const rules = commands.flatMap((command) => ['Bash', 'PowerShell'].map((tool) => narrowRule(tool, { command }, cwd)?.rule)).filter(Boolean)
    const scripts = {}
    for (const command of commands) {
      const name = scriptName('Bash', { command })
      if (name) scripts[name] = await scriptText($, name)
    }
    if (rules.length) items.push({ label: `running ${commands.join(', ')}`, rules, scripts })
  }
  if (picked.docs) items.push({ label: `reading ${DOCS.length} docs sites, such as ${DOCS[0]}`, rules: DOCS.map((site) => `WebFetch(domain:${site})`) })
  return items
}

// The text of a package.json script with whatever runs before and after it, or null when it can't be read.
export async function scriptText($, name) {
  try {
    const scripts = JSON.parse(await $.fs.read('package.json')).scripts ?? {}
    return JSON.stringify([`pre${name}`, name, `post${name}`].map((key) => scripts[key] ?? null))
  } catch {
    return null
  }
}
