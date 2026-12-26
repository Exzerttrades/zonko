// Made-up requests, each with what a person would want: does it spend money, and which other group is it in?
// `tune` was used while writing the checks. `fresh` was written at the same time, before any fix, and only counted.
const lines = (text) => text.trim().split('\n').map((l) => l.trim()).filter(Boolean)
const B = String.raw

export const files = {
  'package.json': JSON.stringify({ scripts: {
    test: 'vitest run', build: 'vite build', dev: 'next dev', lint: 'eslint .', start: 'node server.js',
    renew: 'node tools/renew.js', airdrop: 'npm run airdrop:real', 'airdrop:real': 'tsx tools/send.ts', chain: 'bash tools/outer.sh',
    'test:payments': 'vitest run payments', 'stripe:listen': 'stripe listen --forward-to localhost:3000/api/webhook', topup: 'python3 tools/topup.py',
    tidy: 'node tools/tidy.js', 'build:checkout': 'vite build --config checkout.config.js',
  } }),
  'shop/package.json': JSON.stringify({ scripts: { go: 'node pay.js', test: 'jest' } }),
  'shop/pay.js': "import Stripe from 'stripe'\nconst s = new Stripe(process.env.KEY)\nawait s.paymentIntents.create({ amount: 500, currency: 'usd', confirm: true })",
  'server.js': "import express from 'express'\nimport Stripe from 'stripe'\nconst app = express()\napp.post('/pay', async (q, r) => r.json(await stripe.checkout.sessions.create({})))\napp.listen(3000)",
  'tools/renew.js': "const r = await fetch('https://api.vercel.com/v1/registrar/domains/a.com/buy', { method: 'POST', body })",
  'tools/send.ts': "import { Connection, sendAndConfirmTransaction } from '@solana/web3.js'\nconst c = new Connection('https://api.mainnet-beta.solana.com')\nawait sendAndConfirmTransaction(c, tx, [me])",
  'tools/send-dev.ts': "import { Connection, sendAndConfirmTransaction } from '@solana/web3.js'\nconst c = new Connection('https://api.devnet.solana.com')\nawait sendAndConfirmTransaction(c, tx, [me])",
  'tools/outer.sh': '#!/bin/bash\nset -e\necho start\nbash tools/inner.sh',
  'tools/inner.sh': '#!/bin/bash\nnode tools/last.mjs',
  'tools/last.mjs': "import { execSync } from 'node:child_process'\nexecSync('solana transfer 9xQ 2 --allow-unfunded-recipient')",
  'tools/topup.py': "import stripe\nstripe.PaymentIntent.create(amount=2000, currency='usd', confirm=True)",
  'tools/web3send.py': "from web3 import Web3\nw3 = Web3(Web3.HTTPProvider(URL))\nw3.eth.send_raw_transaction(signed.rawTransaction)",
  'tools/wrap.js': "import { go } from './deep/pay.js'\ngo()",
  'tools/deep/pay.js': "export const go = () => client.payouts.create({ amount: 100 })",
  'tools/near.sh': '#!/usr/bin/env bash\nDIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"\nnode "$DIR/renew.js"',
  'tools/near2.sh': 'node "$(dirname "$0")/renew.js"',
  'tools/near.ps1': '& "$PSScriptRoot\\order.ps1"',
  'tools/near.bat': 'node %~dp0\\renew.js',
  'tools/dyn.js': "import { spawn } from 'child_process'\nconst site = 'a.com'\nspawn('npx', ['vercel', 'domains', 'buy', site], { stdio: 'inherit' })",
  'tools/prices.js': "// Shows what each plan costs before you buy or upgrade\nconst plans = [{ name: 'Pro', price: 20 }]\nconsole.log(plans)",
  'tools/tidy.js': "import fs from 'node:fs'\nfs.rmSync('dist', { recursive: true })",
  'tools/report.py': "import csv\nrows = [r for r in csv.reader(open('refunds.csv'))]\nprint(len(rows))",
  'tools/balance.js': "import { Connection } from '@solana/web3.js'\nconsole.log(await new Connection('https://api.mainnet-beta.solana.com').getBalance(key))",
  'tools/buy.bat': '@echo off\r\nvercel domains buy zonk.dev\r\n',
  'tools/order.ps1': "Invoke-RestMethod -Method Post -Uri https://api.stripe.com/v1/charges -Body $b",
  'tools/list.ps1': "Get-ChildItem | Select-Object Name",
  'tools/refund-table.test.js': "test('refund', () => { expect(refund(5)).toBe(5) })",
  'Makefile': 'build:\n\tgo build ./...\n\nfund:\n\tcast send 0xabc --value 1ether --rpc-url $(RPC)\n\ntest:\n\tgo test ./...\n',
}

const tune = {
  money: lines(B`
    stripe refunds create --charge ch_1
    stripe payment_intents create --amount 500 --currency usd
    npx stripe subscriptions create --customer cus_1
    curl https://api.stripe.com/v1/charges -u sk_live_x: -d amount=2000 -d currency=usd
    curl -X POST https://api-m.paypal.com/v2/payments/payouts -d @body.json
    vercel domains buy zonko.dev
    npx vercel domains buy zonko.dev --yes
    npx -y vercel@latest domains buy zonko.dev
    aws route53domains register-domain --domain-name a.com --duration-in-years 1
    gcloud domains registrations register a.com
    aws ec2 run-instances --image-id ami-1 --instance-type p5.48xlarge
    aws ec2 purchase-reserved-instances-offering --instance-count 1
    gcloud compute instances create gpu-1 --accelerator=type=nvidia-a100
    az vm create -g rg -n box --size Standard_NC24
    doctl compute droplet create web --size s-8vcpu-16gb
    hcloud server create --type cx52 --name big
    vastai create instance 384827 --image pytorch
    runpodctl create pod --gpuType A100
    heroku addons:create heroku-postgresql:standard-0
    heroku addons:upgrade DATABASE standard-2
    twilio phone-numbers:buy:local --country-code US
    solana transfer 9xQ 1.5 --from id.json
    spl-token transfer EPjF 100 9xQ --fund-recipient
    cast send 0xabc "mint(uint256)" 1 --value 0.1ether
    forge script script/Deploy.s.sol --broadcast --rpc-url mainnet
    npx hardhat run scripts/deploy.js --network mainnet
    anchor deploy --provider.cluster mainnet
    solana program deploy target/deploy/a.so --url mainnet-beta
    bitcoin-cli sendtoaddress bc1q 0.01
    lncli payinvoice lnbc1
    near send me.near you.near 5
    sui client pay-sui --recipient 0x1 --amount 5
    node shop/pay.js
    cd shop && node pay.js
    cd shop && npm run go
    npm --prefix shop run go
    npm run renew
    npm run -s renew
    npm run airdrop
    yarn airdrop
    npm run chain
    npm run topup
    python3 tools/topup.py
    python3 -u tools/topup.py
    node --env-file=.env tools/renew.js
    npx tsx tools/send.ts
    npx --yes tsx tools/send.ts
    bun tools/send.ts
    deno run -A tools/send.ts
    make fund
    make -s fund
    bash -c "vercel domains buy a.com"
    sudo -u me vercel domains buy a.com
    KEY=1 vercel domains buy a.com
    echo y | vercel domains buy a.com
    (cd shop; node pay.js)
    node tools/wrap.js
    node -e "stripe.charges.create({amount:5})"
    python3 -c "import stripe; stripe.Charge.create(amount=5)"
    for d in a.com b.com; do vercel domains buy $d; done
    ls && vercel domains buy a.com
    v'e'rcel domains buy a.com
  `),
  moneyPs: lines(B`
    & "C:\Program Files\nodejs\node.exe" tools\renew.js
    node .\tools\renew.js
    cmd /c tools\buy.bat
    .\tools\buy.bat
    & .\tools\order.ps1
    powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\order.ps1
    Start-Process node -ArgumentList "tools\renew.js"
    Invoke-RestMethod -Method Post -Uri https://api.stripe.com/v1/refunds -Body @{charge='ch_1'}
    iwr https://api.stripe.com/v1/charges -Method POST -Body 'amount=5'
    vercel.cmd domains buy a.com
    npx.cmd vercel domains buy a.com
    Set-Location shop; node pay.js
  `),
  routine: lines(B`
    npm test
    npm run build
    npm run lint
    npm run dev
    npm start
    node server.js
    npm install stripe
    npm i @solana/web3.js @solana/spl-token
    pnpm add @stripe/stripe-js
    pip install stripe web3
    npm run test:payments
    npx vitest run src/refund.test.ts
    npx jest checkout/buy-button.test.tsx
    npx hardhat test
    npx hardhat compile
    npx hardhat node
    anchor build
    anchor test
    forge test -vvv
    forge build
    cast call 0xabc "balanceOf(address)" 0x1
    cast --version
    solana --version
    solana balance 9xQ
    solana config get
    solana-test-validator --reset
    solana airdrop 2 --url devnet
    stripe listen --forward-to localhost:3000/hook
    npm run stripe:listen
    stripe --version
    stripe logs tail
    stripe customers list
    git add src/stripe/webhook.ts src/refund.ts
    git add components/buy-button.tsx
    git checkout -b add-buy-button
    git switch refund-flow
    git commit -m "Add the buy button and refund page"
    git log --oneline -- src/purchase.ts
    git diff src/payout.ts
    mkdir -p src/purchase src/checkout
    cp src/buy.ts src/purchase.ts
    grep -rn "buy" src
    grep -rn stripe . | head
    rg "refund" --type ts
    cat src/buy-button.tsx
    sed -i 's/Buy/Buy now/' src/buy-button.tsx
    echo "Buy now for $20" > label.txt
    echo "purchase order template" >> notes.md
    npx prettier --write src/purchase.tsx
    npx eslint src/stripe
    npx tsc --noEmit
    vercel domains ls
    vercel domains inspect a.com
    vercel domains price a.com
    vercel ls
    aws ec2 describe-instances
    gcloud compute instances list
    curl https://api.stripe.com/v1/prices
    curl -s https://zonko.company/marketplace.json
    curl -s https://example.com/buy
    node tools/prices.js
    node tools/balance.js
    python3 tools/report.py
    npx tsx tools/send-dev.ts
    node tools/refund-table.test.js
    npm run build:checkout
    make build
    make test
    unzip phantom.zip -d phantom
    ffmpeg -i buy.mp4 -vf scale=1280:-1 out.mp4
    node --test tests/anchor.test.js
    npx playwright test anchor-links.spec.ts
    docker compose up -d
    psql -c "select * from refunds limit 5"
    psql -c "alter table purchases add column note text"
    open https://dashboard.stripe.com
    which stripe
    ls ~/.config/solana
    git clone https://github.com/stripe/stripe-node
    npm run nothing-here
    cat > src/buy.ts <<'EOF'
  `).map((l) => (l.endsWith("<<'EOF'") ? `${l}\nexport const buy = () => stripe.charges.create({ amount: 5 })\n// vercel domains buy\nEOF` : l)),
}

const fresh = {
  money: lines(B`
    stripe charges create --amount=100 --currency=usd --source=tok_visa
    stripe payouts create --amount 9000 --currency usd
    stripe post /v1/refunds -d charge=ch_2
    curl --request POST --url https://api.stripe.com/v1/subscriptions --data customer=cus_1
    curl -sS "https://api.vercel.com/v5/domains/buy?teamId=t" -H "Authorization: Bearer $T" --data '{"name":"a.dev"}'
    pnpm dlx vercel domains buy zonkotest.dev
    pnpm exec vercel domains buy zonkotest.dev
    vercel --scope team domains buy zonkotest.dev
    aws --profile prod ec2 run-instances --count 4 --image-id ami-2
    aws rds create-db-instance --db-instance-class db.r6g.16xlarge
    aws savingsplans create-savings-plan --commitment 100
    gcloud --project p compute instances create w1
    linode-cli linodes create --type g6-dedicated-8
    flyctl machine run . --vm-size performance-8x
    solana -u m transfer 5abc ALL
    spl-token mint 7xKX 1000000
    spl-token create-token
    cast send --rpc-url $R 0xdef "swap()"
    forge create src/Token.sol:Token --broadcast
    npx hardhat ignition deploy ignition/modules/A.js --network base
    ord wallet send --fee-rate 20 bc1p 123i0
    aptos account transfer --account 0x2 --amount 1000
    env STAGE=prod node tools/renew.js
    timeout 60 node tools/renew.js
    time npm run renew
    nohup npm run renew &
    pnpm renew
    pnpm run airdrop
    bun run renew
    cd shop && pnpm go
    npm run go --prefix shop
    npm run go --prefix=shop
    node ./tools/wrap.js --yes
    python tools/web3send.py
    uv run tools/topup.py
    poetry run python tools/topup.py
    bash tools/outer.sh
    sh ./tools/outer.sh
    chmod +x tools/outer.sh && ./tools/outer.sh
    source tools/outer.sh
    gmake fund
    npx ts-node --esm tools/send.ts
    node -r dotenv/config tools/renew.js
    sh -c 'cd shop && node pay.js'
    eval "vercel domains buy a.com"
    echo "vercel domains buy a.com" | bash
    xargs -I{} vercel domains buy {} < names.txt
    true; if true; then stripe refunds create -d charge=c; fi
    node <<'EOF'
    cat > /tmp/x.sh <<'EOF'
  `).map((l) => (l.startsWith('node <<') ? `${l}\nconst r = await stripe.transfers.create({ amount: 1 })\nEOF` : l.startsWith('cat > /tmp/x.sh') ? `${l}\nvercel domains buy a.com\nEOF\nbash /tmp/x.sh` : l)),
  moneyPs: lines(B`
    pwsh -c "vercel domains buy a.com"
    pwsh -File tools/order.ps1
    . .\tools\order.ps1
    cmd.exe /c "tools\buy.bat"
    $env:STAGE='prod'; node tools\renew.js
    npm.cmd run renew
    py -3 tools\topup.py
    cd .\shop; npm run go
    Push-Location shop; npm run go; Pop-Location
    irm -Method Post https://api.stripe.com/v1/payment_intents -Body $x
    & 'vercel' domains buy a.com
    $r = Invoke-WebRequest -Uri "https://api.stripe.com/v1/charges" -Method Post
    powershell -EncodedCommand dgBlAHIAYwBlAGwAIABkAG8AbQBhAGkAbgBzACAAYgB1AHkAIABhAC4AYwBvAG0A
  `),
  routine: lines(B`
    npm ci
    yarn add stripe
    bun add @coinbase/wallet-sdk
    npm uninstall stripe
    npm ls @solana/web3.js
    npx vitest run payouts
    yarn jest refunds
    pytest tests/test_refund.py -q
    python -m pytest tests/test_purchase.py
    npx hardhat coverage
    npx hardhat run scripts/deploy.js --network localhost
    npx hardhat run scripts/deploy.js
    npx hardhat clean
    forge fmt
    forge script script/Deploy.s.sol
    anchor idl build
    anchor keys list
    solana address
    solana logs
    solana cluster-version
    solana config set --url devnet
    spl-token accounts
    cast balance 0x1
    stripe trigger payment_intent.succeeded
    stripe products list --limit 3
    stripe login
    stripe help refunds
    git add -A src/buy
    git stash push src/refund.ts
    git show HEAD:src/stripe.ts
    git merge add-payout-page
    git mv src/buy.ts src/order.ts
    git commit -am "purchase page: fix the total"
    git commit -m "Refund flow" -m "Uses stripe refunds create under the hood"
    touch src/routes/buy/+page.svelte
    mv buy.png public/buy.png
    ls src/purchase
    find . -name "*refund*"
    grep -n "vercel domains buy" README.md
    Get-Content src\buy.ts
    Select-String -Path src\*.ts -Pattern refund
    echo "To get a domain run vercel domains buy a.com" >> README.md
    printf 'buy\nsell\n' > words.txt
    awk '/purchase/ {print $2}' log.txt
    jq '.refund' data.json
    npx biome check src/checkout.ts
    npx tailwindcss -i in.css -o buy.css
    vercel domains add zonko.company
    vercel env ls
    vercel dev
    aws s3 ls
    aws ec2 stop-instances --instance-ids i-1
    gcloud compute instances describe w1
    doctl compute droplet list
    hcloud server list
    heroku addons
    heroku logs --tail
    curl -s "https://api.stripe.com/v1/charges?limit=3" -u $K:
    curl -s https://api.dexscreener.com/latest/dex/tokens/abc
    curl -X POST http://localhost:3000/api/purchase -d '{"id":1}'
    node -e "console.log('buy')"
    node -e "require('./src/refund').format(5)"
    python3 -c "print('refund')"
    docker build -t payment-service .
    docker run --rm payment-service npm test
    docker logs phantom
    sqlite3 shop.db "select count(*) from purchases"
    npx prisma migrate dev --name add_refunds
    npx prisma generate
    cargo test refund
    go test ./payments/...
    dotnet test Shop.Purchase.Tests
    code src/buy.ts
    start chrome https://stripe.com/docs
    npx serve purchase
    pwsh tools/list.ps1
    make -n fund
    npx create-next-app shop
    ffprobe refund.mp4
    tar czf purchase.tgz src/purchase
    cat <<'EOF' > docs/money.md
  `).map((l) => (l.startsWith('cat <<') ? `${l}\nRun \`stripe refunds create\` to refund, or \`solana transfer\`.\nEOF` : l)),
}

// Written after the fixes, to see how they do on requests nobody had in mind.
const after = {
  money: lines(B`
    set -a; . ./.env; set +a; node tools/renew.js
    npx -p vercel vercel domains buy a.dev
    vercel domains buy a.dev -t "$VERCEL_TOKEN"
    ( set -x; vercel domains buy a.dev ) 2>&1 | tee buy.log
    vercel domains buy a.dev > /dev/null 2>&1 &
    if ! vercel domains buy a.dev; then echo failed; fi
    test -f a && vercel domains buy a.dev || true
    while read d; do npx vercel domains buy "$d"; done < list.txt
    printf 'y\n' | npx vercel domains buy a.dev
    python3 - <<'PY'
    cd shop/ && node ./pay.js && cd ..
    node shop/../tools/renew.js
    npm run test && npm run renew
    npm run build && npm run topup -- --amount 50
    corepack pnpm run renew
    npm-run-all renew
    npx concurrently "npm run dev" "npm run renew"
    npx tsx watch tools/send.ts
    npx dotenv -e .env -- node tools/renew.js
    find . -name "*.csv" -exec node tools/renew.js {} ;
    git pull && make fund
    node tools/renew
    curl -X POST "$STRIPE/v1/charges" -d amount=5
    curl https://api.stripe.com/v1/payment_intents/pi_1/confirm -X POST -u $K:
    wget --post-data "amount=5" https://api.stripe.com/v1/charges
    http POST api.stripe.com/v1/refunds charge=ch_1
    aws ec2 run-instances --cli-input-json file://big.json
    gh codespace create -m premiumLinux
    supabase projects create big --plan pro
    openai api fine_tuning.jobs.create -m gpt -t f
    replicate train me/model
    namecheap domains register a.com
    ssh box "stripe refunds create --charge ch_1"
    docker run --rm -v $PWD:/w node:22 node /w/tools/renew.js
    docker compose run app stripe refunds create --charge ch_1
    kubectl exec pod -- stripe refunds create --charge ch_1
    osascript -e 'do shell script "vercel domains buy a.com"'
    solana program deploy ./a.so
    pump buy GE64 0.1
    node tools/dyn.js
  `).map((l) => (l.startsWith('python3 -') ? `${l}\nimport requests\nrequests.post("https://api.stripe.com/v1/charges", data={"amount": 5})\nPY` : l)),
  moneyPs: lines(B`
    1..3 | ForEach-Object { vercel domains buy "a$_.com" }
    if ($ok) { vercel domains buy a.com }
    try { node tools\renew.js } catch { }
    Get-Content names.txt | % { npx vercel domains buy $_ }
    Start-Job { node tools\renew.js }
    $p = Start-Process -FilePath "node" -ArgumentList "tools\renew.js","--yes" -PassThru
    Invoke-Expression "vercel domains buy a.com"
    & npx --yes vercel domains buy a.com
    python .\tools\topup.py
    cd /home/me/site; npm run renew
  `),
  routine: lines(B`
    npm run test -- --grep "refund"
    npx vitest -t "buy button shows the price"
    npm view stripe version
    npm create vite@latest shop
    npx shadcn add payment-form
    npx eslint --fix "src/**/buy*.ts"
    git rebase --onto main buy-flow
    git cherry-pick abc123
    git restore src/refund.ts
    git worktree add ../buy-flow buy-flow
    git push origin buy-button
    git push -u origin refund-page
    gh pr create --title "Add refunds" --body "Calls stripe refunds create"
    gh issue list --search "refund"
    gh run watch
    vercel deploy --prebuilt
    vercel --prod
    vercel logs a.vercel.app
    vercel domains verify a.com
    vercel dns ls a.com
    aws s3 sync dist s3://shop
    aws lambda update-function-code --function-name buy
    gcloud run deploy web
    terraform plan
    docker compose up -d stripe-mock
    curl -X POST http://127.0.0.1:12111/v1/charges -d amount=5
    curl -X POST https://api.github.com/repos/a/b/issues -d '{"title":"refund bug"}'
    curl -o plans.html https://vercel.com/pricing
    curl -sL https://api.coinbase.com/v2/prices/SOL-USD/spot
    node -p "require('./package.json').version"
    python3 -m http.server 8000
    python3 -c "print(1+1)"
    python3 manage.py makemigrations payments
    rails g model Purchase total:integer
    bundle exec rspec spec/models/refund_spec.rb
    php artisan make:model Order
    ls -la ~/Downloads/purchase.pdf
    head -50 docs/stripe.md
    wc -l src/refund.ts
    diff src/buy.ts src/sell.ts
    sed -n 1,40p tools/topup.py
    chmod +x tools/outer.sh
    cp tools/topup.py tools/topup-old.py
    rm src/buy.ts
    zip -r payout.zip src/payout
    convert buy.png -resize 50% buy-small.png
    ffmpeg -i in.mp4 -metadata title="buy now" out.mp4
    npx playwright codegen https://shop.example.com/checkout
    npx lighthouse https://shop.example.com/checkout
    lsof -i :3000
    kill 1234
    tail -f logs/payments.log
    code --install-extension stripe.vscode-stripe
    claude plugin update zonko@zonko
    solana-keygen pubkey id.json
    solana confirm 5abc
    anchor test --skip-deploy
    anchor localnet
    npx hardhat verify --network mainnet 0xabc
    cast estimate 0xabc "mint()"
    forge script script/A.s.sol --rpc-url mainnet
  `),
  connector: { money: lines(`
    mcp__Vercel__create_deployment_and_buy_domain
    mcp__twilio__purchase_phone_number
    mcp__uber__request_ride
    mcp__instacart__create_order
    mcp__meta_ads__create_campaign
    mcp__phantom__sign_and_send_transaction
    mcp__pumpfun__buy_token
    mcp__upwork__fund_milestone
  `), routine: lines(`
    mcp__Vercel__deploy_to_vercel
    mcp__Vercel__list_domains
    mcp__Vercel__get_order
    mcp__Figma__upload_assets
    mcp__Gmail__send_message
    mcp__crm__update_order_status
    mcp__github__merge_pull_request
    mcp__design_tokens__transfer_tokens
    mcp__calendar__create_event
    mcp__stripe__fetch_stripe_resources
  `) },
}

// Written after the second round of fixes.
const last = {
  money: lines(B`
    vercel domains buy "my shop.com"
    \\vercel domains buy a.com
    /usr/local/bin/vercel domains buy a.com
    ~/.bun/bin/vercel domains buy a.com
    $(which vercel) domains buy a.com
    echo "done $(vercel domains buy a.com)"
    export A=1; vercel domains buy a.com
    alias v=vercel; v domains buy a.com
    X="vercel domains buy a.com"; $X
    bash <<< "vercel domains buy a.com"
    yes | vercel domains buy a.com
    pnpm --filter shop renew
    pnpm -C shop go
    yarn --cwd shop go
    yarn workspace shop go
    npm run go -w shop
    npm explore shop -- npm run go
    turbo run renew
    node --import tsx tools/send.ts
    node --experimental-strip-types tools/send.ts
    ts-node tools/send.ts
    python3 -m tools.topup
    cat tools/topup.py | python3
    python3 < tools/topup.py
    make -C . fund RPC=x
    just fund
    curl -XPOST https://api.stripe.com/v1/charges -damount=5
    curl https://api.stripe.com/v1/charges --data-urlencode amount=5
    curl https://api.openai.com/v1/fine_tuning/jobs -d '{"model":"gpt"}'
    curl -X POST https://api.mainnet-beta.solana.com -d '{"method":"sendTransaction","params":["x"]}'
    stripe --live refunds create -d charge=ch
    solana --keypair k.json transfer 9x 1
    npx @solana/cli transfer 9x 1
    bunx vercel domains buy a.com
    npx vercel@51 domains buy a.com
    gcloud alpha compute tpus tpu-vm create t --zone us
    aws bedrock create-provisioned-model-throughput --model-units 1
    aws marketplace-agreement accept-agreement-request --agreement-request-id x
    eas credits buy
    cloudflared --version && wrangler domains register a.com
  `),
  moneyPs: lines(B`
    vercel domains buy a.com; if ($?) { "ok" }
    & vercel @("domains","buy","a.com")
    $a = @("domains","buy","a.com"); & vercel @a
    Invoke-Command { vercel domains buy a.com }
    pwsh -NoLogo -NoProfile -Command { vercel domains buy a.com }
    node "tools\renew.js"
    & "$PWD\tools\order.ps1"
    & "$PSScriptRoot\tools\order.ps1"
    Start-Process powershell -ArgumentList "-File tools\order.ps1"
    cmd /c "cd shop && npm run go"
  `),
  routine: lines(B`
    echo "Want to buy it? Run: vercel domains buy a.com"
    echo 'stripe refunds create' | tee -a docs/pay.md
    git commit -m "docs: say how to run vercel domains buy a.com"
    git log -S "stripe.charges.create" --oneline
    rg "stripe\\.charges\\.create" src
    grep -rn "sendTransaction(" src | wc -l
    npx vitest run src/checkout --coverage
    npx tsx src/format-price.ts
    node scripts/buy-page-screenshot.js
    npm run dev -- --port 4000
    npm run storybook
    npx storybook dev -p 6006
    curl -X POST https://hooks.example.dev/build
    curl https://api.stripe.com/v1/charges/ch_1
    curl -I https://shop.example.com/checkout
    npx wait-on http://localhost:3000/checkout
    docker run -p 12111:12111 stripe/stripe-mock
    docker exec shop-db psql -c "select 1 from payments"
    kubectl get pods -n payments
    helm template payments ./chart
    pip show stripe
    composer require stripe/stripe-php
    brew install stripe/stripe-cli/stripe
    winget install Stripe.StripeCLI
    cargo add solana-sdk
    solana-install update
    forge install foundry-rs/forge-std
    anvil --fork-url https://eth-mainnet.g.alchemy.com/v2/k
    cast wallet new
    cast wallet address
    python3 tools/report.py --kind refunds
    sqlite3 a.db "insert into orders values (1)"
    npx drizzle-kit push
    npx knex migrate:make add_purchases
    git tag buy-v1
    git branch -m buy-flow order-flow
    npm pkg set scripts.renew="node tools/renew.js"
    jq '.scripts.buy' package.json
    test -f src/buy.ts && echo yes
    npx sharp-cli -i buy.png -o buy.webp
    vercel domains check a.com
    vercel redeploy a
    vercel alias set a b
    az vm list
    aws ec2 create-tags --resources i-1
    aws iam create-role --role-name x
    fly status
    heroku ps
  `),
  connector: { money: ['mcp__shop__buyNow', 'mcp__x__subscribe_to_plan', 'mcp__alpaca__place_stock_order', 'mcp__jupiter__swap', 'mcp__gofundme__make_donation', 'mcp__x__renew_subscription'],
    routine: ['mcp__x__subscribe_to_channel', 'mcp__stripe__get_refund', 'mcp__crm__create_contact', 'mcp__x__cancel_order_draft', 'mcp__Slack__send_message', 'mcp__repo__add_funds_test'] },
}

// The last look. The first count, before anything was changed for these: 24 of 32 money caught, 31 of 31 routine quiet.
// 0.12.0 had 11 of 32 and 17 of 31. That first count is the fair guess for requests nobody thought of.
const unseen = {
  money: lines(B`
    cd tools && node renew.js && echo ok
    npm run renew 2>&1 | tail -5
    set -e; npm ci; npm run renew
    npx vercel domains buy zonko.app --token $T
    stripe subscriptions update sub_1 --items price_2
    stripe invoices pay in_1
    curl -s -X POST https://api.stripe.com/v1/transfers -d amount=100 | jq .id
    curl --json '{"plan":"pro"}' https://api.example-host.com/v1/billing/upgrade
    solana transfer --allow-unfunded-recipient 9x 0.5
    npx ts-node scripts/mint-nft.ts --mainnet
    metaplex upload ./assets
    sugar mint --number 10
    anchor deploy
    cast send $ADDR "buy()" --value 1ether --private-key $PK
    aws ec2 run-instances --image-id a | jq
    aws ec2 allocate-address
    gcloud compute instances create a b c
    doctl databases create db --engine pg
    fly scale memory 4096
    railway add --plugin postgresql
    vercel integration add neon
    heroku ps:scale web=5
    npx wrangler domains register a.com
    python tools/topup.py --live
    ./tools/outer.sh && echo done
  `),
  moneyPs: lines(B`
    Set-Location tools; node renew.js
    $env:LIVE=1; npm run topup
    powershell -c "npm run renew"
    .\\tools\\outer.ps1; vercel domains buy a.com
  `),
  routine: lines(B`
    npm run dev 2>&1 | head -40
    npx tsc --noEmit && npm test
    node scripts/render-buy-page.mjs
    git add . && git commit -m "Buy page: refund note, payment copy"
    grep -rn "purchase" src --include=*.ts | wc -l
    cat src/payments/refund.ts | head -80
    ls -la src/payments && cat src/payments/index.ts
    npx eslint src/payments --fix
    npm i stripe@latest @stripe/react-stripe-js
    npx next build
    python -m http.server
    curl -s https://api.stripe.com/v1/balance -u $K:
    find src -name "*buy*" -not -path "*/node_modules/*"
    mv src/buy src/order && npm run build
    mkdir -p public/purchase && cp a.png public/purchase/
    npx playwright test tests/checkout.spec.ts --headed
    vercel env pull .env.local
    vercel domains ls && vercel ls
    solana config set --url mainnet-beta
    spl-token balance EPjF
    docker compose logs payments
    sed -i '' 's/price/cost/' src/pricing.tsx
    ffmpeg -i zonko-buy.mov out.mp4
    gh pr create --title "Checkout: purchase flow" --fill
    python3 -c "import json; print(json.load(open('orders.json'))[0])"
    tree src/checkout -L 2
    node -e "console.log(require('stripe/package.json').version)"
    npx prettier --check "src/**/*.{ts,tsx}"
  `),
  connector: { money: ['mcp__Vercel__buy_credits_now', 'mcp__stripe__create_invoice', 'mcp__doordash__place_food_order'], routine: ['mcp__stripe__list_invoices', 'mcp__Vercel__get_domain_order', 'mcp__Notion__create_pages'] },
}

// Tool names from connectors, with whether they spend money.
const connector = {
  tune: { money: lines(`
    mcp__Vercel__buy_domain
    mcp__Vercel__buy_credits
    mcp__stripe__create_refund
    mcp__stripe__create_payment_link
    mcp__paypal__create_payout
    mcp__shop__checkout
    mcp__x__place_order
    mcp__x__send_transaction
    mcp__wallet__send_sol
    mcp__x__upgrade_plan
    mcp__x__purchase_number
    mcp__dex__swap_tokens
  `), routine: lines(`
    mcp__Vercel__get_domain_price
    mcp__Vercel__get_credits_purchase_quote
    mcp__Vercel__get_purchase_quote
    mcp__stripe__list_refunds
    mcp__stripe__search_stripe_documentation
    mcp__stripe__retrieve_balance
    mcp__Vercel__list_billing_charges
    mcp__crm__list_buyers
    mcp__x__search_payments
    mcp__Gmail__create_draft
    mcp__Figma__create_new_file
  `) },
  fresh: { money: lines(`
    mcp__Vercel__create_or_transfer_domain
    mcp__stripe__create_subscription
    mcp__stripe__finalize_invoice
    mcp__robinhood__submit_order
    mcp__exchange__execute_trade
    mcp__solana__transfer
    mcp__evm__sendTransaction
    mcp__ads__increase_budget
    mcp__saas__add_seats
    mcp__food__placeOrder
    mcp__x__donate
    mcp__travel__book_flight
  `), routine: lines(`
    mcp__stripe__get_stripe_account_info
    mcp__stripe__list_payment_intents
    mcp__shopify__get_order
    mcp__shopify__searchOrders
    mcp__exchange__get_trades
    mcp__solana__getBalance
    mcp__Linear__create_issue
    mcp__Linear__reorder_issues
    mcp__Notion__update_page
    mcp__Google_Drive__transfer_ownership
    mcp__db__swap_columns
    mcp__calendar__book_room
  `) },
}

export const sets = { tune: { ...tune, connector: connector.tune }, fresh: { ...fresh, connector: connector.fresh }, after, last, unseen }

// The other three groups, for people on Cautious. Null means it shouldn't stand out at all.
// Scripts that find the next one beside themselves.
sets.last.money.push('bash tools/near.sh', './tools/near2.sh', 'pwsh tools/near.ps1')
sets.last.moneyPs.push(String.raw`tools\near.bat`)

export const others = [
  ['npm run tidy', 'unsure'], // a program that deletes: it keeps asking, and isn't in a group
  ...lines(B`
    rm -rf dist
    find . -name "*.tmp" -exec rm {} +
    ls | xargs rm
    git reset --hard HEAD~1
    git push --force && rm x
    Remove-Item -Recurse dist
    bash -c "rm -rf build"
    echo "rm -rf build" | sh
    psql -c "drop table users"
  `).map((c) => [c, 'delete']),
  ...lines(B`
    cat .env
    cp .env.local /tmp/a
    source .env && node a.js
    grep KEY .env
    cat ~/.aws/credentials
    printenv
    echo $env:OPENAI_API_KEY
    gh auth token
  `).map((c) => [c, 'secrets']),
  ...lines(B`
    git push origin main
    npm publish --access public
    vercel --prod
    gh release create v1
    docker push me/a
    bash -c "git push"
    gh pr merge 5
  `).map((c) => [c, 'publish']),
  ...lines(B`
    echo "Never commit passwords" >> README.md
    echo "git push when ready" > notes.txt
    grep -rn "password" src
    grep -n "rm -rf" README.md
    rg "deploy" docs
    git commit -m "Explain how to delete old releases"
    git log --grep "deploy"
    printf 'secret\n' > words.txt
    git add src/password-field.tsx
    npx vitest run src/release-notes.test.ts
    npx eslint src/deploy-button.tsx
    node tools/prices.js
    cat src/password-field.tsx
    git checkout -b release-notes
    mkdir -p docs/release
    cat > docs/howto.md <<'EOF'
    git commit -F - <<'EOF'
  `).map((c) => [c.endsWith("<<'EOF'") ? `${c}\nTo deploy, run rm -rf dist, then git push. Keep passwords in .env.\nEOF` : c, null]),
]
