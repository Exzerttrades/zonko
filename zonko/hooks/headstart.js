// The head start: routine things a person can allow in one go for the project they're in.
import { narrowRule, sensitive } from './classify.js'
import { behind } from './scripts.js'

export const START = [
  { id: 'checks', title: "This project's own tests, builds, checks and saved scripts" },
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
  if (await has('tsconfig.json')) commands.push('npx tsc --noEmit')
  for (const file of await savedScripts($)) commands.push(...(file.endsWith('.ps1') ? [`./${file}`, `powershell -ExecutionPolicy Bypass -File ${file}`] : [`bash ${file}`, `./${file}`]))
  if (await has('Cargo.toml')) commands.push('cargo check', 'cargo build', 'cargo test', 'cargo clippy')
  if (await has('go.mod')) commands.push('go build ./...', 'go test ./...', 'go vet ./...')
  return commands
}

// Shell scripts in the project's scripts folder. Each one is read before it's offered.
async function savedScripts($) {
  try {
    return (await $.fs.list('scripts')).map((f) => `scripts/${f.name ?? f}`).filter((f) => /^scripts\/[\w.-]+\.(sh|ps1)$/.test(f)).slice(0, 10)
  } catch {
    return []
  }
}

// What the head start would allow in this project: [{ label, rules, texts }], one for each command
export async function headStart($, cwd, picked) {
  const items = []
  if (picked.checks) {
    let commands = []
    try { commands = await commandsHere($) } catch { /* an unreadable package.json gets no head start */ }
    for (const command of commands) {
      const { group, entries } = await behind($, 'Bash', { command }, cwd)
      const rules = ['Bash', 'PowerShell'].map((tool) => narrowRule(tool, { command }, cwd)?.rule).filter(Boolean)
      if (!group && rules.length) items.push({ label: `running "${command}"`, rules, texts: entries })
    }
  }
  if (picked.docs) items.push({ label: `reading ${DOCS.length} docs sites, such as ${DOCS[0]}`, rules: DOCS.map((site) => `WebFetch(domain:${site})`) })
  return items
}
