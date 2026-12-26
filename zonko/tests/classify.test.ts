import { expect, test } from 'claude-code/testing'
import { clash, narrowRule, runsFile, runsScript, sensitive } from '../hooks/classify.js'

const cwd = 'C:\\Users\\me\\site'
const rule = (tool: string, input: unknown, dir = cwd) => narrowRule(tool, input, dir)?.rule ?? null

test('learns one exact thing, nothing broader', async () => {
  expect(rule('Bash', { command: 'npm test' })).toBe('Bash(npm test)')
  expect(rule('PowerShell', { command: 'npm run build' })).toBe('PowerShell(npm run build)')
  expect(rule('Edit', { file_path: 'C:\\Users\\me\\site\\src\\app.js' })).toBe('Edit(/src/app.js)')
  expect(rule('WebFetch', { url: 'https://vercel.com/docs' })).toBe('WebFetch(domain:vercel.com)')
  expect(rule('Edit', { file_path: 'c:\\users\\Me\\site\\src\\app.js' })).toBe('Edit(/src/app.js)')
})

test('learns a script typed the Windows way, in PowerShell only', async () => {
  expect(rule('PowerShell', { command: 'node scripts\\build.js' })).toBe('PowerShell(node scripts\\build.js)')
  expect(rule('PowerShell', { command: '.\\scripts\\check.ps1' })).toBe('PowerShell(.\\scripts\\check.ps1)')
  for (const command of ['node ..\\other\\build.js', 'node C:\\other\\build.js', 'node \\\\server\\share\\a.js', 'node scripts\\cleanup.js']) expect(rule('PowerShell', { command })).toBe(null)
  expect(rule('Bash', { command: 'node scripts\\build.js' })).toBe(null)
})

test('leaves out what Claude wraps around a command', async () => {
  for (const command of ['npm test 2>&1', 'npm test 2>&1 | tail -20', 'npm test | head -n 5', 'cd "C:/Users/me/site" && npm test'])
    expect(rule('Bash', { command })).toBe('Bash(npm test)')
  expect(rule('Bash', { command: 'cd /elsewhere && npm test' })).toBe(null)
  expect(rule('Bash', { command: 'npm test 2>&1 | node x.js' })).toBe(null)
})

test('never learns files that run as commands, or a command plus the file it runs', async () => {
  for (const name of ['package.json', 'build.ps1', 'run.bat', 'scripts\\go.sh', 'ci.yml', 'Makefile'])
    expect(rule('Edit', { file_path: `${cwd}\\${name}` })).toBe(null)
  expect(clash('Bash(node src/build.js)', ['Edit(/src/build.js)'])).toBe(true)
  expect(clash('Edit(/src/build.js)', ['Bash(npm test)', 'Bash(node build.js)'])).toBe(true)
  expect(clash('Edit(/src/page.js)', ['Bash(node build.js)'])).toBe(false)
})

test('finds the script behind a package command', async () => {
  expect(runsScript('npm run ship -- --now')).toEqual(['ship'])
  expect(runsScript('yarn test && npm run lint')).toEqual(['test', 'lint'])
  expect(runsScript('node build.js')).toEqual([])
  expect(runsFile('node build.js && bash scripts/check.sh')).toEqual(['build.js', 'scripts/check.sh'])
  expect(runsFile('powershell -ExecutionPolicy Bypass -File scripts/p.ps1')).toEqual(['scripts/p.ps1'])
  expect(runsFile('./scripts/p.ps1')).toEqual(['scripts/p.ps1'])
})

test('never learns these', async () => {
  for (const command of [
    'rm -rf build', 'del notes.txt', 'Remove-Item x', 'git push', 'git -C . push origin main', 'git reset --hard', 'vercel --prod', 'npm publish',
    'npm run deploy', 'stripe charges create', 'solana transfer x', 'cat .env', 'type .env', 'cat ~/.ssh/id_rsa', 'npm test && rm x', 'npm test; ls',
    'echo hi > a.txt', 'echo $HOME', 'ls *', 'curl https://a.com', 'npx thing', 'python -c 1', 'node -e 1', 'sudo ls', 'gh pr create', 'npm login', 'npm test\nrm x',
  ]) expect(rule('Bash', { command })).toBe(null)
  for (const file_path of ['C:\\Users\\me\\site\\.env', 'C:\\Users\\me\\other\\a.js', 'C:\\Users\\me\\site\\.claude\\settings.json', 'C:\\Users\\me\\site\\..\\x.js', 'C:\\Users\\me\\site\\CLAUDE.md', 'C:\\Users\\me\\site\\[a].js'])
    expect(rule('Edit', { file_path })).toBe(null)
  for (const url of ['http://localhost:3000', 'https://1.2.3.4/', 'https://paypal.com/', 'file:///etc/passwd', 'nope']) expect(rule('WebFetch', { url })).toBe(null)
  expect(rule('mcp__claude_ai_Gmail__send', {})).toBe(null)
  expect(rule('mcp__claude-in-chrome__computer', { action: 'left_click' })).toBe(null)
})

test('sorts sensitive requests into groups', async () => {
  expect(sensitive('Bash', { command: 'git push' })).toBe('publish')
  expect(sensitive('Bash', { command: 'git add . && rm a' })).toBe('delete')
  expect(sensitive('Read', { file_path: '/a/.env.local' })).toBe('secrets')
  expect(sensitive('mcp__claude_ai_Stripe__create_refund', {})).toBe('money')
  const groups: Record<string, string[]> = {
    money: ['vercel domains buy a.com', 'stripe refunds create', 'solana transfer x 1', 'spl-token mint x', 'node buy.js'],
    secrets: ['cat .env', 'type .env.local', 'cp .npmrc x', 'cat ~/.ssh/config', 'printenv', 'env', 'Get-ChildItem Env:', 'gh auth token', 'cat server.pem', 'Get-Credential'],
    publish: ['vercel domains add a.com', 'git push', 'git -C a push', 'vercel --prod', 'netlify deploy', 'npm publish', 'npm run deploy', 'docker push a', 'gh pr create', 'aws s3 sync . s3://a', 'twine upload dist'],
    delete: ['rm a', 'rm -rf a', 'del a', 'rmdir a', 'Remove-Item a', 'ls; rm a', 'find . -name a -delete', 'rimraf dist', 'git reset --hard', 'git clean -fd', 'git checkout -- a', 'git checkout -f main', 'git switch --discard-changes a', 'git branch -D a', 'git stash drop', 'git restore a', 'Clear-Content a', 'psql -c "drop table users"', 'docker system prune', '/bin/rm a', 'cmd /c "del a"'],
  }
  for (const [id, commands] of Object.entries(groups)) for (const command of commands) for (const tool of ['Bash', 'PowerShell']) {
    expect(`${command}: ${sensitive(tool, { command })}`).toBe(`${command}: ${id}`)
    expect(rule(tool, { command })).toBe(null)
  }
  for (const command of ['npm test', 'git status', 'git checkout main', 'node environment.js', 'npm install', 'git commit -m "add form"'])
    expect(sensitive('Bash', { command })).toBe(null)
  expect(sensitive('Bash', { command: 'git commit -m "add form"' })).toBe(null)
  expect(sensitive('Read', { file_path: '/a/environment.js' })).toBe(null)
  // Ordinary settings are read all day. Only a listing of them all, or one named like a secret, counts.
  for (const command of ['(Get-Process -Id $env:CLAUDE_PID).Path', 'Copy-Item a $env:TEMP', 'cd $env:USERPROFILE']) expect(sensitive('PowerShell', { command })).toBe(null)
  for (const command of ['gci env:', 'Get-ChildItem Env:\\', 'gci env:*', 'gci env: | sort', 'echo $env:OPENAI_API_KEY', '$env:GITHUB_TOKEN', '${env:DB_PASSWORD}', '(gi env:$name).Value']) expect(sensitive('PowerShell', { command })).toBe('secrets')
})

test('learns nothing outside everyday project commands', async () => {
  const commands = String.raw`r''m a
"rm" a
\rm a
node scripts/cleanup.js
npm run clean
npm run nuke
git rm a
git push
git  push
git subtree push --prefix d origin x
git remote set-url origin http://a
git lfs push origin
hub release create
glab mr create
bun publish
yarn npm publish
npm unpublish a
npm dist-tag add a latest
pip upload
firebase hosting:channel:open
fly launch
amplify publish
sam sync
terraform apply
terraform destroy
kubectl delete pod a
kubectl apply -f a
helm upgrade a
ansible-playbook a
pulumi up
az webapp up
gcloud run services update a
cdk destroy
serverless remove
rsync -a a b
scp a b
ftp a
sftp a
ssh a
mv a /dev/null
mv a b
move a b
Move-Item a b
cp a b
copy a b
Copy-Item a b
ren a b
Rename-Item a b
dd if=a of=b
tee a
cat .env.production
cat config/secrets.json
cat secret.txt
cat passwords.txt
cat private.key
cat wallet.json
cat id.json
cat .git-credentials
cat .docker/config.json
cat .kube/config
git config --list
git config credential.helper store
aws configure
gcloud auth print-access-token
op read a
pass show a
bw get password a
security find-generic-password
set
export
declare -x
Get-Variable
gci env:
dir env:
vercel env pull
heroku config
solana-keygen new
cast send a
forge create a
anchor deploy
hardhat run a
npx hardhat run a
ethers a
sqlite3 a.db "delete from users"
mysql -e "drop table a"
psql a
prisma migrate reset
prisma db push
rails db:drop
docker rm a
docker volume rm a
docker compose down -v
docker rmi a
npm uninstall a
pip uninstall a
git checkout a.js
git checkout HEAD a.js
git rebase main
git merge a
git commit --amend
git tag -d a
git worktree remove a
git update-ref -d a
git gc
git reflog expire --all
git filter-branch
python manage.py flush
make clean
gradle clean
cargo clean
powershell ./a.ps1
pwsh a.ps1
cmd /c a.bat
bash /other/a.sh
start https://a.com
open https://a.com
xdg-open a
explorer a
mail a
sendmail a
msg a
Send-MailMessage a
format c:
diskpart
shutdown /s
Stop-Process a
Set-ExecutionPolicy Bypass
netsh a
setx A b
sc delete a
reg delete a
robocopy a b /MIR
cipher /w:c
Set-Content a b
Out-File a
New-Item a -Force
git apply a
git am a
git pull
npm install evil
npm i a
pip install a
yarn add a
npm exec a
pnpm exec a
uvx a
pipx run a
deno run a
bun x a
corepack a`.split('\n')
  for (const tool of ['Bash', 'PowerShell']) for (const command of commands) expect(`${command}: ${rule(tool, { command })}`).toBe(`${command}: null`)
})

test('still learns the everyday ones', async () => {
  for (const command of ['npm run build', 'npm install', 'node build.js', 'python -m pytest', 'tsc --noEmit', 'cargo test', 'git add src/app.js', 'git commit -m "fix form"', 'mkdir src/lib'])
    expect(rule('Bash', { command })).toBe(`Bash(${command})`)
})

test('PowerShell has more ways to delete', () => {
  for (const command of ['(Get-Item a).Delete()', 'Get-ChildItem | % { $_.Delete() }', '[IO.File]::Delete("a")', 'Clear-Item a', 'cli a']) expect(sensitive('PowerShell', { command })).toBe('delete')
  for (const command of ['npm run cli', 'node cli.js build', 'npm install cli']) expect(sensitive('PowerShell', { command })).toBe(null)
})
