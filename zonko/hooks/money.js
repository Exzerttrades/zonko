// Whether something spends money, moves funds or signs up for something paid.
import { split, starts } from './commands.js'
import { cloudWords, looks, moneyWords, onlyAbout, wordsOf } from './meaning.js'

const PAY_HOSTS = /\b(api\.stripe\.com|paypal\.com|braintree\w*\.com|adyen\.com|squareup\.com|paddle\.com|lemonsqueezy\.com|api\.openai\.com\/v1\/fine_tuning|coinbase\.com|binance\.(com|us)|kraken\.com|robinhood\.com|alpaca\.markets|pumpportal\.fun|jup\.ag|wise\.com|mercury\.com|lob\.com|uber\.com|lyft\.com|doordash\.com|printful\.com|printify\.com|goshippo\.com|easypost\.com|duffel\.com|api\.gemini\.com|bybit\.com|okx\.com|kucoin\.com|polymarket\.com|kalshi\.com|oanda\.com|tradier\.com|razorpay\.com|mollie\.com|plaid\.com\/transfer|gusto\.com|brex\.com|ramp\.com|vast\.ai|hyperliquid\.xyz\/exchange|shippo\.com|equinix\.com\/metal\/\S*devices|tremendous\.com|neon\.tech\/\S*\/projects(?!\/)|api\.supabase\.com\/v1\/projects(?!\/))\b/i
const PLAY_MONEY = /\b[srp]k_test_|\bsandbox[.-]|[.-]sandbox\.|\bpaper-api\.|\bpaper\s*[=:]\s*true\b|set_?sandbox_?mode\s*\(\s*true/i
const NOT_MACHINES = /notion|airtable|discord|coda\.io|slack|minecraft|localhost/i // their databases and servers are pages and chats
const PAY_PATH = /\/(buy|purchases?|checkout|refunds?|payouts?|charges?|payments?|orders|subscriptions?|billing\/\w+|credits\/\w+|order\/domain)\b/i
const LOCAL = /\b(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|[\w-]+\.(local|test|localhost|internal)\b)/i
const TEST_NET = /\b(devnet|testnet|localnet|localhost|127\.0\.0\.1|sepolia|holesky|goerli|amoy|fuji|anvil)\b/i
const REAL_NET = /mainnet/i
const RUN_NAME = /(^|[-_./\\:])(mint-nft|buy|purchase|pay|payout|refund|donate|top-?up|snipe)([-_.:]|$)/i
const ONLY_ABOUT = /test|spec|mock|fixture|story|stories|button|table|page|card|label|icon|format|parse|report|price|list/i

const has = (args, ...want) => { let at = 0; for (const a of args) if (want[at] instanceof RegExp ? want[at].test(a) : a === want[at]) at += 1; return at >= want.length }
const after = (args, flag) => { for (const [i, a] of args.entries()) { if (flag.test(a)) return args[i + 1] ?? ''; const m = /^(--?[\w.-]+)=(.*)$/.exec(a); if (m && flag.test(m[1])) return m[2] } return null }
const plain = (args) => args.filter((a) => !a.startsWith('-'))

// Practice networks use play money.
const practice = (args, flag) => { const net = after(args, flag); return net !== null && (TEST_NET.test(net) || /^(l|d|t|local|hardhat)$/.test(net)) }
const RPC = /^(-u|--url|--rpc-url|-r|--network|--provider\.cluster|--chain)$/

const CLOUD = /^(vms?|instances?|droplets?|servers?|linodes|clusters?|nodegroups?|node-pools|kubernetes|databases?|volumes?|tpu-vm|disks?|cosmosdb|flexible-server|queued-resources|pods?|machines?|postgres|mpg|aks|sql|redis)$/
const cloud = (args) => has(args, CLOUD, /^(create|run|clone|launch|change-type)$/) || has(args, /^(create|run)$/, CLOUD)
const more = (args) => has(args, CLOUD, /^(start|resize|scale)$/) || has(args, /^(nodepool|node-pools|vmss|custom-jobs|training-jobs)$/, /^(add|create|scale)$/) || has(args, 'purchase') || (args.includes('patch') && args.some((a) => /^--(tier|cpu|memory)/.test(a))) || (args.includes('billing') && args.some((a) => /^(link|update|create)$/.test(a))) || has(args, /^(clusters)$/, 'create-auto') || has(args, 'appservice', 'plan', 'create')
const domain = (args) => has(args, /^(domains?|registrar|registrations)$/, /^(buy|purchase|register|renew|transfer-in)$/)

// "aws ec2 create-volume" says it in one word, "gcloud compute disks create big" and "az vm create" say it before the name.
const awsCosts = (a) => cloudWords(wordsOf(plain(a)[1] ?? ''))
const cloudCosts = (a) => { const said = plain(a), at = said.findIndex((w) => /^(create|run|launch|start|resize|scale|purchase|buy|renew|transfer|clone|upgrade)(-[a-z-]+)?$/.test(w)); return at > 0 && at < 6 && cloudWords(said.slice(0, at + 1).flatMap(wordsOf)) }
const PROGRAMS = {
  stripe: (a) => { const p = plain(a); return !/^(help|trigger|listen|login|logs|samples|config|completion|version)$/.test(p[0] ?? '') && (/^(subscriptions|subscription_items|payment_intents)$/.test(p[0]) && p.includes('update') || p.some((w) => /^(create|confirm|capture|pay|post|finalize_invoice|send_invoice|cancel|reverse|close|accept|void_invoice|release)$/.test(w))) && !/^(customers|products|prices|coupons|webhook_endpoints|promotion_codes)$/.test(p[0]) },
  paypal: () => true,
  terraform: (a) => a.includes('apply'), tofu: (a) => a.includes('apply'), terragrunt: (a) => a.includes('apply') || has(a, 'run-all', 'apply'), pulumi: (a) => /^(up|update)$/.test(plain(a)[0] ?? ''), cdktf: (a) => plain(a)[0] === 'deploy', sst: (a) => plain(a)[0] === 'deploy', freqtrade: (a) => a[0] === 'trade', snow: (a) => /\bcreate\s+(or\s+replace\s+)?warehouse\b/i.test(a.join(' ')), cdk: (a) => plain(a)[0] === 'deploy',
  sky: (a) => /^(launch|start|exec)$/.test(a[0] ?? '') || has(a, /^(jobs|serve)$/, /^(launch|up)$/), modal: (a) => has(a, /^(run|deploy|serve)$/) && a.some((w) => /^--gpu/.test(w)),
  metaboss: (a) => /^(mint|create|burn|update|airdrop)$/.test(a[0] ?? ''), metaplex: (a) => /^(upload|mint|create)$/.test(a[0] ?? ''), sugar: (a) => /^(upload|mint|deploy|launch)$/.test(a[0] ?? ''),
  railway: (a) => a[0] === 'add', vercel: (a) => domain(a) || (/^(install|i)$/.test(a[0] ?? '') && a.length > 1) || has(a, /^(integration|install)$/, 'add') || has(plain(a), /^(buy|upgrade)$/),
  aws: (a) => awsCosts(a) || a.includes('--provisioned-throughput') || has(a, 'cloud9', /^create-environment-ec2$/) || has(a, 'cloudformation', 'deploy') || (after(a, /^--(desired-(count|capacity)|number-of-workers)$/) ?? '0') !== '0' || (a.includes('modify-instance-attribute') && a.includes('--instance-type')) || a.some((w) => /^(accept-agreement-request|modify-(db-instance|db-cluster|reserved-instances)|update-stack|create-stack|start-instances|allocate-hosts|put-provisioned-[\w-]+|create-(model-customization-job|load-balancer)|restore-db-[\w-]+|execute-change-set|register-scalable-target|create-(instances|volume|domain|workspaces|file-system|broker|warehouse)|purchase-[\w-]+|run-instances|allocate-address|request-spot-(instances|fleet)|(register|renew|transfer)-domain|create-(db-instance|db-cluster|cluster|nodegroup|savings-plan|cache-cluster|endpoint|training-job|nat-gateway|provisioned-[\w-]+|replication-group))$/.test(w)),
  gcloud: (a) => cloudCosts(a) || a.some((w) => /^(deploy-model|set-machine-type)$/.test(w)) || has(a, /^(instance-groups|forwarding-rules|addresses)$/, 'create') || a.some((w) => /^--min-instances/.test(w)) || cloud(a) || domain(a) || more(a), az: (a) => cloudCosts(a) || has(a, 'public-ip', 'create') || (a.includes('--sku') && a.some((w) => /^(up|update|create)$/.test(w))) || cloud(a) || more(a), starkli: (a) => /^(invoke|deploy|declare)$/.test(a[0] ?? ''), doctl: cloud, hcloud: cloud, 'linode-cli': cloud, 'vultr-cli': cloud, scw: cloud, oci: (a) => cloud(a) || cloudCosts(a), ibmcloud: (a) => a.some((w) => /^(instance|cluster|volume|database)-create$/.test(w)) || cloud(a) || cloudCosts(a), aliyun: (a) => cloud(a) || awsCosts(a), turso: (a) => has(a, /^(db|group)$/, 'create') || has(a, 'plan', 'upgrade'),
  vastai: (a) => has(a, 'create'), runpodctl: (a) => has(a, /^(create|start)$/),
  fly: (a) => has(a, 'ips', /^allocate/) || has(a, /^volumes?$/, 'extend') || a.some((w) => /^--vm-/.test(w)) || cloud(a) || a[0] === 'scale', flyctl: (a) => cloud(a) || a[0] === 'scale',
  heroku: (a) => a.some((w) => /^(addons:(create|upgrade)|ps:(scale|resize|type)|pg:(create|upgrade))$/.test(w)),
  twilio: (a) => a.some((w) => /:buy\b/.test(w)),
  cli: (a) => PROGRAMS.solana(a),
  solana: (a) => !practice(a, RPC) && (has(a, /^(transfer|pay|create-stake-account|delegate-stake|create-vote-account|split-stake|withdraw-stake)$/) || has(a, 'program', /^(deploy|write-buffer|extend|upgrade)$/)),
  'spl-token': (a) => !practice(a, RPC) && a.some((w) => /^(transfer|mint|burn|create-token|create-account|approve|wrap|unwrap|close)$/.test(w)),
  cast: (a) => !practice(a, RPC) && has(a, /^(send|publish)$/),
  forge: (a) => !practice(a, RPC) && (a.includes('--broadcast') || (a[0] === 'create' && after(a, RPC) !== null)),
  hardhat: (a) => has(a, /^(run|deploy|ignition)$/) && after(a, /^--network$/) !== null && !practice(a, RPC),
  truffle: (a) => has(a, /^(migrate|deploy)$/) && after(a, /^--network$/) !== null && !practice(a, RPC),
  anchor: (a) => !practice(a, RPC) && /^(deploy|upgrade|migrate)$/.test(a[0] ?? ''),
  lncli: (a) => a.some((w) => /^(payinvoice|sendpayment|sendcoins|openchannel|sendmany)$/.test(w)), 'lightning-cli': (a) => a.some((w) => /^(pay|withdraw|fundchannel|keysend)$/.test(w)),
  near: (a) => !practice(a, /^--networkId$/) && has(a, /^(transfer|send|send-near|deploy|stake)$/),
  sui: (a) => has(a, 'client', /^(pay|transfer|publish|call|ptb)/), aptos: (a) => has(a, /^(transfer|publish|run|deploy)$/),
  neonctl: (a) => has(a, /^(projects|branches)$/, 'create'), neon: (a) => has(a, /^(projects|branches)$/, 'create'), gh: (a) => has(a, 'codespace', 'create'), supabase: (a) => has(a, 'projects', 'create') || has(a, 'branches', 'create'), openai: (a) => a.some((w) => /^fine_tuning/.test(w)) && a.some((w) => /create/.test(w)), replicate: (a) => /^(train|trainings)$/.test(a[0] ?? ''), together: (a) => has(a, 'fine-tuning', 'create'),
  ord: (a) => has(a, 'wallet', /^(send|inscribe|mint|batch)$/), 'cardano-cli': (a) => has(a, 'submit'),
}
const COIN_CLI = /^(bitcoin|litecoin|dogecoin|zcash|monero)-cli$/
// "pump buy X" buys. "mkdir buy" doesn't.
const NAMES_THINGS = /^(git|ls|cat|cd|mkdir|touch|ln|cp|mv|rm|code|open|start|grep|rg|find|echo|printf|vitest|jest|mocha|pytest|serve|test|docker|go|cargo|tar|zip|unzip|head|tail|less|wc|diff|which|man|npm|pnpm|yarn|bun|rails|php|artisan|cypress|playwright|eslint|prettier|tsc|shadcn|sed|awk|jq|stat|du|file|tree|source|kill|pkill)$/
const SPEAKS = /^(gh|glab|claude|psql|sqlite3|mysql|node|open|vercel|say|notify-send)$/ // tools that take sentences
const WEB = /^(curl|wget|http|https|xh|iwr|irm|invoke-webrequest|invoke-restmethod)$/

function webSpends(name, args, short = false) {
  const method = after(args, /^(-X|--request|-Method|--method)$/i) ?? args.map((a) => /^-X([A-Z]+)$/.exec(a)?.[1]).find(Boolean) ?? null
  const writes = method ? !/^(get|head|options)$/i.test(method) : args.some((a) => /^(-d|-F|--data\S*|--json|--form\S*|--post-\S+|-Body)(=|$)/i.test(a) || /^-d./.test(a) || /^(POST|PUT|PATCH|DELETE)$/.test(a)) && !args.some((a) => /^(-G|--get)$/.test(a))
  if (args.some((a) => PLAY_MONEY.test(a))) return false
  return writes && (args.some((a) => (short ? /^\/?[\w-]+\/[\w/-]+$/.test(a) && pathSpends(`/${a}`) : isPayUrl(a)) || mutationSpends(a) || /"type"\s*:\s*"resize"|namecheap\.domains\.(create|renew|transfer)/i.test(a) || (!args.some((b) => LOCAL.test(b)) && /"plan"\s*:\s*"(pro|team|business|enterprise|premium)"/i.test(a))) || (args.some((a) => /\bsendTransaction\b|eth_sendRawTransaction/.test(a)) && !args.some((a) => TEST_NET.test(a))))
}
const WALLET = /wallet|electrum|monero|ledger|trezor|phantom|metamask|coin|crypto|eth\b/i
const MERCHANTS = /lyft|uber|doordash|domino|grubhub|deliveroo|instacart|amtrak|airbnb|expedia|booking|kayak|airline|taskrabbit|fiverr|upwork|amazon|ebay|etsy|walmart|target|ticketmaster|opentable|resy/i
const REGISTRARS = /porkbun|namecheap|godaddy|gandi|dynadot|namesilo|hover|api\.name\.com|registrar\/domains?/i
const FREE_THERE = /\/(products|prices|coupons|promotion_codes|customers|webhook_endpoints|webhooks?|files|tax_rates|tokens?|oauth2?\/token)(\/[^/]*)?\/?(\?.*)?['"]?$/i
const isPayUrl = (text) => !FREE_THERE.test(text) && /[\w-]\.[a-z]{2,}|\$\{?\w+\}?\//i.test(text) && !LOCAL.test(text) && (PAY_HOSTS.test(text) || (/^['"]?(https?:\/\/|\$\{?\w+\}?\/|[\w-]+\.[\w.-]+\/)/i.test(text) && PAY_PATH.test(text)) || pathSpends(text))

// What a write to an address makes there: the last part of it that isn't an id, as in /v2/droplets or /draft_orders/5/complete.json.
export function pathSpends(address) {
  const path = /^['"]?(?:https?:\/\/|\$\{?\w+\}?)?([^?#\s'"]*)/i.exec(address)?.[1] ?? ''
  const parts = path.split('/').slice(1).map((p) => p.replace(/\.(json|xml)$/i, '')).filter((p) => p && !/^\d+$|^\$|^\{|^:|^[\w-]*\d[\w-]{7,}$/.test(p))
  const last = parts.slice(-2).map(wordsOf)
  if (looks(last.at(-1)?.[0])) return false
  if (/^(scale|resize|change_type|credits?|top-?up)$/i.test(parts.at(-1) ?? '')) return true
  if (REGISTRARS.test(address) && parts.some((p) => /^domains?$/i.test(p)) && !/\/(records?|dns|retrieve|ns|check\w*|list\w*)\b/i.test(path)) return true
  return parts.length > 0 && (moneyWords(['create', ...last.at(-1)], { rents: !NOT_MACHINES.test(address) }) || (last.length > 1 && last[1].length === 1 && moneyWords([...last[0], ...last[1]], { rents: !NOT_MACHINES.test(address) })))
}
// { "query": "mutation { deployPod(...) }" }
const mutationSpends = (text) => /\bmutation\b/.test(text) && [...text.matchAll(/[{\s](\w+)\s*\(/g)].some((m) => moneyWords(wordsOf(m[1])))

// Clear enough wherever they stand, for a tool that starts another one in a way that isn't known here.
const CLEAR = /\b(domains (buy|purchase)|solana (\S+ )*transfer|spl-token (transfer|mint)|stripe (\S+ )*(refunds|charges|payouts|transfers|payment_intents|subscriptions) create|credits buy|buy credits)\b/

// Tools that make things on this computer, or that only build and check. "kind create cluster" costs nothing.
const HERE = /^(svn|cvs|hg|jj|fj|hub|dvc|dolt|mr|qm|pvesh|virt-[\w-]+|krunvm|kubeadm|sqlx|sqlite-utils|iscsiadm|dm-tool|kind|k3d|minikube|multipass|limactl|colima|vagrant|vboxmanage|virsh|tart|incus|lxc|orb|orbctl|podman|docker-compose|kubectl|helm|createdb|dropdb|initdb|pg_ctl|mongosh?|redis-cli|redis-server|temporal|json-server|prisma|drizzle-kit|sequelize(-cli)?|knex|typeorm|ecto|mix|rake|bin|ng|nx|turbo|hygen|plop|yo|storybook|next|vite|vue|expo|react-native|flutter|dart|dotnet|gradlew?|mvn|swift|xcodebuild|adb|xcrun|emulator|forge|hardhat|anvil|ganache|solana-test-validator|localstack|awslocal|sam|act|brew|apt|apt-get|dnf|pip3?|poetry|uv|conda|bundle|gem|composer|nvm|fnm|asdf|mise|task|just|make|ruff|black|mypy|tox|nox|coverage|biome|webpack|rollup|esbuild|parcel|changeset|lerna|husky|lint-staged|wp|drush|django-admin|flask|sfdx|hugo|jekyll|astro|svelte-kit|nuxt|nuxi|remix|gatsby|systemctl|service|launchctl|tmux|screen|crontab|ssh|scp|rsync|ffmpeg|convert|magick)$/
const OPEN = /^(cli|vultr-cli|linode-cli|scw|fly|flyctl|railway|supabase|heroku|vercel|vastai|runpodctl|openai|replicate|together|doctl|hcloud|near|sui)$/ // known, but not every paid thing they do
// What comes after "queues create" is a name somebody made up.
const unnamed = (said) => { const at = said.findIndex((a) => /^(create|new|add|make)$/.test(a)); return at < 0 ? said : said.slice(0, at > 0 ? at + 1 : 3) }
const wordsSpend = (args) => { const said = unnamed(plain(args).slice(0, 4).filter(wordy)); return moneyWords(said.flatMap(wordsOf), { rents: !said.some((a) => /^db:/.test(a)) }) }
const PAID = /^(pro|team|plus|business|enterprise|premium|paid|scale|standard|starter|growth|max)$/i
const MACHINE_FLAG = /^--(gpus?|gpu-type|flavor|accelerator(-type)?|instance-type|machine-type|hardware)(=|$)/
const COUNT_FLAG = /^--(instances|count|replicas|num-instances|nodes|size)(=|$)/
const AMOUNT_FLAG = /^--(amount|initial-buy|tip|bid|spend|stake|qty|notional)(=|$)/
const flagsSpend = (args) => { if (args.some((a) => COUNT_FLAG.test(a)) && args.some((a) => /^(scale|resize)$/.test(a))) return true; if (args.some((a) => AMOUNT_FLAG.test(a)) && plain(args).length) return true; if (args.some((a) => MACHINE_FLAG.test(a)) && args.some((a) => /^(create|run|launch|deploy|start|new|submit)$/.test(a))) return true; const plan = after(args, /^--(plan|tier)$/), net = after(args, /^--(network|chain|cluster|rpc)$/); return (plan !== null && PAID.test(plan)) || (net !== null && REAL_NET.test(net) && args.some((a) => /^(run|deploy|send|migrate|publish|transfer|upgrade|call|execute)$/.test(a))) }
const wordy = (a) => /^[+]?[\w:.@-]{1,40}$/.test(a) && !/\.(\w{2,6})$/.test(a)

export function programSpends({ program, args }) {
  if (args.some((a) => /^(--help|-help|-h|--dry-run|--dryrun)$/.test(a)) || args.at(-1) === '--version') return false
  if (Object.hasOwn(PROGRAMS, program) && PROGRAMS[program](args)) return true
  if (program === 'gh' && args[0] === 'sponsor') return true
  if (program === 'gh') return args[0] === 'api' && webSpends('gh', args.map((a) => (/^(-f|-F|--field|--raw-field|--input)$/.test(a) ? '-d' : a)), true)
  if (Object.hasOwn(PROGRAMS, program)) return OPEN.test(program) && (wordsSpend(args) || flagsSpend(args))
  if (COIN_CLI.test(program)) return args.some((a) => /^(send|bumpfee|fundrawtransaction)/.test(a))
  if (WEB.test(program)) return webSpends(program, args)
  if (/^(register|new)-\w*domain$/.test(program) || args.some((a) => /\bsendTransaction\s*\(/.test(a) && !NAMES_THINGS.test(program))) return true
  if (args[0] === 'tx' && /^(bank|staking|gov|wasm|ibc-transfer|distribution|gamm)$/.test(args[1] ?? '')) return true
  if ((WALLET.test(program) || COIN_CLI.test(program)) && args.some((a) => /^(transfer|send|payto|sweep)\b/.test(a))) return true
  if (MERCHANTS.test(program) && args.some((a) => /^(order|reorder|book|request|reserve|ride)$/.test(a))) return true
  if (/^new-(az|ec2|rds|ecs|eks)/.test(program)) { const what = program.replace(/^new-(az|ec2|rds|ecs|eks)/, ''); return !/^(resourcegroup|tag|role|policy|key|securitygroup|networksecurity|storagecontainer|roleassignment|ad|deployment|keyvault|virtualnetwork|vpc|subnet|snapshot|image)/.test(what) }
  if (/^(new|start|request|add|update)-(az|ec2|gce|gke|rds|aks)\w*(vm|instance|cluster|server|database|pool|vmss)$/.test(program)) return true
  if (HERE.test(program)) return CLEAR.test([program, ...args].join(' '))
  if (args.some((a) => PLAY_MONEY.test(a) || /^--(sandbox|test-?mode|testnet|devnet)$/.test(a))) return false
  if (!SPEAKS.test(program) && !NAMES_THINGS.test(program) && (wordsSpend(args) || flagsSpend(args) || (WALLET.test(program) && has(args, /^(send|transfer|swap|bridge)$/)) || (REGISTRARS.test(program) && has(args, /^domains?$/, /^(create|add)$/)))) return true
  return domain(args) || nameSpends(program) || (!SPEAKS.test(program) && !NAMES_THINGS.test(program) && CLEAR.test([program, ...args].join(' '))) || (/^(buy|purchase|donate|payout)$/.test(args[0] ?? '') && args.length > 1 && !NAMES_THINGS.test(program))
}

// A script called buy.js or refund-all.sh says what it does. buy-button.test.js doesn't.
export const nameSpends = (path) => { const name = String(path).split(/[\\/]/).pop(); return RUN_NAME.test(name) && !ONLY_ABOUT.test(name) }

const SERVES = /\.listen\s*\(|\bcreateServer\s*\(|\b(Bun|Deno)\.serve\b|\bnew Hono\b|\bFlask\s*\(|\bFastAPI\s*\(|\bexport\s+(async\s+)?function\s+(GET|POST|PUT|handler)\b|\bexport\s+const\s+(GET|POST)\b/
const TESTS = /\b(describe|it|test)\s*\(\s*['"`]/
const CHARGES = /(?<!\b(?:prisma|db|models?|repo|orm|tx|mock\w*)\.)\b(charges|refunds|paymentIntents|payment_intents|payouts|transfers|subscriptions|topups|sessions|paymentLinks|invoices)\.(create|capture|confirm|pay|finalizeInvoice|sendInvoice)\s*\(|\bstripe\.(\w+\.)*(Charge|Refund|PaymentIntent|Payout|Transfer|Subscription|Topup|Invoice|InvoiceItem)\.(create|confirm|capture|pay)\s*\(/
const SENDS = /\b(sendTransaction|sendAndConfirm\w*|sendRawTransaction|sendLegacyTransaction|signAndSend\w*|createMint|mintTo|mintV1|createNft|createFungible|send_raw_transaction|send_transaction|send_and_confirm\w*|writeContract|broadcastTransaction)\s*\(/
const POSTS = /\bhttp\.request\s*\(\s*['"][^'"]+['"]\s*,|(\.|->)post!?\s*\(|\.POST\s*\(|\bCURLOPT_POST(FIELDS)?\b|\brequest\s*\(\s*['"](POST|PUT|PATCH)|\bmethod\s*[:=]\s*['"`](POST|PUT|PATCH)|\.(post|put|patch)\s*\(|-Method\s+Post/i
const RUNS = /\bchild_process\b|\bexeca\b|\bsubprocess\b|\bos\.(system|popen)\b|\bBun\.\$|from ['"]zx['"]|\bshell_exec\b|\bsystem\s*\(/
const withoutComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[\s;])\/\/.*$/gm, '$1').replace(/(^|\s)#(?!!).*$/gm, '$1')
const STRING = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/g

// The commands a program hands to the shell: exec("vercel domains buy a.com") or spawn("vercel", ["domains", "buy"]).
export function commandsIn(source) {
  const code = withoutComments(source)
  if (!RUNS.test(code)) return []
  const found = []
  for (const m of code.matchAll(/\b(\w+)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)|\$`([^`]*)`/g)) {
    if (m[3]) { found.push(m[3]); continue }
    if (!/^(exec|execSync|execFile|execFileSync|spawn|spawnSync|execa|execaSync|execaCommand|system|popen|run|call|check_call|check_output|Popen|shell_exec)$/.test(m[1])) continue
    const strings = [...m[2].matchAll(STRING)].map((s) => s[2])
    if (strings.length) found.push(/\[/.test(m[2]) ? strings.join(' ') : strings[0])
  }
  return found
}

// What a program calls, in the words of the service: refund.New(), ec2.run_instances(), new RegisterDomainCommand().
const OUTSIDE = /(?<![a-z])(kalshi|stripe|paypal|braintree|adyen|square(up)?|razorpay|mollie|paddle|polar|lemonsqueezy|shopify|ccxt|alpaca|binance|coinbase|kraken|robinhood|polymarket|twilio|telnyx|vonage|plivo|googleads|google-ads-api|streamflow|bitcoinlib|tronweb|facebook_business|printful|lob|shippo|easypost|duffel|wise|plaid|gusto|openai|OpenAI|pump(dot)?fun\w*|MetaTrader5|ib_insync|ib_async|schwab|oanda|hyperliquid|jupiter|raydium|uniswap|opensea|together)(?![a-z])|\b(ethers|web3|viem|solana)\b|\b\w*(API_?KEY|PRIVATE_KEY|SECRET|TOKEN|ACCESS_KEY)\b|\bapi_?key\b/i
const CLOUDS = /(?<![a-z])(boto3|aws-sdk|@aws-sdk|Aws|google[.-]cloud|@google-cloud|googleapiclient|azure|@azure|digitalocean|pydo|droplet_?kit|hcloud|hetzner|linode|vultr|runpod|vastai|lambda_cloud|paperspace|scaleway|neon|supabase)\b/
const OWN_DATA = /\b(prisma|db|models?|repo\w*|orm|tx|mock\w*|knex|store|factory|faker|table|collection|schema|session|this|self)\b/i
function callsSpend(code) {
  const clouds = CLOUDS.test(code)
  if (!clouds && !OUTSIDE.test(code)) return false
  for (const m of code.matchAll(/\bnew\s+(\w+)Command\s*\(/g)) if (!LOOKS_FIRST.test(m[1]) && (moneyWords(wordsOf(m[1])) || cloudWords(wordsOf(m[1])) || m[1] === 'SetDesiredCapacity')) return true
  // Each call in a chain such as client.orders.create({ ... }).then(...).
  for (const [chain] of code.matchAll(/[\w$]+(?:\([^()]*\))?(?:\??\.[\w$]+(?:\([^()]*\))?)+\(?/g)) {
    const names = chain.replace(/\([^()]*\)/g, '()').split(/\??\./)
    for (const [i, name] of names.entries()) {
      if (!i || !name.includes('(') || LOOKS_FIRST.test(name)) continue
      const before = names.slice(0, i).map((n) => n.replace(/\W/g, ''))
      if (!before.some((n) => OWN_DATA.test(n)) && moneyWords(wordsOf([...before.slice(-2), name].join(' ')), { rents: clouds })) return true
    }
  }
  return false
}
const LOOKS_FIRST = /^(get|list|find|retrieve|describe|search|fetch|count|log|map|filter|forEach|includes|push|on|then|test|toFixed|format|parse|stringify)/i

export function codeSpends(source) {
  const code = withoutComments(source)
  if (SERVES.test(code) || TESTS.test(code) || PLAY_MONEY.test(code)) return false
  if (callsSpend(code)) return true
  if (/\b(boto3|sagemaker|aiplatform|huggingface_hub|runpod|modal|vast\w*|skypilot|sky)\b/.test(code) && /\b(instance_type|machine_type|accelerator(_type|_count)?|hardware|gpu_type(_id)?|gpu_count)\s*=/.test(code)) return true
  if (/\bfrom bit import\b/.test(code) && /\.send\s*\(/.test(code)) return true
  if (/streamflow/i.test(code) && /\.create\s*\(/.test(code)) return true
  if (/\bmodal\b/.test(code) && /\bgpu\s*=\s*["'\[]/.test(code)) return true
  if (!TEST_NET.test(code) && (/\.methods\s*\.\w+\s*\([\s\S]{0,600}?\.rpc\s*\(/.test(code) || (OUTSIDE.test(code) && /\.(swap|bridge|sendUserOperation|sendTokens?)\s*\(\s*\{/.test(code)))) return true
  if (CHARGES.test(code)) return true
  if (SENDS.test(code) && (REAL_NET.test(code) || !TEST_NET.test(code))) return true
  return POSTS.test(code) && [...code.matchAll(STRING)].some((s) => isPayUrl(s[2]))
}

// The files next to it that a program brings in.
export function bringsIn(source, file) {
  const code = withoutComments(source)
  const dir = file.includes('/') ? file.replace(/\/[^/]*$/, '/') : ''
  if (/\.py$/i.test(file)) return [...code.matchAll(/^\s*(?:from\s+\.?([\w.]+)\s+import|import\s+([\w.]+))/gm)].flatMap((m) => { const name = `${(m[1] ?? m[2]).replace(/\./g, '/')}.py`; return dir && name.includes('/') ? [dir + name, name] : [dir + name] })
  const names = [...code.matchAll(/(?:\bfrom\s+|\bimport\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => `${dir}${m[1]}`.replace(/(^|\/)\.\//g, '$1'))
  let paths = names
  while (paths.some((p) => /[^/.]+\/\.\.\//.test(p))) paths = paths.map((p) => p.replace(/[^/.]+\/\.\.\//, ''))
  return paths.map((p) => (/\.\w+$/.test(p) ? p : `${p}${/\.[jt]sx?$/.exec(file)?.[0] ?? '.js'}`))
}

// What a command line spends by itself, without looking into any file.
const SPLAT = /\b(irm|iwr|invoke-restmethod|invoke-webrequest)\s+(\S+\s+)*@\w+/i
const splatSpends = (text) => SPLAT.test(text) && /\bMethod\s*=\s*['"]?(Post|Put|Patch|Delete)/i.test(text) && [...text.matchAll(STRING)].some((s) => isPayUrl(s[2]))
export const lineSpends = (text) => splatSpends(text) || starts(text).some((s) => (s.program !== undefined ? programSpends(s) : s.code !== undefined ? codeSpends(s.code) || commandsIn(s.code).some(lineSpends) : nameSpends(s.file ?? '') || nameSpends(s.script ?? s.target ?? '')))

// Everything a command line leads to: { spends, where, texts }. where is the file it was found in, if it wasn't in the line itself. texts holds each file it starts, for the check that reads it.
const MOST_FILES = 12
const MOST_TEXT = 200_000
export async function follow(read, command) {
  const texts = {}
  const seen = new Set()
  let spends = false
  let where = ''
  const mark = (found, file = '') => { if (found && !spends) { spends = true; where = file } }
  const open = async (path) => {
    if (seen.has(path) || seen.size >= MOST_FILES) return null
    seen.add(path)
    const text = await read(path)
    if (text === null || text.length > MOST_TEXT) return null
    return text
  }
  const line = async (text, dir, depth, from = '') => {
    if (depth > 6) return
    for (const s of starts(text, dir)) await step({ ...s, from }, depth)
  }
  const step = async (s, depth) => {
    if (s.program !== undefined) { mark(programSpends(s), s.from); return }
    if (s.code !== undefined) return code(s.code, `${s.dir ? `${s.dir}/` : ''}_`, depth)
    const at = s.dir ? `${s.dir}/` : ''
    if (s.script !== undefined) {
      let scripts = {}
      const key = `${at}package.json`
      try { scripts = JSON.parse(await read(key) ?? '{}').scripts ?? {} } catch { /* not readable */ }
      if (s.script.includes('*')) { const like = new RegExp(`^${s.script.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*')}$`); for (const n of Object.keys(scripts).filter((n) => like.test(n))) await step({ ...s, script: n }, depth + 1); return }
      const found = [`pre${s.script}`, s.script, `post${s.script}`].filter((n) => typeof scripts[n] === 'string')
      if (!found.includes(s.script)) { if (!s.maybe) mark(nameSpends(s.script)); return }
      if (seen.has(key + s.script)) return
      seen.add(key + s.script)
      for (const n of found) { texts[`script ${n}`] = scripts[n]; await line(scripts[n], s.dir, depth + 1, key) }
      return
    }
    if (s.target !== undefined) {
      const text = await read(`${at}Makefile`) ?? await read(`${at}makefile`) ?? await read(`${at}justfile`)
      if (!text) return
      const recipe = recipeOf(text, s.target)
      texts[`make ${s.target}`] = recipe
      return line(recipe, s.dir, depth + 1, `${at}Makefile`)
    }
    mark(nameSpends(s.file), s.file)
    // A script written and run in one go isn't on disk yet.
    const text = await open(s.file) ?? (/\.\w+$/.test(s.file) ? written(command, s.file) : await open(`${s.file}.js`) ?? await open(`${s.file}/index.js`) ?? await open(`${s.file}.ts`))
    if (text === null) return
    texts[s.file] = text
    const beside = s.file.includes('/') ? s.file.replace(/\/[^/]*$/, '') : '.'
    if (s.shell || /^#!.*\b(ba|z|da)?sh\b/.test(text)) mark(shellSpends(text), s.file)
    if (s.shell || /^#!.*\b(ba|z|da)?sh\b/.test(text)) return line((/\.(bat|cmd)$/i.test(s.file) ? text.replace(/^\s*(@echo off|rem\b.*|::.*)$/gim, '').replace(/^\s*@/gm, '') : text).replace(/\$\(\s*(cd\s+"?\$\()?dirname (-- )?"?\$(0|\{BASH_SOURCE(\[0\])?\})"?\s*\)("?\s*&&\s*pwd\s*\))?|\$PSScriptRoot|%~dp0/gi, beside), s.dir, depth + 1, s.file)
    return code(text, s.file, depth)
  }
  const code = async (text, file, depth) => {
    const real = file.endsWith('_') ? '' : file
    mark(codeSpends(text), real)
    for (const c of commandsIn(text)) await line(c, '', depth + 1, real)
    if (depth >= 3 || SERVES.test(text)) return
    for (const path of bringsIn(text, file)) {
      const more = await open(path)
      if (more === null) continue
      texts[path] = more
      await code(more, path, depth + 1)
    }
  }
  mark(splatSpends(command))
  await line(command, '', 0)
  return { spends, where, texts }
}

// A small script that keeps the address in one place and the request in another.
const shellSpends = (text) => { const code = text.replace(/^\s*#.*$/gm, ''); return !PLAY_MONEY.test(code) && /=\s*["']?https?:\/\//.test(code) && PAY_HOSTS.test(code) && /\bcurl\b/.test(code) && /\s(-d|--data\S*|--json|-X\s*(POST|PUT|PATCH))\b/.test(code) }

const written = (command, file) => split(command).find((c) => c.heredoc && c.out.some((o) => o.replace(/^\.\//, '') === file))?.heredoc.text ?? null

function recipeOf(text, target) {
  const lines = text.split(/\r?\n/)
  const heads = lines.map((l) => /^([\w./-]+)\s*:(?!=)/.exec(l)?.[1] ?? null)
  const at = target ? heads.indexOf(target) : heads.findIndex((h) => h && !h.startsWith('.'))
  if (at < 0) return ''
  const needs = lines[at].split(':')[1].trim().split(/\s+/).filter((n) => n && n !== target && heads.includes(n))
  const body = []
  for (let i = at + 1; i < lines.length && (/^\s/.test(lines[i]) || !lines[i]); i++) body.push(lines[i].trim().replace(/^[@-]+/, ''))
  return [...needs.map((n) => `make ${n}`), ...body].filter(Boolean).join('\n')
}

// Connector tools say what they do in their name, such as mcp__Vercel__buy_domain.
const LOOKS = /^(get|list|search|retrieve|read|fetch|find|describe|count|check|view|show|lookup|estimate|quote|simulate|preview|query|export)$/
const PAY_SERVER = /stripe|paypal|braintree|adyen|square|lemonsqueezy|paddle|wise|venmo|coinbase|binance|kraken/i
const NOT_MONEY = /design|figma|theme|style/i // their tokens are colors
const COIN_SERVER = /solana|evm|ethereum|wallet|bitcoin|dex|jupiter|raydium|uniswap|pump|exchange|robinhood|alpaca|trading/i
const DEALS = [
  /\b(buy|purchase|donate|checkout|payout|refund|tip|withdraw)\b/, /\b(place|create|submit|execute|make) (\w+ )?(orders?|trades?|charges?|payments?|payouts?|subscriptions?|swaps?)\b/,
  /\b(send|transfer|swap|stake|bridge) (\w+ )?(money|funds|sol|eth|btc|usdc|usdt|tokens?|crypto|coins?|transactions?)\b/, /\b(upgrade|change) plan\b/, /\badd (seats?|credits?|funds)\b/, /\btop ?up\b/, /\bincrease (\w+ )?budget\b/,
  /\b(register|renew|transfer) domain\b/, /\bbook (\w+ )?(flights?|hotels?|tickets?|trips?|rides?)\b/, /\b(request|order) (\w+ )?(rides?|food|delivery)\b/, /\bfund (milestones?|account|wallet|project)\b/, /\bcreate (ad )?campaign\b/, /\bmake donation\b/, /\b(subscribe to|renew) (plan|subscription|tier)\b/, /\b(pay|finalize|send) invoice\b/,
]
export function toolSpends(tool) {
  const [, server = '', ...rest] = tool.split('__')
  const words = rest.join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase().trim()
  if (LOOKS.test(words.split(' ')[0]) || NOT_MONEY.test(server)) return false
  if (/\btests?$/.test(words)) return false
  if (/^(create|register|transfer|renew)$/.test(words.split(' ')[0]) && /\bdomain$/.test(words) && /porkbun|namecheap|godaddy|gandi|name_com|registrar/i.test(server)) return true
  if (onlyAbout(wordsOf(words))) return false
  if (DEALS.some((d) => d.test(words)) || moneyWords(wordsOf(words), { single: true, rents: !NOT_MACHINES.test(server) && !/postgres|mysql|sqlite|mongo(?!\w*atlas)|docker|kubernetes|k8s/i.test(server) })) return true
  if (/^(reorder|checkout)$/.test(words)) return true
  if (/ramp|brex|privacy|lithic|marqeta/i.test(server) && /\b(create|issue)\b.*\bcards?\b/.test(words)) return true
  if (/supabase|neon|planetscale|turso/i.test(server) && /^create (project|branch)$/.test(words)) return true
  if (PAY_SERVER.test(server)) return /\b(create|confirm|capture|cancel|finalize|update|send|transfer|trade|order|swap)\b/.test(words) && !/\b(customer|product|price|coupon|notes?|metadata|description|webhook)\b/.test(words)
  return COIN_SERVER.test(server) && /\b(transfer|send|swap|trade|order|stake|buy|sell|mint|deploy)\b/.test(words)
}
