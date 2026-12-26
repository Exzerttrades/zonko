// Whether a few words, such as "orders create" or "purchase_phone_number", mean that money moves.
// It goes by what the words say, not by who sells it, so that a service nobody listed is still seen.
const set = (text) => new Set(text.split(' '))

const PAYS = set('buy purchase donate payout refund withdraw withdrawal wager topup repay reimburse reimbursement disburse remit escrow sponsor sponsorship hire') // enough by itself, with something after or before it
const MOVES = set('create new add place submit make confirm enable activate launch start request execute open post capture complete finalize run send issue approve accept increase raise process initiate schedule resume mutate renew pay void transfer trigger do charge authorize release fund mint settle cancel reverse update modify')
const MONEY = set('payment payout refund charge subscription trade bet bid swap payroll donation payoff withdrawal purchase paymentintent checkout deposit bill tip remittance disbursement stake mandate addon topup wager escrow nft postcard letter')
const PLACES = set('create place submit make execute complete confirm market limit post capture open buy sell pay accept fulfill send') // sorting something is also called "order"
const SPENDING = set('update modify set increase raise change create mutate enable activate launch resume publish start unpause upsert') // for ads
const ADS = set('ad budget campaign adset adgroup bid')
const RENTS = set('create new provision rent launch allocate reserve order buy run deploy scale resize request clone insert modify')
const MACHINES = set('vm instance droplet pod gpu tpu cluster nodepool nodegroup machine linode database db volume node vps warehouse kubernete redi redis kafka codespace postgre mysql disk metal nodebalancer sk dbaa block')
const SERVERS = set('create new provision rent order buy launch allocate')
const BETTER = set('upgrade activate renew buy resume')
const PLANS = set('plan tier subscription membership license licence cloud team account organization org workspace billing')
const TRIPS = set('trip ride delivery flight hotel reservation booking courier taxi meal grocery shipment')
const BOOKS = set('create make book request order buy reserve purchase schedule')
const LOOKS = /^(get|list|ls|search|retrieve|read|fetch|find|describe|count|check|view|show|status|lookup|estimate|quote|simulate|preview|query|export|info|help|explain|validate|calculate|compare|download|watch|tail|log|logs|history|test|mock|parse|format|render|docs?|init|login|logout|whoami|config|version|diff|open|inspect|report|audit|lint|build|generate|scaffold)$/

// Making a page or a function about orders isn't placing one.
const ABOUT = set('function component migration page template file module model route hook schema type class story view table field column chart screen doc note event handler webhook controller channel topic meeting newsletter email note confirmation notification reminder')

const oneOf = (w) => (/(ss|us|is)$/.test(w) || w.length < 4 ? w.replace(/^(vm|db|gpu|tpu)s$/, '$1') : w.replace(/(?<=ch|sh|x)es$|(?<=[a-z])s$/, ''))
export const wordsOf = (text) => String(text).replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').toLowerCase().replace(/\b(place|submit|create)(order|trade|bid|bet)s?\b/g, '$1 $2').split(/[^a-z\d]+/).filter(Boolean).map(oneOf)

// rents: whether starting a machine or a database counts. It doesn't for a tool that starts one on this computer.
export const looks = (word) => LOOKS.test(word ?? '')
export const onlyAbout = (words) => words.some((w) => ABOUT.has(w)) && !words.includes('credit')

// In a cloud, making something costs money unless it's one of the many things that are free by themselves.
const FREE = set('bucket queue topic role policy user key secret tag alias alarm rule repository repo function layer api stage route table vpc subnet internet namespace parameter project certificate zone record distribution invalidation image snapshot template job dashboard subscription session login grant version revision task export backup app connection channel event trigger workflow config configuration credential profile permission member binding artifact dataset schedule webhook network peering acl account keyvault vault acr registry identity item lock sshkey pipeline membership analyzer monitor logicapp appconfig storage sp ad token principal extension context folder label sink metric notification provider pool')
const COSTLY = set('replication instance node cluster scaling capacity nat cognitiveservice db database endpoint authority commitment')
const KEEPS_RUNNING = set('instance vm cluster db database endpoint server')
export function cloudWords(words) {
  const at = words.findIndex((w) => /^(create|run|launch|start|resize|scale|allocate|purchase|buy|renew|transfer|provision|clone|upgrade)$/.test(w))
  if (at < 0 || LOOKS.test(words[0]) && at > 1) return false
  const verb = words[at]
  if (/^(purchase|buy|renew|resize|scale|allocate|provision)$/.test(verb)) return true
  if (verb === 'transfer') return words.some((w) => /^(domain|registration)$/.test(w))
  if (/^(start|run|clone|launch|upgrade)$/.test(verb)) return words.some((w) => KEEPS_RUNNING.has(w))
  const near = at === 0 ? words : words.slice(Math.max(0, at - 2), at + 1)
  return near.some((w) => COSTLY.has(w)) && !near.some((w) => /^(template|parameter|snapshot|profile|image|tag|connect)$/.test(w)) || !(words.some((w) => FREE.has(w)) || near.includes('group'))
}

export function moneyWords(words, { rents = true, single = false } = {}) {
  if (!words.length || LOOKS.test(words[0])) return false
  const all = new Set(words)
  const some = (group) => words.some((w) => group.has(w))
  const pair = (verbs, things) => words.some((v, i) => verbs.has(v) && words.some((t, j) => i !== j && things.has(t)))
  if (all.has('credit') && all.has('note') && all.has('create')) return true
  if (all.has('book') && all.has('deposit')) return true
  if (some(ABOUT)) return false
  if (single && words.length === 1 && /^(mint|swap|checkout|reorder|donate|buy|purchase)$/.test(words[0])) return true
  if (words.length > 1 && (some(PAYS) || /^(pay|order|boost|mint|stake|delegate|payto|sendpayment)$/.test(words[0]) || (words[0] === 'book' && !all.has('room')))) return true
  if (pair(set('checkout'), set('cart order basket session')) || pair(set('subscribe'), set('tier plan creator membership premium newsletter'))) return true
  if (all.has('add') && (all.has('nodepool') || all.has('pool') && all.has('node'))) return true
  if (pair(set('market'), set('open close buy sell order')) || pair(set('fulfill accept buy'), set('listing offer')) || pair(set('create upgrade'), set('paid'))) return true
  if (all.has('top') && all.has('up')) return true
  if (pair(MOVES, MONEY) || pair(PLACES, set('order')) || pair(SPENDING, ADS) || pair(BETTER, PLANS) || pair(BOOKS, TRIPS)) return true
  if (pair(set('pay finalize send charge'), set('invoice bill')) || pair(set('add buy increase'), set('seat credit fund license')) || pair(set('close liquidate'), set('position'))) return true
  if (pair(set('buy register renew transfer purchase'), set('domain')) || pair(set('buy create new purchase order provision'), set('number')) && all.has('phone')) return true
  if (pair(set('create submit make initiate confirm execute approve'), set('transfer')) || pair(set('issue order'), set('card')) || all.has('card') && all.has('create') && (all.has('gift') || all.has('virtual') || all.has('debit'))) return true
  if (pair(set('start resume'), set('instance vm')) || (all.has('tuning') || all.has('tune')) && all.has('create') || all.has('cluster') && all.has('upgrade') || all.has('registrar') && all.has('register')) return true
  if (pair(set('change switch update set'), set('plan tier subscription membership'))) return true
  if (all.has('balance') && all.has('transaction') && all.has('create') || all.has('sign') && all.has('send')) return true
  if (pair(set('send transfer swap stake bridge withdraw convert'), set('money fund sol eth btc usdc usdt crypto coin token'))) return true
  return rents && (pair(RENTS, MACHINES) || pair(SERVERS, set('server')) || all.has('load') && all.has('balancer') && all.has('create'))
}
