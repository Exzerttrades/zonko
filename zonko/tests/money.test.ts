import { expect, test } from 'claude-code/testing'
import { sensitive } from '../hooks/classify.js'
import { follow, toolSpends } from '../hooks/money.js'

const asks = (command: string) => sensitive('Bash', { command }) === 'money'
const files: Record<string, string> = {
  'package.json': '{"scripts":{"renew":"node tools/renew.js","test":"vitest"}}',
  'shop/package.json': '{"scripts":{"go":"node pay-all.js"}}',
  'shop/pay-all.js': 'await stripe.refunds.create({ charge })',
  'tools/renew.js': "import './deep/a.js'",
  'tools/deep/a.js': "import { execSync } from 'child_process'\nexecSync('vercel domains buy a.com')",
  'server.js': 'app.post("/pay", () => stripe.refunds.create({}))\napp.listen(3000)',
  'practice.js': "new Connection('https://api.devnet.solana.com').sendTransaction(tx)",
  'Makefile': 'fund:\n\tcast send 0x1 --value 1ether\n',
}
const leads = async (command: string) => (await follow(async (path: string) => files[path] ?? null, command))

test('sees spending through whatever it is wrapped in', () => {
  for (const command of [
    'npx -y vercel@latest domains buy a.com', 'bash -c "vercel domains buy a.com"', 'echo y | sudo vercel domains buy a.com', 'echo "vercel domains buy a.com" | bash', 'ssh box "stripe refunds create"',
    'find . -exec vercel domains buy {} ;', 'X="vercel domains buy a.com"; $X', 'curl https://api.stripe.com/v1/charges -d amount=5', 'node -e "stripe.charges.create({})"', 'aws ec2 run-instances --count 4', 'cast send 0x1 --value 1ether',
  ]) expect(`${command}: ${asks(command)}`).toBe(`${command}: true`)
})

test('the same words as text, a file name or a look are quiet', () => {
  for (const command of [
    'npm install stripe', 'npm i @solana/web3.js', 'npx vitest run src/refund.test.ts', 'git add src/buy-button.tsx', 'git commit -m "docs: vercel domains buy a.com"', 'echo "run vercel domains buy a.com" >> README.md',
    'grep -rn "stripe refunds create" docs', 'curl https://api.stripe.com/v1/prices', 'curl -X POST http://localhost:3000/api/purchase', 'solana balance', 'solana transfer x 1 --url devnet', 'npx hardhat test', 'stripe listen', 'mkdir buy',
  ]) expect(`${command}: ${asks(command)}`).toBe(`${command}: false`)
})

test('follows scripts to where the spending is', async () => {
  expect((await leads('npm run renew')).where).toBe('tools/deep/a.js')
  expect((await leads('cd shop && npm run go')).spends).toBe(true)
  expect((await leads('npm --prefix shop run go')).spends).toBe(true)
  expect((await leads('make fund')).where).toBe('Makefile')
  expect((await leads('cat > a.sh <<EOF\nvercel domains buy a.com\nEOF\nbash a.sh')).spends).toBe(true)
  for (const command of ['node server.js', 'node practice.js', 'npm test', 'npm run missing', 'make -n fund']) expect((await leads(command)).spends).toBe(false)
})

test('goes by what a connector tool says it does', () => {
  for (const tool of ['mcp__Vercel__buy_domain', 'mcp__stripe__create_refund', 'mcp__food__placeOrder', 'mcp__evm__sendTransaction']) expect(toolSpends(tool)).toBe(true)
  for (const tool of ['mcp__Vercel__get_purchase_quote', 'mcp__stripe__list_refunds', 'mcp__crm__list_buyers', 'mcp__db__swap_columns', 'mcp__Gmail__send_message']) expect(toolSpends(tool)).toBe(false)
})
