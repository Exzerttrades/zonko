// "Don't touch the config" should hold. In Auto mode an edit inside the project runs without anyone looking at it, and in a long
// chat the rule can get lost. He keeps what the person ruled out in this chat, and a file edit that goes against it is put to them.
// It goes by the words and the file's path, with no model, so an unusual way of saying it can be missed.
// It covers Claude's file tools. What a command does to a file is for Auto mode's own check.

const MOST_RULES = 30
const VERB = '(?:touch|edit|change|modify|alter|mess with)'
const VERBING = '(?:touching|editing|changing|modifying|altering|messing with)'
// "Touch" and "edit" are about the file. "Don't change the price" is about what's in it, so there the name has to look like a file.
const ABOUT_FILE = /^(?:touch|edit|mess|leave|hands|stay|no )/i

const NOT = new RegExp(String.raw`(?:\b(?:don'?t|do not|never|not (?:supposed |allowed )?to|(?:must|should|may)(?: not|n't)|(?:can|could) you not) (?:ever |even |please |you (?:dare )?|under any circumstances |in any way )?(?:touch or |to )?(${VERB})|\b(?:without|stop|avoid|no) (${VERBING})|\b(hands off|stay out of|no (?:changes|edits) (?:to|in)))(?: of)? +(.+)`, 'i')
const ALONE = /\b(leave|keep) (.+?) (?:alone|as[ -]is|as it is|as they are|untouched|unchanged|the way (?:it|they) (?:is|are))\b/i
const PASSIVE = new RegExp(String.raw`^(?:and |but |also |so |the rule is:? )?(.+?) (?:is|are|stays?|must|should|has to|have to|needs? to|can)(?:n't| not)? ?(?:stay |be |remain )?(off[- ]limits|untouched|unchanged|touched|edited|changed|modified)(?: please| yet| for now| here)?$`, 'i')
const ONLY = new RegExp(String.raw`\bonly (?:ever )?${VERB} +(.+)`, 'i')
const BUT_NOT = /\w .*?\b(?:everywhere|everything|every \w+|all(?: the)? \w+)\b.*? except(?: for)?(?: in)? (.+)|\bbut not (?:in )?(.+)/i
const EXCEPT = /^(?:anything|any(?: other)? files?|any(?: other)? code|any other \w+)(?: else)? (?:except|besides|other than|but|apart from|outside(?: of)?) (?:for |in )?(.+)$/i

// Somebody else's habit, a question or a condition isn't a rule: "I don't touch it often", "why don't you", "if you don't".
const NOT_A_RULE = /\b(?:why|if|when|unless|i|we|they|he|she|it|who|which)(?: (?:just|really|usually|normally|also))?$/i
const YOU = /(?<!\b(?:make sure|ensure|so|that|please|and|but|told|asked|want|need|warned|like) )\byou$/i

const GENERIC = /^(?:any|anything|everything|nothing|something|stuff|things?|it|its|them|this|that|these|those|one|ones|me|you|else|others?|rest|all|code|files?|folders?|a|an|much|too|under|project|repo|app|site|website|now|here|there)$/i
// What's in a file or how it looks, not where it is.
const ABSTRACT = /^(?:layout|design|look|feel|style|wording|text|words?|copy|colou?rs?|names?|naming|behaviou?r|logic|api|functionality|structure|format|output|order|version|sizes?|fonts?|meaning|tone|content|contents|title|titles|price|prices|value|values|number|numbers|way|rest|idea|plan|subject|topic|topics|approach|goal|scope|signature|interface|spacing|theme|mood|password|passwords|port|date|dates)$/i
const KIND = /\b(?:files?|folders?|director(?:y|ies)|dirs?|pages?|components?|modules?|scripts?|sheets?|code)$/i
const FILE = /^(?:[@~]?[\w.*@~-]*[\\/][\w.*@~\\/ -]*|[A-Za-z]:[\\/].+|[\w*@-][\w.*@-]*\.[a-z]\w{0,9}|\.[a-z][\w.-]*|dockerfile|makefile)$/i

const clean = (said) => String(said ?? '').slice(0, 20_000)
  .replace(/```[\s\S]*?(?:```|$)/g, '\n').replace(/<([a-z][\w-]*)[^>]*>[\s\S]*?<\/\1>/gi, '\n').replace(/[’‘]/g, "'").replace(/[“”]/g, '"')
  .split('\n').filter((l) => !/^\s*(?:>|\/\/|\*\s*@|<!--)/.test(l)).join('\n')
const sentences = (said) => clean(said).split(/\n+|(?<=[\w)\]'"`])[.!?]+(?=\s|$)|;\s|\s[-–—]+\s|\s\(|\)(?=[\s.,!?]|$)| but (?=(?:don't|do not|never|leave|keep|only|you|please|go|also|the)\b)/).map((s) => s?.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean)

const bare = (w) => w.toLowerCase().replace(/s$/, '')
// One thing out of "the config, src/legacy or the tests". null when it isn't a place in the project.
function place(item, loose) {
  let text = item.trim().replace(/^(?:in|inside|under|of|for|to)\s+/i, '')
  const inside = /^(?:(?:anything|any(?:thing)? (?:of the )?\w+|any|(?:the |all (?:the )?)?(?:files|code|stuff|things|everything)|everything|all) (?:that'?s |that is )?)(?:in|inside|under|from|within) (.+)$/i.exec(text)
  if (inside) { text = inside[1]; loose = true }
  text = text.replace(/\s+(?:until|because|since|as|so|while|when|yet|for now|at all|please|anymore|any more|though|ok|okay|again|right now|either|itself|themselves|today|this time|\(|,).*$/i, '').replace(/\s+(?:yet|please|ok)$/i, '')
  text = text.replace(/\s+to (?:make|get|let|fix) .*$/i, '')
  if (/\s(?:unless|if|without|to|with|by)\s/i.test(` ${text} `)) return null
  text = text.replace(/^(?:(?:any|all|either|both) (?:of )?)?(?:(?:the|my|our|your|his|her|their|this|that|these|those|existing|current|old|original|actual|whole|entire)\s+)*/i, '').trim()
  const quoted = /^["'`]([^"'`]+)["'`](?:\s+(?:files?|folders?|director(?:y|ies)))?$/.exec(text)
  const named = (quoted ? quoted[1] : text.replace(/["'`]/g, '').replace(/\s+(?:files?|folders?|director(?:y|ies))$/i, '')).trim()
  if (FILE.test(named) && !/\s/.test(named.replace(/[\\/][^\\/]*$/, ''))) return { name: named, path: named.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '').toLowerCase() }
  if (quoted) loose = true
  const kind = KIND.test(text) && /\s/.test(text)
  const words = named.replace(KIND, '').trim().toLowerCase().split(/[\s_-]+/).filter(Boolean)
  if (!words.length || words.length > 3 || words.some((w) => !/^[a-z][a-z0-9]+$/.test(w) || GENERIC.test(w))) return null
  if (!kind && (!loose || words.some((w) => ABSTRACT.test(w)))) return null
  return { name: `the ${text.replace(/["'`]/g, '')}`, words: words.map(bare), folder: /\s(?:folders?|director(?:y|ies)|dirs?)$/i.test(text) }
}

// The list ends where something starts that isn't a place: "don't touch a.js, just fix b.js".
function places(text, loose) {
  const found = []
  for (const item of text.split(/\s*,\s*(?:and |or |nor )?|\s+(?:and|or|nor|&)\s+/i)) {
    const one = item.trim() && place(item, loose)
    if (!one) break
    found.push(one)
  }
  return found
}

function read(sentence) {
  const not = NOT.exec(sentence)
  if (not) {
    const before = sentence.slice(0, not.index).trim()
    if (NOT_A_RULE.test(before) || (YOU.test(before) && !/^(?:must|should|may)/i.test(not[0])) || /^(?:why|did|have|has|do(?! not)|does|is|are|how)\b/i.test(sentence)) return []
    if (/^(?:it|this|that)(?: file| one)?$/i.test(not[4].trim())) {
      const files = before.split(/[\s,]+/).filter((w) => FILE.test(w))
      return files.length === 1 ? places(files[0], true).map((p) => ({ not: p })) : []
    }
    const except = EXCEPT.exec(not[4])
    if (except) { const only = places(except[1], true); return only.length ? [{ only }] : [] }
    return places(not[4], ABOUT_FILE.test(not[1] ?? not[2] ?? not[3])).map((p) => ({ not: p }))
  }
  if (/^(?:why|did|how|what|if)\b/i.test(sentence)) return []
  const alone = ALONE.exec(sentence)
  if (alone && !NOT_A_RULE.test(sentence.slice(0, alone.index).trim())) return places(alone[2], alone[1].toLowerCase() === 'leave').map((p) => ({ not: p }))
  const but = BUT_NOT.exec(sentence)
  if (but) return places(but[1] ?? but[2], false).filter((p) => p.path).map((p) => ({ not: p }))
  const only = ONLY.exec(sentence)
  if (only && !NOT_A_RULE.test(sentence.slice(0, only.index).trim()) && !/\byou$/i.test(sentence.slice(0, only.index).trim())) {
    const list = places(only[1], false).filter((p) => p.path)
    return list.length ? [{ only: list }] : []
  }
  const passive = PASSIVE.exec(sentence)
  if (passive && (/limits|untouched|unchanged/i.test(passive[2]) !== /(?:n't|\bnot\b)/i.test(passive[0].slice(passive[1].length)))) return places(passive[1], true).map((p) => ({ not: p }))
  return []
}

const CHANGE = /\b(?:touch|edit|change|modify|alter|update|fix|rewrite|refactor|add|remove|rename|move|replace|put|clean|improve|redo)\b/i
const NO = /\b(?:don'?t|do not|never|not|without|leave|keep|avoid|no)\b/i
const mentions = (text, p) => (p.path ? text.toLowerCase().replace(/\\/g, '/').includes(p.path) : p.words.every((w) => new RegExp(`\\b${w}s?\\b`, 'i').test(text)))
const GO_ON = /^(?:yes|yep|yeah|ok|okay|sure|go|do|please do|let'?s|sounds good|both|all|continue|keep going|again|redo|repeat|same|thanks|thank you|great|perfect|nice)\b/i

// The rules after one more message. "Now fix the config too" takes one back, and "only edit a.js" is for the job it came with.
export function ruled(rules, said) {
  const text = String(said ?? '').trim()
  let next = text.length < 40 && GO_ON.test(text) ? rules : rules.filter((r) => !r.only)
  for (const sentence of sentences(said)) {
    const found = read(sentence)
    if (found.length) next = [...next.filter((r) => !(r.not && found.some((f) => f.not?.name === r.not.name))), ...found]
    else if (!NO.test(sentence) && CHANGE.test(sentence) && !/^(?:why|did|have|has|how|what)\b/i.test(sentence)) next = next.filter((r) => !r.not || !mentions(sentence, r.not))
  }
  return next.slice(-MOST_RULES)
}

const plain = (path) => String(path).replace(/\\/g, '/')
const MEANS = { test: ['spec'], database: ['db'], db: ['database'], style: ['css', 'scss'], doc: ['documentation'], setting: ['config'] }

function hits(p, path, whole = path) {
  const low = path.toLowerCase()
  if (p.path) {
    if (p.path.includes('*')) return new RegExp(`(?:^|/)${p.path.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}(?:/|$)`).test(low)
    if (/^(?:\/|[a-z]:\/)/.test(p.path) && `${whole.toLowerCase()}/`.startsWith(`${p.path}/`)) return true
    const want = p.path.replace(/^~?\//, '')
    return `/${low}/`.includes(`/${want}/`)
  }
  const parts = new Set((p.folder ? path.replace(/[^/]*$/, '') : path).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(bare))
  return p.words.every((w) => parts.has(w) || !p.folder && (MEANS[w] ?? []).some((m) => parts.has(m)))
}

// What the person said about this file, as the end of "you said ...", or null.
// Claude's own notes and temporary files outside the project aren't what anyone means by "only edit a.js".
export function against(rules, file, cwd) {
  const path = plain(file), root = `${plain(cwd).replace(/\/$/, '')}/`
  const inside = path.toLowerCase().startsWith(root.toLowerCase())
  const own = inside ? path.slice(root.length) : path
  for (const rule of rules) {
    if (rule.ok?.includes(path)) continue
    if (rule.not && (inside || rule.not.path) && hits(rule.not, own, path)) return { rule, text: `not to touch ${rule.not.name}` }
    if (rule.only && inside && !rule.only.some((p) => hits(p, own, path))) return { rule, text: `to only touch ${rule.only.map((p) => p.name).join(' and ')}` }
  }
  return null
}

// The person let this one through, so the same file isn't asked about again.
export const letThrough = (rules, rule, file) => rules.map((r) => (r === rule ? { ...r, ok: [...(r.ok ?? []), plain(file)] } : r))
