import { ANSWERS, answersText } from './answers.js'
import { canMove, character } from './character.js'
import { fits, remember } from './check.js'
import { ALWAYS, clash, narrowRule } from './classify.js'
import { headStart, START } from './headstart.js'
import { behind, installs } from './scripts.js'
import { before, copiesText, keep, nameOf, restore } from './undo.js'

const PANE = 'zonko'
const TIMES = [[1, 'Once'], [2, 'Twice'], [3, 'Three times']]
// Knowing Claude Code well only changes where setup begins. The always-ask groups are the same for everyone.
const LEVELS = {
  new: { title: "I'm new to it", times: 3, start: { checks: false, docs: false }, answers: {} },
  daily: { title: 'I use it most days', times: 1, start: { checks: true, docs: true }, answers: { small: true, onward: true, together: true } },
}
const WORDS = { once: 1, twice: 2, three: 3, 1: 1, 2: 2, 3: 3 }
const PEOPLE = ['composer', 'bridge', 'sdk'] // typed on this computer, from a phone or browser, or in the desktop app
const CHANGED = { decision: 'ask', reason: 'This script changed since you allowed it' }
const LEARNING_MODES = ['default', 'acceptEdits']
const MANY = 5 // pop-ups in one session before he offers to cut them

let setup = null // { level, times, always: { money: true, ... }, start: { checks, docs }, answers: { small: true, ... }, own: [text] } once the person has pressed Start
let draft = { level: null, times: null, check: false, start: { ...LEVELS.new.start }, answers: {}, own: [], always: Object.fromEntries(ALWAYS.map((a) => [a.id, true])) }
let learned = [] // [{ rules, label, cwd, texts }], texts being what each script or file said when it was allowed
let here = '' // the project this session is in
let begun = false // whether the person has written, after which the project is settled
let told = '' // the standing answers Claude was last given in this session
let more = false // whether setup shows the head start and standing answers
let offer = null // the head start waiting for a yes in this project
let skipped = new Set() // labels in that offer the person has unticked
let news = null // the rule just learned, shown above the prompt until dismissed
let mood = 'waiting' // which movement the character shows: waiting, notice, count, learned, alert, or a trick: cheer, tests, trick
let play = 0 // goes up with each new moment
let rest = null // the timer that takes him back to waiting
const REST_AFTER = 6000
let loose = false // whether he's out in the chat, which the desktop app has room for, instead of in the row above the message box
let grounded = false // his part that runs in the chat failed, so he keeps to the row for the rest of this session
let heard = 0 // the last moment he acted out in the chat
let long = false // whether this turn has gone on long enough to be worth a trick at the end
let turnTimer = null
let tired = false // a trick now and then is fun, one a minute isn't
const LONG_TURN = 60_000
const TIRED_FOR = 180_000
const TESTS = /^(?:cd [^&|;]+ && )?(?:(?:npm|pnpm|yarn|bun)(?: run)? test(?::[\w-]+)?|(?:npx |pnpm |yarn |bunx )?(?:vitest|jest|mocha|ava)|(?:python3? -m |uv run |poetry run )?pytest|(?:cargo|go|dotnet|deno|swift|mix|flutter|dart) test|(?:\.\/)?(?:gradlew|mvnw?|gradle) test|(?:bundle exec )?rspec)(?: [^|;&]*)?(?: 2>&1)?$/
let asks = [] // what the person asked for lately, kept in memory only
let checked = { quiet: 0, asked: 0, blind: 0, last: [] } // this session: requests that ran, ones he brought to the person, ones he couldn't check
let popups = 0 // how often the person was asked this session
let fewer = null // on the way to Auto: 'offer', then 'explain', then 'switch' while it's still to be picked
let careful = false // whether the first row is asking how many yeses, for someone who picked Cautious
let uncopied = false // whether the person was told this session that a file had no copy
const calls = new Map() // tool_use_id -> { tool, input, group, entries, asked, moved, agentId }

const target = (input) => input?.command ?? input?.file_path ?? input?.notebook_path ?? input?.url ?? input?.query ?? JSON.stringify(input)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const rulesOf = (item) => item.rules ?? [item.rule] // version 0.3 saved one rule per item
const plainPath = (p) => `${p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()}/`
const rulesIn = (cwd) => learned.filter((l) => l.cwd === cwd).flatMap(rulesOf)
const startKey = (cwd) => `start:${cwd}`
const countKey = (cwd, rule) => `count:${cwd}|${rule}`
// He reacts, then goes back to waiting.
function react($, next) {
  mood = next
  play += 1
  rest?.cancel()
  rest = $.clock.after(REST_AFTER, () => {
    mood = 'waiting'
    $.ui.invalidate('ui.render')
  })
  $.ui.invalidate('ui.render')
}

// Something went well: he does a trick, unless he just did one.
function celebrate($, kind) {
  if (!setup || setup.hidden || tired) return
  tired = true
  $.clock.after(TIRED_FOR, () => { tired = false })
  react($, kind)
}

// "/zonko show" plays each movement in turn.
function show($, [next, ...later] = ['notice', 'count', 'learned', 'alert', 'trick']) {
  react($, next)
  if (later.length) $.clock.after(3500, () => show($, later))
}

const settingsPath = (cwd) => `${cwd.replace(/\\/g, '/').replace(/\/$/, '')}/.claude/settings.local.json`

// Rules are saved in Claude Code's own per-project settings file, so Claude Code enforces them
// and they show up in /permissions like any other rule.
async function editRules($, cwd, change) {
  const path = settingsPath(cwd)
  const text = (await $.fs.exists(path)) ? await $.fs.read(path) : ''
  const settings = text.trim() ? JSON.parse(text.replace(/^\uFEFF/, '')) : {}
  const allow = settings.permissions?.allow ?? []
  if (!Array.isArray(allow)) throw new Error('permissions.allow is not a list')
  const next = change(allow)
  if (same(allow, next)) return []
  const permissions = { ...settings.permissions, allow: next }
  if (!next.length) delete permissions.allow
  const result = { ...settings, permissions }
  if (!Object.keys(permissions).length) delete result.permissions
  await $.fs.write(path, `${JSON.stringify(result, null, 2)}\n`)
  return next.filter((r) => !allow.includes(r))
}

// True when a learned command starts a script or file whose text isn't what the person allowed.
function changedSince(entries) {
  return Object.entries(entries).some(([key, text]) => learned.some((l) => l.cwd === here && l.texts && Object.hasOwn(l.texts, key) && l.texts[key] !== text))
}

async function loadLearned($) {
  learned = (await $.store.get('learned')) ?? []
}

// Up to 0.8, an item held only the package.json lines it was allowed with. Give it the full text if those lines still match.
async function bringUpToDate($) {
  await loadLearned($)
  // Up to 0.12.0 "npm install" was learned without looking at the scripts that run along with it. It asks again once.
  if (learned.some((l) => l.cwd === here && l.texts?.install === undefined && rulesOf(l).some(installs))) {
    learned = learned.map((l) => (l.cwd === here && l.texts?.install === undefined && rulesOf(l).some(installs) ? { ...l, texts: { ...l.texts, install: 'never read' } } : l))
    await $.store.set('learned', learned)
  }
  if (!learned.some((l) => l.cwd === here && l.scripts)) return
  const items = []
  for (const { scripts, ...item } of learned.map((l) => (l.cwd === here ? l : { ...l, scripts: undefined, kept: l.scripts }))) {
    const { kept, ...rest } = item
    if (!scripts) { items.push(kept ? { ...rest, scripts: kept } : rest); continue }
    const texts = {}
    for (const [name, lines] of Object.entries(scripts)) {
      const key = `script:${name}`
      const now = (await behind($, 'Bash', { command: `npm run ${name}` }, here)).entries[key]
      const before = JSON.stringify((JSON.parse(lines) ?? []).map((line) => line ?? ''))
      texts[key] = now.startsWith(`\n${key} ${before}`) ? now : 'changed'
    }
    items.push({ ...rest, texts })
  }
  learned = items
  await $.store.set('learned', learned)
}

// A person can also take a rule out in /permissions or by editing the file. Then it's no longer learned,
// and it takes the full number of approvals to learn it again.
async function dropRemoved($, cwd) {
  await loadLearned($)
  if (!rulesIn(cwd).length) return
  let allow
  try {
    const path = settingsPath(cwd)
    const text = (await $.fs.exists(path)) ? await $.fs.read(path) : ''
    allow = text.trim() ? (JSON.parse(text.replace(/^\uFEFF/, '')).permissions?.allow ?? []) : []
  } catch {
    return // An unreadable file says nothing about what was taken out.
  }
  const kept = learned
    .map((l) => (l.cwd === cwd ? { ...l, rules: rulesOf(l).filter((r) => allow.includes(r)) } : l))
    .filter((l) => l.cwd !== cwd || l.rules.length)
  if (kept.flatMap(rulesOf).length === learned.flatMap(rulesOf).length) return
  const gone = rulesIn(cwd).filter((r) => !allow.includes(r))
  learned = kept
  await $.store.set('learned', learned)
  for (const rule of gone) await $.store.delete(countKey(cwd, rule))
}

async function approved($, { rule, label }, cwd, texts) {
  await dropRemoved($, cwd)
  // A learned script that has changed starts again from zero, and is learned again with its new text.
  const known = learned.find((l) => l.cwd === cwd && rulesOf(l).includes(rule))
  if (known ? !changedSince(texts) : clash(rule, rulesIn(cwd))) return
  const key = countKey(cwd, rule)
  const saved = (await $.store.get(key)) ?? 0
  if (saved === 'never') return
  // Yeses only add up while the script says the same thing. Before 0.9 only the number was saved.
  const before = typeof saved === 'number' ? { count: Object.keys(texts).length ? 0 : saved } : saved
  const count = (same(before.texts ?? {}, texts) ? before.count : 0) + 1
  if (count < setup.times) {
    await $.store.set(key, { count, texts })
    react($, setup.times === 3 && count === 2 ? 'count' : 'notice')
    const left = setup.times - count
    $.ui.log(`You allowed ${label}. ${left === 1 ? 'Once more' : 'Twice more'} and I'll stop asking about it here.`)
    $.ui.invalidate('ui.render')
    return
  }
  if (known) {
    // Every item that knew the old text gets the new one, or it would keep asking.
    learned = learned.map((l) => (l.cwd === cwd && l.texts ? { ...l, texts: Object.fromEntries(Object.entries(l.texts).map(([k, v]) => [k, texts[k] ?? v])) } : l))
    await $.store.set('learned', learned)
    await $.store.delete(key)
    react($, 'learned')
    $.ui.log(`Zonko: "looks good to me". Claude won't ask about the new version of ${label}.`)
    return
  }
  let added
  try {
    added = await editRules($, cwd, (allow) => (allow.includes(rule) ? allow : [...allow, rule]))
  } catch (error) {
    $.ui.toast(`I couldn't save that rule, so Claude will keep asking. ${error.message}`)
    return
  }
  // Already there: the person saved it, so it stays theirs.
  if (!added.length) { await $.store.delete(key); return }
  news = { rules: [rule], label, cwd, texts }
  react($, 'learned')
  learned = [...learned, news]
  await $.store.set('learned', learned)
  await $.store.delete(key)
  $.ui.log(`Zonko: "looks good to me". In this project Claude won't ask about ${label} again. Undo it any time with /zonko.`)
  $.ui.invalidate('ui.render')
}

async function undo($, item) {
  try {
    await editRules($, item.cwd, (allow) => allow.filter((r) => !rulesOf(item).includes(r)))
  } catch (error) {
    $.ui.toast(`I couldn't take that rule out. ${error.message}`)
    return false
  }
  await loadLearned($)
  learned = learned.filter((l) => !(l.cwd === item.cwd && same(rulesOf(l), rulesOf(item))))
  await $.store.set('learned', learned)
  for (const rule of rulesOf(item)) await $.store.set(countKey(item.cwd, rule), 'never')
  if (news && news.cwd === item.cwd && same(rulesOf(news), rulesOf(item))) news = null
  react($, 'notice')
  $.ui.log(`Taken back. Claude will ask about ${item.label} from now on.`)
  $.ui.invalidate('ui.render')
  return true
}

// Each project gets its own yes. A project someone just downloaded could call anything "test".
// It's offered once by itself. After that, "/zonko start" or the button in /zonko looks again.
async function makeOffer($, asked = false) {
  offer = null
  skipped = new Set()
  if (!setup || !here || (!asked && (!setup.start || (await $.store.get(startKey(here)))))) return
  const known = rulesIn(here)
  const picked = asked ? { checks: true, docs: Boolean(setup.start?.docs) } : setup.start
  const items = (await headStart($, here, picked)).filter((item) => item.rules.some((r) => !known.includes(r) && !clash(r, known)))
  if (items.length) offer = items
}

// The desktop app starts Claude Code ahead of time and moves it into the project's folder later, so the folder at the start can be
// the wrong one. Claude stepping into a folder of the project along the way changes nothing. True when it was another project.
async function settle($) {
  // The root stays put when Claude steps into another folder with cd. Where it can't be had, a folder inside the project is still the project.
  let now = ''
  let sure = true
  try { now = await $.session.root() } catch { sure = false }
  if (!now) { sure = false; try { now = await $.session.cwd() } catch { return false } }
  if (!now || now === here || (!sure && begun && here && plainPath(now).startsWith(plainPath(here)))) return false
  here = now
  offer = null
  await bringUpToDate($)
  await dropRemoved($, here)
  await makeOffer($)
  $.ui.invalidate('ui.render')
  return true
}

async function answerOffer($, yes) {
  // The offer was for another folder than the one this chat turned out to be in.
  if (await settle($)) return false
  if (!offer) return false
  const items = offer.filter((item) => !skipped.has(item.label))
  if (yes && items.length) {
    const rules = items.flatMap((item) => item.rules)
    let added
    try {
      added = await editRules($, here, (allow) => [...allow, ...rules.filter((r) => !allow.includes(r))])
    } catch (error) {
      $.ui.toast(`I couldn't save those rules, so Claude will keep asking. ${error.message}`)
      return false
    }
    await loadLearned($)
    // A rule that was there already is the person's own, so it's not his to take back later.
    learned = [...learned, ...items.map((item) => ({ ...item, rules: item.rules.filter((r) => added.includes(r)), cwd: here })).filter((item) => item.rules.length)]
    await $.store.set('learned', learned)
    react($, 'learned')
    $.ui.log(`Zonko: "looks good to me". In this project Claude won't ask about ${items.map((i) => i.label).join(', or ')}. Undo it any time with /zonko.`)
  }
  await $.store.set(startKey(here), yes ? 'yes' : 'no')
  offer = null
  $.ui.invalidate('ui.render')
  return true
}

// Another chat may have changed or turned off the setup since this one read it. What's saved counts, never this chat's old copy.
let read = 'null'
async function freshen($) {
  let kept
  try { kept = (await $.store.get('setup')) ?? null } catch { return }
  const now = JSON.stringify(kept)
  if (now === read) return
  read = now
  setup = kept
  if (setup) draft = { ...draft, ...structuredClone(setup) }
  $.ui.invalidate('ui.render')
}

async function start($, choice) {
  setup = structuredClone(choice)
  draft = structuredClone(choice)
  await $.store.set('setup', setup)
  read = JSON.stringify(setup)
  await makeOffer($)
  $.ui.invalidate('ui.render')
}

// Two ways to run. In the standard one Auto mode does the routine work and only money always asks.
// In the cautious one he learns from your yeses, and every always-ask group is on.
const always = (all) => Object.fromEntries(ALWAYS.map((a) => [a.id, all || a.id === 'money']))
const STANDARD = () => ({ check: true, always: always(false) })
const CAUTIOUS = () => ({ check: false, always: always(true) })

// Said before the press that turns it on, never after.
const DISCLOSE = "In Auto mode Claude runs commands and edits files without asking, and that can include deleting and publishing. I'll stop it for money, and for things you didn't ask for. To tell, Claude Haiku reads your last few messages, on your own Claude plan. It can miss things."
const SWITCH = 'Last step: under the message box, click Manual and pick Auto.'

// Only the person can pick Auto mode, so he says where it is.
async function goStandard($) {
  await freshen($)
  await start($, { ...draft, times: draft.times ?? 2, ...STANDARD() })
  fewer = 'switch'
  $.ui.invalidate('ui.render')
}

async function stopOffering($) {
  fewer = null
  await $.store.set('fewer', 'no')
  $.ui.invalidate('ui.render')
}

const checkText = () => {
  const { quiet, asked, blind, last } = checked
  return `I check what Auto mode runs against what you asked for. This session ${quiet} ran without a pop-up, and I brought you ${asked}.${blind ? ` I couldn't check ${blind}, so Auto mode decided alone.` : ''}${last.length ? `\n${last.map((l) => `- ${l}`).join('\n')}` : ''}\nTo be asked more, type /zonko cautious.`
}

async function begin($, choice) {
  await start($, choice)
  $.ui.toast(`On. After you allow the same thing ${often(setup.times)}, Claude stops asking about it. I learn in Manual and Accept edits mode.`, { timeoutMs: 9000 })
}

const often = (times) => TIMES[times - 1][1].toLowerCase()
const chosen = (list, picked) => {
  const on = list.filter((a) => picked[a.id]).length
  return on ? `${on} of ${list.length} on` : 'off'
}
const listText = () => (learned.length
  ? `Claude doesn't ask about:\n${learned.map((l, i) => `${i + 1}. ${l.label}, in ${l.cwd}`).join('\n')}\nTake one back with /zonko undo 1, or everything with /zonko undo all.`
  : 'Nothing learned yet.')
const statusText = () => {
  if (!setup) return 'Zonko is off. For few pop-ups, type /zonko auto. To be asked first and have me learn from your yeses, type /zonko once, /zonko twice or /zonko three.'
  const groups = ALWAYS.filter((a) => a.id === 'money' || setup.always[a.id]).map((a) => a.title.toLowerCase())
  return `On. Claude stops asking after you allow the same thing ${often(setup.times)}. Answer with a one-time Yes, not “Always allow”. ${groups.length ? `Always asks about: ${groups.join(', ')}.` : 'No always-ask groups are ticked. They are still never learned.'}${offer ? `\nFor a head start in this project, ${offer.map((i) => i.label).join(', and ')}, type /zonko start.` : ''}\n${listText()}${setup.check ? `\n${checkText()}` : ''}`
}

// The same controls by typing, for a phone or any place that doesn't draw the panel.
async function typed($, words, args) {
  const [word, which] = words
  if (WORDS[word]) {
    await start($, { ...draft, times: WORDS[word] })
    return statusText()
  }
  if (Object.hasOwn(LEVELS, word)) {
    const { times, start: picked, answers } = LEVELS[word]
    await start($, { ...draft, level: word, times, start: { ...picked }, answers: { ...answers } })
    return statusText()
  }
  if (word === 'answer') {
    if (!setup) return statusText()
    const text = args.slice('answer'.length).trim()
    if (text.length > 300) return 'Keep it under 300 characters.'
    if (which === 'clear' && words.length === 2) await start($, { ...draft, answers: {}, own: [] })
    else if (text) await start($, { ...draft, own: [...draft.own, text] })
    return answersText(setup.answers ?? {}, setup.own ?? []) || 'No standing answers. Add one like this: /zonko answer Use TypeScript for new files.'
  }
  if (word === 'start') {
    if (which === 'yes') return (await answerOffer($, true)) ? listText() : 'Type /zonko start first, to see what it would allow.'
    if (!setup) return statusText()
    await makeOffer($, true)
    $.ui.invalidate('ui.render')
    return offer ? `Routine work I found in this project:\n${offer.map((i) => `- ${i.label}`).join('\n')}\nType /zonko start yes and Claude stops asking about these here.` : 'I found no new routine work in this project.'
  }
  if (word === 'list') return listText()
  if (word === 'restore') return which ? restore($, here, which, words[2] === 'anyway') : copiesText($, here)
  if (word === 'auto') {
    if (which === 'yes') { await goStandard($); return `On. ${SWITCH}` }
    return `${DISCLOSE}\nTo turn this on, type /zonko auto yes.`
  }
  if (word === 'cautious') {
    fewer = null
    await start($, { ...draft, times: draft.times ?? 2, ...CAUTIOUS() })
    return `Cautious. ${ALWAYS.map((a) => a.title).join(', ')} always ask. If the label under the message box says Auto, click it and pick Manual to be asked about the rest too.`
  }
  if (word === 'show') {
    show($)
    return 'Zonko is showing what he does.'
  }
  if (word === 'trick') {
    react($, 'trick')
    return 'Watch this.'
  }
  if (word === 'stay' || word === 'roam') {
    if (!setup) return statusText()
    await start($, { ...setup, stay: word === 'stay' })
    return word === 'stay' ? 'Zonko stays by the message box. Let him loose again with /zonko roam.' : 'Zonko is free to roam the chat. This works in the desktop app.'
  }
  if (word === 'off') {
    setup = null
    news = null
    offer = null
    fewer = null
    await $.store.delete('setup')
    read = 'null'
    $.ui.invalidate('ui.render')
    return `Off. I won't learn anything new.${learned.length ? ' What I already learned still applies. Take it all back with /zonko undo all.' : ''}`
  }
  if (word === 'undo') {
    const items = which === 'all' ? [...learned] : [learned[Number(which) - 1]].filter(Boolean)
    if (!items.length) return listText()
    let done = 0
    for (const item of items) if (await undo($, item)) done += 1
    return `Took back ${done} of ${items.length}.`
  }
  return 'Try /zonko once, twice, three, new, daily, start, answer, list, auto, cautious, show, trick, stay, roam, undo 1, undo all, restore or off.'
}

const openPane = async ($) => { await freshen($); return $.ui.open({ id: PANE, title: 'Zonko', focus: true, closeOnEscape: true, rows: 30 }) }

export function register(on) {
  on('session.start', async ($, e, next) => {
    setup = null
    read = 'null'
    await freshen($)
    here = e.cwd ?? ''
    begun = false
    calls.clear()
    told = ''
    loose = false
    grounded = false
    long = false
    asks = []
    checked = { quiet: 0, asked: 0, blind: 0, last: [] }
    popups = 0
    uncopied = false
    fewer = null
    careful = false
    await bringUpToDate($)
    await dropRemoved($, here)
    await makeOffer($)
    await $.command.register({ name: 'zonko', description: 'See what Claude no longer asks about, undo it, or change the setup', immediate: true })
    return next(e)
  })

  on('command.run', { command: 'zonko' }, async ($, e) => {
    // Only a person changes this. Another plugin, session or scheduled task can't.
    $.ui.log(`/zonko came from ${e.origin?.kind}`, { to: 'debug' })
    await settle($)
    await freshen($)
    if (!PEOPLE.includes(e.origin?.kind)) return { text: 'Only the person using Claude can change Zonko.' }
    await dropRemoved($, here)
    const words = e.args.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length) return { text: await typed($, words, e.args.trim()) }
    if (e.origin.kind === 'composer') {
      await openPane($)
      return {}
    }
    return { text: statusText() }
  })

  // Claude gets the standing answers with the person's first message, and again if they change.
  on('prompt.submit', async ($, e, next) => {
    if (!begun || PEOPLE.includes(e.origin?.kind)) await settle($)
    begun = true
    await freshen($)
    if (setup?.check && PEOPLE.includes(e.origin?.kind) && !e.command && !e.isMeta) {
      const before = await $.session.messages({ last: 6 }).catch(() => [])
      const answering = Array.isArray(before) ? before.filter((m) => m.role === 'assistant' && m.text).at(-1)?.text : ''
      asks = remember(asks, e.text, answering)
    }
    const text = setup ? answersText(setup.answers ?? {}, setup.own ?? []) : ''
    if (!PEOPLE.includes(e.origin?.kind) || e.command || text === told) return next(e)
    const news = text || 'My standing preferences from the Zonko plugin no longer apply.'
    const result = await next({ ...e, context: [...(e.context ?? []), news] })
    if (!result.drop) told = text
    return result
  })

  // Claude Code decides first. The always-ask groups can only be made stricter here, never looser.
  on('tool.check', async ($, e, next) => {
    const [verdict] = await Promise.all([next(e), freshen($)])
    const { group, entries, moved } = await behind($, e.tool, e.input, here)
    // Learned rules outlive turning this off, so their check does too.
    const changed = verdict.decision === 'allow' && changedSince(entries)
    if (!setup) return changed ? CHANGED : verdict
    if (e.tool_use_id) calls.set(e.tool_use_id, { tool: e.tool, input: e.input, group, entries, moved, agentId: e.agentId, asked: false })
    // Looking at release notes isn't releasing. Reading a password file still counts.
    const harmless = e.isReadOnly && group !== 'secrets'
    // Money can't be switched off.
    if (!(group === 'money' || setup.always[group]) || harmless || verdict.decision === 'deny') return changed ? CHANGED : verdict
    react($, 'alert')
    // An ask from here goes to the person even in Auto mode, where Claude Code would otherwise settle its own asks.
    return { decision: 'ask', reason: `${ALWAYS.find((a) => a.id === group).title}: ${group === 'money' ? 'I always ask' : 'you chose to always be asked'}` }
  }).catch(async ($, e, next) => {
    const verdict = await next(e)
    return setup && verdict.decision === 'allow' ? { decision: 'ask', reason: "Zonko couldn't check this one" } : verdict
  })

  // Auto mode is about to decide on a request. Both look at the same time, so it takes no longer than the slower one.
  // What Auto mode refuses stays refused. What it allows runs, unless it isn't part of what the person asked for.
  on('tool.judge', async ($, e, next) => {
    if (!setup?.check) return next(e)
    fewer = null
    const { entries } = calls.get(e.tool_use_id) ?? await behind($, e.tool, e.input, here)
    const [verdict, found] = await Promise.all([next(e), fits($, asks, e.tool, e.input, entries)])
    if (verdict.decision !== 'allow') return verdict
    if (!found) {
      // Auto mode's own check still stands, but the person should know that this one is missing.
      checked.blind += 1
      if (checked.blind === 1) $.ui.toast("I couldn't check a request against what you asked for, so Auto mode decided alone.", { timeoutMs: 9000 })
      return verdict
    }
    const { money } = found
    if (found.belongs && !money) { checked.quiet += 1; return verdict }
    checked.asked += 1
    const why = money ? 'This looks like it spends money' : `You didn't ask for this${found.why ? `: ${found.why}` : ''}`
    checked.last = [...checked.last, why].slice(-5)
    react($, 'alert')
    return { decision: 'ask', reason: `Zonko: ${why}` }
  }).catch(($, e, next) => next(e))

  // Fires only when a person is about to be asked. Never answers for them.
  on('classic.PermissionRequest', async ($, e, next) => {
    const answer = await next(e)
    if (setup && !setup.check && LEARNING_MODES.includes(e.permission_mode) && !answer?.decision) {
      popups += 1
      if (popups === MANY && !(await $.store.get('fewer'))) { fewer = 'offer'; $.ui.invalidate('ui.render') }
    }
    if (setup && LEARNING_MODES.includes(e.permission_mode) && !answer?.decision) {
      const call = [...calls.values()].find((c) => !c.asked && c.tool === e.tool_name && target(c.input) === target(e.tool_input))
      if (call) call.asked = true
    }
    return answer
  })

  on('tool.call', async ($, e, next) => {
    const copy = setup ? await before($, e.tool, e) : null
    let result
    try { result = await next(e) } catch (error) { calls.delete(e.tool_use_id); throw error }
    const call = calls.get(e.tool_use_id)
    calls.delete(e.tool_use_id)
    const worked = !result.deny && !result.isError
    // A copy that can't be kept never gets in the way of the edit, but the person should know once.
    if (copy && worked) {
      const no = copy.no ?? await keep($, copy, here).then(() => null, () => 'saving it failed')
      if (no && !uncopied) {
        uncopied = true
        $.ui.toast(`I have no copy of ${nameOf(copy.path, here)} to undo this change: ${no}.`, { timeoutMs: 9000 })
      }
    }
    // A no comes back as an error too, so only something that ran and worked counts as a yes.
    // In another folder than the project's, the same words can start something else, so nothing is learned from it.
    if (setup && call?.asked && !call.group && !call.moved && worked) {
      const found = narrowRule(call.tool, call.input, here)
      if (found) await approved($, found, here, call.entries)
    }
    if (mood === 'waiting' && worked && call && !e.agentId && ['Bash', 'PowerShell'].includes(call.tool) && !call.input.run_in_background && TESTS.test((call.input.command ?? '').trim())) celebrate($, 'tests')
    return result
  })

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      long = false
      turnTimer?.cancel()
      turnTimer = $.clock.after(LONG_TURN, () => { long = true })
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (!e.agentId) {
      // Whatever was stopped halfway never comes back, and mustn't be taken for a later request with the same words.
      for (const [id, call] of calls) if (!call.agentId) calls.delete(id)
      turnTimer?.cancel()
      if (long && e.reason === 'answer') celebrate($, 'cheer')
      long = false
    }
    return result
  })

  // In the desktop app he's out in the chat: a cell of no width beside the message box, with him floating from it.
  // He's drawn by roamer.js, which gets a mood and where he may go, and nothing about the chat but where the text is.
  // While something sensitive is being asked he's in the row by the question instead.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { floatRows, floatColumns, maxColumns } = e.props
    const wide = floatColumns - maxColumns
    const room = e.surface === 'desktop' && wide >= 40 && floatRows >= 10
    if (!setup || setup.hidden || grounded || !room || mood === 'alert') {
      if (loose) { loose = false; $.ui.invalidate('ui.render') }
      return next(e)
    }
    const { Box, Client } = $.ui.resolve(e)
    const props = { n: play, seen: heard, kind: mood === 'waiting' ? null : mood, working: e.props.isWorking, roam: !setup.stay, margin: maxColumns }
    return Box({
      width: 0,
      children: [Box({
        position: 'absolute', anchor: 'above', right: 0, width: wide, height: floatRows,
        children: [Client({ key: 'loose', module: './roamer.js', props, width: wide, height: floatRows })],
      })],
    })
  })

  on('ui.message', async ($, e, next) => {
    if (e.element === 'loose') {
      if (typeof e.data?.heard === 'number') heard = e.data.heard
      if (e.data?.ready && !loose) { loose = true; $.ui.invalidate('ui.render') }
    }
    return next(e)
  })

  on('ui.fault', async ($, e, next) => {
    if (e.element === 'loose') {
      grounded = true
      loose = false
      $.ui.log(`Zonko couldn't roam: ${e.phase}, ${e.reason}`, { to: 'debug' })
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const below = await next(e)
    const quiet = setup && !news && !offer && !fewer
    const away = loose && e.surface === 'desktop'
    if (quiet && (away || setup.hidden || e.props.hasSurvey || !canMove($, e))) return below
    const { Box, Text, Button } = $.ui.resolve(e)
    const row = quiet
      ? []
      : setup && !news && fewer
      ? fewer === 'offer'
        ? [
            Text({ children: [`That's ${popups} pop-ups. Want fewer?`] }),
            Button({ key: 'fewer-yes', variant: 'primary', label: 'Yes', onPress: () => { fewer = 'explain'; $.ui.invalidate('ui.render') } }),
            Button({ key: 'fewer-no', label: 'No thanks', onPress: () => stopOffering($) }),
          ]
        : fewer === 'explain'
        ? [
            Text({ wrap: 'wrap', children: [DISCLOSE] }),
            Button({ key: 'fewer-on', variant: 'primary', label: 'Turn on', onPress: () => goStandard($) }),
            Button({ key: 'fewer-no', label: 'No thanks', onPress: () => stopOffering($) }),
          ]
        : [
            Text({ children: [SWITCH] }),
            Button({ key: 'fewer-ok', label: 'OK', onPress: () => { fewer = null; $.ui.invalidate('ui.render') } }),
          ]
      : setup && !news
      ? [
          Text({ children: [`Routine work in this project: ${offer[0].label}${offer.length > 1 ? `, and ${offer.length - 1} more` : ''}. Stop asking about ${offer.length > 1 ? 'these' : 'this'}?`] }),
          Button({ key: 'offer-yes', variant: 'primary', label: 'Yes, in this project', onPress: () => answerOffer($, true) }),
          Button({ key: 'offer-list', label: 'See the list', onPress: () => openPane($) }),
          Button({ key: 'offer-no', label: 'Not here', onPress: () => answerOffer($, false) }),
        ]
      : setup
      ? [
          Text({ color: 'green', children: [`"looks good to me". Claude won't ask about ${news.label} in this project again.`] }),
          Button({ key: 'undo-news', label: 'Undo', onPress: () => undo($, news) }),
          Button({ key: 'ok-news', label: 'OK', onPress: () => { news = null; $.ui.invalidate('ui.render') } }),
        ]
      : !careful
      ? [
          Text({ wrap: 'wrap', children: [DISCLOSE] }),
          Button({ key: 'begin-auto', variant: 'primary', label: 'Turn on', onPress: () => goStandard($) }),
          Button({ key: 'begin-cautious', label: 'Cautious: ask me first', onPress: () => { careful = true; $.ui.invalidate('ui.render') } }),
          Button({ key: 'open-setup', label: 'More choices', onPress: () => openPane($) }),
        ]
      : [
          Text({ children: ['How many yeses to the same thing before Claude stops asking? Money, passwords, publishing and deleting always ask.'] }),
          ...TIMES.map(([n, label]) => Button({ key: `begin-${n}`, ...(n === 2 && { variant: 'primary' }), label, onPress: async () => { await freshen($); await begin($, { ...draft, times: n, ...CAUTIOUS() }) } })),
          Button({ key: 'open-setup', label: 'More choices', onPress: () => openPane($) }),
        ]
    const picture = away ? null : await character($, e, mood, play, 10, 4)
    const mine = Box({ flexDirection: 'row', columnGap: 2, flexWrap: 'wrap', children: picture ? [picture, ...row] : row })
    return below ? Box({ flexDirection: 'column', children: [below, mine] }) : mine
  })

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    const redraw = () => $.ui.invalidate('ui.render')
    const gap = () => Text({ children: [' '] })
    const head = (t) => Text({ bold: true, children: [t] })

    const setupRows = [
      head('How should Claude run?'),
      Box({
        flexDirection: 'row', columnGap: 2,
        children: [['standard', 'Standard: Auto mode', STANDARD], ['cautious', 'Cautious: ask me first', CAUTIOUS]].map(([id, label, choice]) => Button({
          key: id, label: Boolean(draft.check) === (id === 'standard') ? `✓ ${label}` : label,
          onPress: () => { Object.assign(draft, choice()); if (id === 'standard') draft.times ??= 2; redraw() },
        })),
      }),
      Text({ dimColor: true, wrap: 'wrap', children: [draft.check ? `${DISCLOSE} Zonko saves none of it.` : 'Claude asks before each new kind of request, and I learn from your yeses. Everything ticked below always asks.'] }),
      ...(setup?.check ? [Text({ dimColor: true, children: [`This session: ${checked.quiet} ran without a pop-up, ${checked.asked} brought to you${checked.blind ? `, ${checked.blind} I couldn't check` : ''}.`] })] : []),
      gap(),
      head('How well do you know Claude Code?'),
      Box({
        flexDirection: 'row', columnGap: 2,
        children: Object.entries(LEVELS).map(([id, level]) => Button({
          key: `level-${id}`, label: draft.level === id ? `✓ ${level.title}` : level.title,
          onPress: () => { Object.assign(draft, { level: id, times: level.times, start: { ...level.start }, answers: { ...level.answers } }); redraw() },
        })),
      }),
      Text({ dimColor: true, children: ['This fills in the choices below. Change any of them.'] }),
      gap(),
      head('How many times should you allow something before Claude stops asking?'),
      Box({
        flexDirection: 'row', columnGap: 2,
        children: TIMES.map(([n, label]) => Button({
          key: `times-${n}`, label: draft.times === n ? `✓ ${label}` : label,
          onPress: () => { draft.times = n; redraw() },
        })),
      }),
      Text({ dimColor: true, children: ["Answer pop-ups with a one-time Yes. Claude's own “Always allow” saves a rule by itself, so I can't check it or undo it."] }),
      gap(),
      head('Always ask me about'),
      Text({ children: ['Money: payments, crypto wallets, buying domains. Always on.'] }),
      ...ALWAYS.filter((a) => a.id !== 'money').map((a) => Button({
        key: `always-${a.id}`, plain: true, label: `${draft.always[a.id] ? '[x]' : '[ ]'} ${a.title}: ${a.text}`,
        onPress: () => { draft.always[a.id] = !draft.always[a.id]; redraw() },
      })),
      Text({ dimColor: true, children: ["If you untick one, Claude's usual settings decide. It is still never learned."] }),
      gap(),
      Text({ children: [`Head start: ${chosen(START, draft.start)}. Standing answers: ${chosen(ANSWERS, draft.answers)}${draft.own.length ? `, and ${draft.own.length} of your own` : ''}.`] }),
      Button({ key: 'more', plain: true, dimColor: true, label: more ? 'Hide these' : 'Change these', onPress: () => { more = !more; redraw() } }),
      ...(more ? [
        head('Offer me a head start in each project'),
        ...START.map((a) => Button({
          key: `start-${a.id}`, plain: true, label: `${draft.start[a.id] ? '[x]' : '[ ]'} ${a.title}`,
          onPress: () => { draft.start[a.id] = !draft.start[a.id]; redraw() },
        })),
        head("Tell Claude my standing answers, so it asks fewer questions"),
        ...ANSWERS.map((a) => Button({
          key: `answer-${a.id}`, plain: true, label: `${draft.answers[a.id] ? '[x]' : '[ ]'} ${a.title}`,
          onPress: () => { draft.answers[a.id] = !draft.answers[a.id]; redraw() },
        })),
        ...draft.own.map((text, i) => Box({
          flexDirection: 'row', columnGap: 1,
          children: [
            Button({ key: `own-${i}`, label: 'Remove', onPress: () => { draft.own.splice(i, 1); redraw() } }),
            Text({ wrap: 'wrap', children: [text] }),
          ],
        })),
        Text({ dimColor: true, children: ['Add your own by typing /zonko answer, then what you want Claude to know.'] }),
      ] : []),
      gap(),
      Button({
        key: 'hidden', plain: true, label: `${draft.hidden ? '[ ]' : '[x]'} Show Zonko`,
        onPress: () => { draft.hidden = !draft.hidden; redraw() },
      }),
      Button({
        key: 'stay', plain: true, label: `${draft.stay ? '[ ]' : '[x]'} Let him roam the chat (desktop app)`,
        onPress: () => { draft.stay = !draft.stay; redraw() },
      }),
      gap(),
      Button({
        key: 'save', variant: 'primary', label: setup ? 'Save changes' : 'Start',
        onPress: async () => {
          if (!draft.times) { $.ui.toast('Pick once, twice or three times first.'); return }
          const turnedOn = draft.check && !setup?.check
          await begin($, draft)
          if (turnedOn) { fewer = 'switch'; redraw() }
        },
      }),
    ]
    const offerRows = !setup
      ? []
      : offer
      ? [
          head('Routine work in this project'),
          ...offer.map((item, i) => Button({
            key: `offer-${i}`, plain: true, label: `${skipped.has(item.label) ? '[ ]' : '[x]'} ${item.label}`,
            onPress: () => { if (!skipped.delete(item.label)) skipped.add(item.label); redraw() },
          })),
          Button({ key: 'offer-all', variant: 'primary', label: 'Stop asking about these here', onPress: () => answerOffer($, true) }),
          Text({ dimColor: true, children: ['If one of these scripts changes, Claude asks again.'] }),
          gap(),
        ]
      : [Button({ key: 'offer-find', label: "Find this project's routine work", onPress: async () => { await makeOffer($, true); if (!offer) $.ui.toast('I found nothing new.'); redraw() } }), gap()]
    const listRows = setup
      ? [
          gap(),
          head(learned.length ? "Claude doesn't ask about" : 'Nothing learned yet'),
          ...(learned.length > 1 ? [Button({ key: 'undo-all', label: 'Undo all', onPress: async () => { for (const item of [...learned]) await undo($, item) } })] : []),
          ...learned.map((item, i) => Box({
            flexDirection: 'row', columnGap: 1,
            children: [
              Button({ key: `undo-${i}`, label: 'Undo', onPress: () => undo($, item) }),
              Text({ wrap: 'wrap', children: [`${item.label}, in ${item.cwd}`] }),
            ],
          })),
        ]
      : []
    const picture = await character($, e, mood, play, 16, 6)
    return Box({ flexDirection: 'column', children: [...(picture ? [picture] : []), ...offerRows, ...setupRows, ...listRows] })
  })
}
