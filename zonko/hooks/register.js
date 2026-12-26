import { canMove, character, linePicture } from './character.js'
import { addDone, fits, remember, inBrief, recall, theirs } from './check.js'
import { ALWAYS, clash, narrowRule } from './classify.js'
import { did, isPlan, finishText, leftOut, leftText } from './whole.js'
import { backText, fresh, nextStep, receiptText, saw, TEXTS, undoneText } from './receipt.js'
import { against, letThrough, ruled } from './ruled.js'
import { ABOUT, all, helpedText, moved, OFFER, rememberText, settled, TITLE, WORK } from './work.js'
import { headStart } from './headstart.js'
import { blind, edited, freshProof, ran, sendBack, unproven } from './proof.js'
import { freshRider, inLineOf, off, ride, widthOf } from './rider.js'
import { behind, installs } from './scripts.js'
import { freshStuck, stuck, stuckText } from './stuck.js'
import { before, copiesText, keep, nameOf, restore, undoEdits } from './undo.js'

const PANE = 'zonko'
const TIMES = [[1, 'Once'], [2, 'Twice'], [3, 'Three times']]
const WORDS = { once: 1, twice: 2, three: 3, 1: 1, 2: 2, 3: 3 }
const PEOPLE = ['composer', 'bridge', 'sdk'] // typed on this computer, from a phone or browser, or in the desktop app
const CHANGED = { decision: 'ask', reason: 'This script changed since you allowed it' }
const LEARNING_MODES = ['default', 'acceptEdits']
const MANY = 5 // pop-ups in one session before he offers to cut them

let setup = null // { times, check, tells, always: { money: true, ... }, extras: { stuck, proof, whole }, hidden, stay } once the person has pressed Start. Before 0.17 also start, answers and own
let draft = { times: null, check: false, extras: {}, always: Object.fromEntries(ALWAYS.map((a) => [a.id, true])) }
let learned = [] // [{ rules, label, cwd, texts }], texts being what each script or file said when it was allowed
let here = '' // the project this session is in
let begun = false // whether the person has written, after which the project is settled
let rules = [] // what the person ruled out in this chat, like "don't touch the config"
let undone = null // { names, again } once a button put files back, until Claude has been told
let busy = false // whether Claude is in the middle of a turn
let offer = null // the head start waiting for a yes in this project
let skipped = new Set() // labels in that offer the person has unticked
let news = null // the rule just learned, shown above the prompt until dismissed
let mood = 'waiting' // which movement the character shows: waiting, notice, count, learned, alert, or a trick: cheer, tests, trick
let play = 0 // goes up with each new moment
let rest = null // the timer that takes him back to waiting
const REST_AFTER = 6000
let loose = false // whether he's out in the chat, which the desktop app has room for, instead of in the row above the message box
let grounded = false // his part that runs in the chat failed, so he keeps to the row for the rest of this session
let at = null // where he last sat out there, so he's still there when the app draws him anew
let floats = false // the desktop app has room for him over the chat
let sits = true // he can be drawn by a question the way he's drawn in the chat
let tucked = false // whether he's down from the chat, to sit by the question
let tucking = null
let heard = 0 // the last moment he acted out in the chat
let long = false // whether this turn has gone on long enough to be worth a trick at the end
let turnTimer = null
let tired = false // a trick now and then is fun, one a minute isn't
const LONG_TURN = 60_000
const TIRED_FOR = 180_000
const TESTS = /^(?:cd [^&|;]+ && )?(?:(?:npm|pnpm|yarn|bun)(?: run)? test(?::[\w-]+)?|(?:npx |pnpm |yarn |bunx )?(?:vitest|jest|mocha|ava)|(?:python3? -m |uv run |poetry run )?pytest|(?:cargo|go|dotnet|deno|swift|mix|flutter|dart) test|(?:\.\/)?(?:gradlew|mvnw?|gradle) test|(?:bundle exec )?rspec)(?: [^|;&]*)?(?: 2>&1)?$/
let asks = [] // what the person asked for lately, kept in memory only
const odd = new Map() // tool_use_id -> why it isn't part of what was asked for, until it has run
let extra = [] // what ran without being asked for, shown until the person has seen it
let listed = false // whether all of it is shown, or one line
let done = [] // the last few things that ran, kept in memory only
let checked = { quiet: 0, asked: 0, blind: 0, last: [] } // this session: requests that ran, ones he brought to the person, ones he couldn't check
let log = fresh() // what happened since the person last wrote, in memory only
let acts = [] // what Claude did since the person last wrote, for the look back at the end
let refused = false // the person said no to something in this turn, so of course it isn't done
let turnOf = 0 // goes up with every message, so a late answer isn't shown under the wrong one
let tip = null // { text, kind, label, undo } above the message box: the receipt, and the next step if there is one
let proof = freshProof() // what really ran this session, to hold a "done" against
let seen = freshStuck() // which errors came back since the person last wrote
let helped = { stuck: 0, sent: 0 } // this session: times he stepped in, times he sent Claude back
let holding = null // { id, text } while a question he raised is open: the app's own pop-up doesn't say why
const whys = [] // { id, tool, what, text } for what he stopped, until the person is asked
let better = false // whether the one offer to check the work is showing
const rider = freshRider() // which command's line he's in, and what he does there
const rows = new Map() // tool_use_id -> whether its line is on screen, for the lines the app has drawn
let saved = { rules: [], at: 0 } // the rules saved last, which Claude Code reads about a second later
const READ_AFTER = 1500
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
  // Out in the chat he climbs down first. If that takes too long he's put by the question anyway.
  tucking?.cancel()
  tucked = next === 'alert' && !loose
  if (next === 'alert' && loose) tucking = $.clock.after(1600, () => { tucked = true; $.ui.invalidate('ui.render') })
  rest?.cancel()
  rest = $.clock.after(REST_AFTER, () => {
    if (holding) return
    mood = 'waiting'
    $.ui.invalidate('ui.render')
  })
  $.ui.invalidate('ui.render')
}

// He stopped this one. Once the question is really there he sits by it and says why until it's answered. Until then he stays where
// he is: in Auto mode Claude Code still looks at it first, which takes seconds, and when it says no there's no question at all.
function stopped($, e, text) {
  whys.push({ id: e.tool_use_id, tool: e.tool, what: target(e.input), text })
  if (whys.length > 20) whys.shift()
  const call = calls.get(e.tool_use_id)
  if (call) call.stopped = text
}
function hold($, tool, input) {
  const i = whys.findIndex((w) => w.tool === tool && w.what === target(input))
  if (i < 0) return
  ;[holding] = whys.splice(i, 1)
  try { $.ui.notice(holding.id, `Zonko stopped this one: ${holding.text}`) } catch { /* not every app has room for it */ }
  goInto($, holding.id, 'stop')
  at = null // out in the chat he's gone while a question is open, so he sits by it, and climbs up again after
  if (!visible() || !(floats || rows.get(holding.id))) $.ui.log(`Zonko stopped this one: ${holding.text}`)
  react($, 'alert')
  // The app has already taken away what floated over the chat, so there's no climbing down to wait for.
  tucking?.cancel()
  if (!rider.state) tucked = true
  $.ui.invalidate('ui.render')
}
const SEAT = { columns: 15, rows: 6 } // his place beside a question, in the cells roamer.js counts in
function letGo($, id) {
  const at = whys.findIndex((w) => w.id === id)
  if (at >= 0) whys.splice(at, 1)
  if (!holding || (id && holding.id !== id)) return
  holding = null
  rest?.cancel()
  rest = $.clock.after(REST_AFTER, () => { mood = 'waiting'; $.ui.invalidate('ui.render') })
  $.ui.invalidate('ui.render')
}

// Into the line of a command that's running. The desktop app shows one line for whatever is running, and roamer.js finds it.
// Elsewhere the command's own row is drawn with him in it.
const riding = ($) => ({ after: (ms, f) => $.clock.after(ms, f), redraw: () => $.ui.invalidate('ui.render') })
const visible = () => Boolean(setup && !setup.hidden)
function goInto($, id, state) {
  if (!visible() || setup.stay || !(floats || rows.get(id))) return
  // The question is answered and Claude goes on, so he does too.
  if (state === 'in' && mood === 'alert' && !holding) { rest?.cancel(); tucking?.cancel(); mood = 'waiting'; tucked = false }
  ride(rider, id, state, riding($))
}

// The line of a tool call. He's drawn into it: the goo goes under the words, and he sticks out of the end.
async function inLine($, e, line, id, input) {
  const { Box, Text, Svg } = $.ui.resolve(e)
  if (e.surface === 'desktop' || !Svg || !visible() || rider.id !== id || !rider.state) return line
  const picture = await linePicture($, e, rider.state, widthOf(input, (e.viewport?.columns ?? 100) * 7 - 70), rider.play)
  if (!picture) return line
  return Box({
    flexDirection: 'column',
    children: [
      Box({ position: 'absolute', left: -1, top: -3.4, children: [picture] }),
      Box({ position: 'relative', children: [line] }),
      ...(rider.state === 'stop' && holding ? [Text({ wrap: 'wrap', color: 'yellow', children: [`Zonko stopped this one: ${holding.text}`] })] : []),
    ],
  })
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
  saved = { rules: next.filter((r) => !allow.includes(r)), at: Date.now() }
  return saved.rules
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
  // Up to 0.14 "npm install" was learned without looking at the scripts that run along with it. It asks again once.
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
  // It belongs to the cautious mode. Someone who ticked or unticked it before 0.17 keeps that.
  const auto = setup && (setup.start ?? { checks: !setup.check, docs: !setup.check })
  if (!setup || !here || (!asked && (!(auto.checks || auto.docs) || (await $.store.get(startKey(here)))))) return
  const known = rulesIn(here)
  const picked = asked ? { checks: true, docs: Boolean(auto.docs) } : auto
  const items = (await headStart($, here, picked)).filter((item) => item.rules.some((r) => !known.includes(r) && !clash(r, known)))
  // Docs sites alone aren't worth a question of their own.
  if (items.length && (asked || setup.start || items.some((item) => item.texts))) offer = items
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
  if (fewer === 'quieter' && (setup.tells || !setup.check)) fewer = null
  await makeOffer($)
  $.ui.invalidate('ui.render')
}

// Two ways to run. In the standard one Auto mode does the routine work and only money always asks.
// In the cautious one he learns from your yeses, and every always-ask group is on.
const always = (all) => Object.fromEntries(ALWAYS.map((a) => [a.id, all || a.id === 'money']))
// tells: something they didn't ask for runs, and they're told after. Before 0.13 it popped up first, and people who chose that keep it until they press.
const STANDARD = () => ({ check: true, tells: true, always: always(false) })
const CAUTIOUS = () => ({ check: false, tells: false, always: always(true) })

// Said before the press that turns it on, never after.
const DISCLOSE = "In Auto mode Claude runs commands and edits files without asking, and that can include deleting and publishing. I'll stop it when I see it about to spend money. If a command does something else you didn't ask for, it still runs and I tell you after. I don't check reading files, or edits in your project unless you said not to touch a file. A sent message can't be taken back. To tell, Claude Haiku reads your last few messages and the scripts Claude runs, on your own Claude plan. It can miss things."
const ASKS_FIRST = "Auto mode does the routine work. I stop it for money and for things you didn't ask for. To tell, Claude Haiku reads your last few messages and the scripts Claude runs, on your own Claude plan. It can miss things."
const CHANGE = "New: I can stop Claude only for money. Things you didn't ask for would then run, even deleting or sending, and I'd tell you after. A sent message can't be taken back."
const SWITCH = 'Last step: under the message box, click Manual and pick Auto.'

// Only the person can pick Auto mode, so he says where it is.
async function goStandard($) {
  await freshen($)
  await start($, { ...draft, times: draft.times ?? 2, ...STANDARD() })
  fewer = 'switch'
  await offerWork($)
  $.ui.invalidate('ui.render')
}

// For someone who updated from a version that asked first.
async function goQuieter($, yes) {
  fewer = null
  await $.store.set('tells', yes ? 'yes' : 'no')
  await freshen($)
  if (yes && setup) await start($, { ...setup, tells: true })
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

// Asked once, with what it costs. Whoever has any of it on already gets asked by moved() instead.
async function offerWork($) {
  better = Boolean(setup) && !WORK.some(has) && !(await $.store.get('better'))
}

async function begin($, choice) {
  await start($, choice)
  await offerWork($)
  if (setup.check) { $.ui.toast('Saved. Auto mode does the routine work, and I stop it for money.', { timeoutMs: 9000 }); return }
  $.ui.toast(`On. After you allow the same thing ${often(setup.times)}, Claude stops asking about it. I learn in Manual and Accept edits mode.`, { timeoutMs: 9000 })
}

const often = (times) => TIMES[times - 1][1].toLowerCase()
const listText = () => (learned.length
  ? `Claude doesn't ask about:\n${learned.map((l, i) => `${i + 1}. ${l.label}, in ${l.cwd}`).join('\n')}\nTake one back with /zonko undo 1, or everything with /zonko undo all.`
  : 'Nothing learned yet.')
const statusText = () => {
  if (!setup) return 'Zonko is off. For few pop-ups, type /zonko auto. To be asked first and have me learn from your yeses, type /zonko once, /zonko twice or /zonko three.'
  const groups = ALWAYS.filter((a) => a.id === 'money' || setup.always[a.id]).map((a) => a.title.toLowerCase())
  return `${setup.check ? `On. Auto mode does the routine work. ${setup.tells ? "I stop it for money, and tell you after if it did something you didn't ask for." : "I stop it for money and for things you didn't ask for."} In Manual, Claude stops asking after you allow the same thing ${often(setup.times)}.` : `On. Claude stops asking after you allow the same thing ${often(setup.times)}. Answer with a one-time Yes, not “Always allow”.`} ${groups.length ? `Always asks about: ${groups.join(', ')}.` : 'No always-ask groups are ticked. They are still never learned.'} ${TITLE} is ${workState()}.${offer ? `\nFor a head start in this project, ${offer.map((i) => i.label).join(', and ')}, type /zonko start.` : ''}\n${listText()}${setup.check ? `\n${checkText()}` : ''}${helpedText(helped) ? `\nThis session I ${helpedText(helped)}.` : ''}`
}

// The same controls by typing, for a phone or any place that doesn't draw the panel.
async function typed($, words, args) {
  const [word, which] = words
  if (WORDS[word]) {
    await start($, { ...draft, times: WORDS[word] })
    return statusText()
  }
  if (word === 'daily' || word === 'new') return 'That question is gone. Pick /zonko auto for few pop-ups, or /zonko once, twice or three to be asked first.'
  if (word === 'answer') return 'Standing answers are gone from Zonko. Tell Claude to remember it instead, like this: remember that I want TypeScript for new files.'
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
  if (word === 'check' || word === 'extras') {
    if (!setup) return statusText()
    if (which === 'on' || which === 'off') {
      await $.store.set('better', which === 'on' ? 'yes' : 'no')
      better = false
      await start($, { ...setup, extras: { ...setup.extras, ...all(which === 'on') }, kept: undefined })
      return `${TITLE} is ${which}.`
    }
    return `${TITLE} is ${workState()}. ${OFFER}\nTurn it on with /zonko check on, or off with /zonko check off.`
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
    const auto = setup?.check
    setup = null
    news = null
    offer = null
    fewer = null
    tip = null
    better = false
    extra = []
    rules = []
    await $.store.delete('setup')
    read = 'null'
    $.ui.invalidate('ui.render')
    return `Off. I no longer check, ask or learn anything.${auto ? ' Auto mode is still on: to be asked again, click Auto under the message box and pick Manual.' : ''}${learned.length ? ' What I already learned still applies. Take it all back with /zonko undo all.' : ''}`
  }
  if (word === 'undo' && which === 'job') {
    if (!undoable()) return 'There are no file edits from a last job to undo in this chat. /zonko restore lists older copies.'
    await undoJob($)
    return tip?.text ?? 'Done.'
  }
  if (word === 'undo') {
    const items = which === 'all' ? [...learned] : [learned[Number(which) - 1]].filter(Boolean)
    if (!items.length) return listText()
    let done = 0
    for (const item of items) if (await undo($, item)) done += 1
    return `Took back ${done} of ${items.length}.`
  }
  return 'Try /zonko auto, cautious, once, twice, three, check, start, list, undo job, undo 1, undo all, stay, roam, show, trick or off.'
}

const has = (id) => Boolean(setup?.extras?.[id])
const workState = () => { const on = WORK.filter(has).length; return on === WORK.length ? 'on' : on ? 'partly on' : 'off' }

// A new job starts with the person's next message, or with a button that stands for one.
function newJob() {
  acts = []
  refused = false
  extra = []
  turnOf += 1
  tip = null
  if (!busy) log = fresh(log.dirty)
}

// Sent when the person presses a button, so it's their word.
async function tell($, text) {
  newJob()
  $.ui.invalidate('ui.render')
  asks = remember(asks, text)
  const { say, names } = withUndone(text)
  await $.prompt.submit({ text: say })
  if (undone?.names === names) undone = null
}
const withUndone = (text) => ({ say: undone ? `${undoneText(undone.names, undone.again)}\n\n${text}` : text, names: undone?.names })

const undoable = () => log.edits.some((x) => x.id)

// Puts the last job's file edits back, or Claude's version again. Another press turns it around.
async function undoJob($) {
  const { edits, again } = log
  log.again = !again
  log.edits = []
  const { done: names, left, back } = await undoEdits($, here, edits)
  log.edits = back
  log.files.clear()
  for (const { path } of back) edited(proof, path)
  if (names.length) undone = undone && undone.again !== again ? null : { names, again }
  tip = { text: backText({ done: names, left }, again), undo: back.length ? (again ? 'Undo again' : "Bring Claude's edits back") : '' }
  react($, 'notice')
}

async function hasTests($) {
  try { const { test } = JSON.parse(await $.fs.read('package.json')).scripts ?? {}; return Boolean(test) && !/no test specified/.test(test) } catch { return false }
}

const SHELLS = ['Bash', 'PowerShell']
const OUTSIDE = /^mcp__.*(?:run|exec|test|build|browser|shell|command|terminal|navigate|click|preview|script)|^(?:Skill|Workflow)$/i

// What he takes from one finished call. Whatever goes wrong here, Claude gets the result as it was.
async function follow($, e, result) {
  if (!setup || result.deny) return result
  const worked = !result.isError
  const no = /doesn't want to (?:proceed|take)|interrupted by user/i.test(result.text ?? '')
  if (no) refused = true
  if (has('whole')) acts = did(acts, e.tool, e, worked)
  const command = SHELLS.includes(e.tool) ? String(e.command ?? '') : ''
  if (['Edit', 'Write', 'NotebookEdit'].includes(e.tool)) { if (worked) edited(proof, String(e.file_path ?? e.notebook_path ?? '')) }
  else if (command) ran(proof, command, result.text, worked, Boolean(e.run_in_background || result.result?.backgroundTaskId))
  else if (OUTSIDE.test(e.tool)) blind(proof)

  if (has('stuck') && !no) {
    const n = stuck(seen, e.agentId ?? '', { tool: e.tool, what: String(target(e)), text: result.text, worked })
    if (n) {
      helped.stuck += 1
      react($, 'notice')
      return { ...result, context: [...(result.context ?? []), stuckText(n)] }
    }
  }

  return result
}

async function answerBetter($, yes) {
  better = false
  await $.store.set('better', yes ? 'yes' : 'no')
  await freshen($)
  if (yes && setup) await start($, { ...setup, extras: { ...setup.extras, ...all(true) } })
  $.ui.invalidate('ui.render')
}

// Haiku takes a second or two. Claude is done by then, so nobody waits, and an answer that comes after the next message is dropped.
async function lookBack($, e) {
  if (refused) return
  const mine = turnOf
  const missing = await leftOut($, asks, acts, e.answer)
  if (mine !== turnOf || !missing?.length || !has('whole')) return
  tip = { text: [tip?.text, leftText(missing)].filter(Boolean).join(' '), kind: 'whole', label: 'Ask Claude to finish', say: finishText(missing), undo: tip?.undo }
  react($, 'notice')
  $.ui.invalidate('ui.render')
}

// The receipt. Shown once: a turn that added nothing doesn't bring it back after an OK.
async function afterTurn($, e) {
  if (e.reason === 'answer' && !better) await offerWork($)
  const text = receiptText(log, e.durationMs, (path) => nameOf(path, here))
  const now = `${log.ran}|${log.edits.length}|${log.files.size}|${log.tests}`
  if (!text || now === log.shown) return
  log.shown = now
  const step = nextStep(log, await hasTests($))
  tip = { text, kind: step?.kind, label: step?.label, say: TEXTS[step?.kind], undo: undoable() ? 'Undo the file edits' : '' }
  $.ui.invalidate('ui.render')
}

// For someone who updated: what they had on that is different now.
async function answerMoved($, id, yes) {
  await freshen($)
  if (!setup) return
  const text = id === 'answers' && yes ? rememberText(setup) : ''
  if (id === 'work') await $.store.set('better', yes ? 'yes' : 'no')
  await start($, settled(setup, id, yes))
  if (text) await tell($, text)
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
    rules = []
    undone = null
    busy = false
    loose = false
    grounded = false
    long = false
    asks = []
    acts = []
    refused = false
    turnOf += 1
    done = []
    odd.clear()
    extra = []
    checked = { quiet: 0, asked: 0, blind: 0, last: [] }
    popups = 0
    uncopied = false
    log = fresh()
    proof = freshProof()
    seen = freshStuck()
    helped = { stuck: 0, sent: 0 }
    better = false
    holding = null
    whys.length = 0
    off(rider)
    rows.clear()
    tip = null
    fewer = null
    careful = false
    await bringUpToDate($)
    await dropRemoved($, here)
    if (setup?.check && !setup.tells && !(await $.store.get('tells'))) fewer = 'quieter'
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

  on('prompt.submit', async ($, e, next) => {
    if (!begun || PEOPLE.includes(e.origin?.kind)) await settle($)
    begun = true
    await freshen($)
    if (PEOPLE.includes(e.origin?.kind)) {
      newJob()
      seen = freshStuck()
      proof.sent = 0
      letGo($)
    }
    if (setup && PEOPLE.includes(e.origin?.kind) && !e.command && !e.isMeta) {
      // An older chat that's opened again, or an update of this plugin: he doesn't know what was asked before, and "do it all again" would mean nothing.
      const fresh = !asks.length
      const before = await $.session.messages({ last: fresh ? 400 : 6 }).catch(() => [])
      if (fresh && Array.isArray(before)) {
        asks = recall(before, e.text)
        try { rules = theirs(before).reduce(ruled, rules) } catch { /* the message goes on either way */ }
      }
      try { rules = ruled(rules, e.text) } catch { /* the same */ }
      const answering = Array.isArray(before) ? before.filter((m) => m.role === 'assistant' && m.text).at(-1)?.text : ''
      asks = remember(asks, e.text, answering)
    }
    if (!undone || !PEOPLE.includes(e.origin?.kind) || e.command) return next(e)
    const told = undone
    const result = await next({ ...e, context: [...(e.context ?? []), undoneText(told.names, told.again)] })
    if (!result.drop && undone === told) undone = null
    return result
  })

  // Claude Code decides first. The always-ask groups can only be made stricter here, never looser.
  on('tool.check', async ($, e, next) => {
    // A request that comes right behind the yes that taught it would be asked once more. Give Claude Code time to read the new rule.
    const left = saved.at + READ_AFTER - Date.now()
    if (left > 0 && saved.rules.includes(narrowRule(e.tool, e.input, here)?.rule)) await new Promise((done) => $.clock.after(left, done))
    const [verdict] = await Promise.all([next(e), freshen($)])
    const { group, entries, texts, where, moved } = await behind($, e.tool, e.input, here)
    // Learned rules outlive turning this off, so their check does too.
    const changed = verdict.decision === 'allow' && changedSince(entries)
    if (!setup) return changed ? CHANGED : verdict
    if (e.tool_use_id) calls.set(e.tool_use_id, { tool: e.tool, input: e.input, group, entries, texts, moved, agentId: e.agentId, asked: false })
    // He goes in for what he looks at: not for reading and listing, which are over at once.
    if (!e.isReadOnly && e.tool_use_id && !isPlan(e.tool)) goInto($, e.tool_use_id, 'in')
    // Looking at release notes isn't releasing. Reading a password file still counts.
    const harmless = e.isReadOnly && group !== 'secrets'
    // Money can't be switched off.
    if (!(group === 'money' || setup.always[group]) || harmless || verdict.decision === 'deny') {
      const file = ['Edit', 'Write', 'NotebookEdit'].includes(e.tool) && verdict.decision !== 'deny' ? String(e.input?.file_path ?? e.input?.notebook_path ?? '') : ''
      const found = file && rules.length ? against(rules, file, here) : null
      if (!found) return changed ? CHANGED : verdict
      const call = calls.get(e.tool_use_id)
      if (call) Object.assign(call, { rule: found.rule, file, said: found.text })
      stopped($, e, `you said ${found.text}.`)
      return { decision: 'ask', reason: `Zonko: You said ${found.text}` }
    }
    const why = `${group === 'money' ? `${where ? `${where.split(/[\\/]/).pop()} looks like it spends money` : 'this looks like it spends money'}` : 'you chose to be asked'}`
    stopped($, e, group === 'money' ? `${why}.` : `${ALWAYS.find((a) => a.id === group).title}: ${why}.`)
    // An ask from here goes to the person even in Auto mode, where Claude Code would otherwise settle its own asks.
    return { decision: 'ask', reason: `${ALWAYS.find((a) => a.id === group).title}: ${why}` }
  }).catch(async ($, e, next) => {
    const verdict = await next(e)
    return setup && verdict.decision === 'allow' ? { decision: 'ask', reason: "Zonko couldn't check this one" } : verdict
  })

  // Auto mode is about to decide on a request. Both look at the same time, so it takes no longer than the slower one.
  // What Auto mode refuses stays refused. What it allows runs, unless it spends money. Anything else that isn't part
  // of what the person asked for is told to them once it has run.
  on('tool.judge', async ($, e, next) => {
    if (!setup?.check) {
      const verdict = await next(e), text = calls.get(e.tool_use_id)?.stopped
      return text && verdict.decision === 'allow' ? { decision: 'ask', reason: `Zonko: ${text}` } : verdict
    }
    if (fewer !== 'quieter') fewer = null
    const { texts } = calls.get(e.tool_use_id) ?? await behind($, e.tool, e.input, here)
    const [verdict, found] = await Promise.all([next(e), fits($, asks, e.tool, e.input, texts, done)])
    if (verdict.decision !== 'allow') return verdict
    const held = calls.get(e.tool_use_id)?.stopped
    if (held) return { decision: 'ask', reason: `Zonko: ${held}` }
    if (!found) {
      // Auto mode's own check still stands, but the person should know that this one is missing.
      checked.blind += 1
      if (checked.blind === 1) $.ui.toast("I couldn't check a request against what you asked for, so Auto mode decided alone.", { timeoutMs: 9000 })
      return verdict
    }
    const { money } = found
    if (found.belongs && !money) { checked.quiet += 1; return verdict }
    if (money) {
      checked.asked += 1
      checked.last = [...checked.last, 'Asked you: it looked like it spends money'].slice(-5)
      stopped($, e, 'this looks like it spends money.')
      return { decision: 'ask', reason: 'Zonko: this looks like it spends money' }
    }
    const why = found.why || 'something outside what you asked for'
    if (!setup.tells) {
      checked.asked += 1
      checked.last = [...checked.last, `Asked you: you didn't ask for this: ${why}`].slice(-5)
      stopped($, e, `you didn't ask for this: ${why}.`)
      return { decision: 'ask', reason: `Zonko: You didn't ask for this: ${why}` }
    }
    checked.quiet += 1
    odd.set(e.tool_use_id, why)
    return verdict
  }).catch(($, e, next) => next(e))

  // Fires only when a person is about to be asked. Never answers for them.
  on('classic.PermissionRequest', async ($, e, next) => {
    const answer = await next(e)
    if (setup && !answer?.decision) {
      hold($, e.tool_name, e.tool_input)
      const call = [...calls.values()].find((c) => !c.shown && c.tool === e.tool_name && target(c.input) === target(e.tool_input))
      if (call) call.shown = true
    }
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
    letGo($, e.tool_use_id)
    if (rider.id === e.tool_use_id || rider.next?.id === e.tool_use_id) goInto($, e.tool_use_id, result.deny || result.isError ? 'out' : 'ok')
    const call = calls.get(e.tool_use_id)
    calls.delete(e.tool_use_id)
    const worked = !result.deny && !result.isError
    if (setup && call) saw(log, { tool: call.tool, what: String(target(call.input)), worked, isTest: ['Bash', 'PowerShell'].includes(call.tool) && TESTS.test(String(call.input.command ?? '').trim()) })
    // Auto mode refused it before the person was asked. Without a word from him nobody would know that he had stopped it too.
    if (call?.rule && !worked && !call.shown) {
      $.ui.toast(`You said ${call.said}, so I stopped Claude from changing ${nameOf(call.file, here)}. Nothing was changed.`, { timeoutMs: 9000 })
      react($, 'notice')
    }
    // Allowed at the pop-up, so this file is fine from now on.
    if (call?.rule && worked) rules = letThrough(rules, call.rule, call.file)
    if (odd.has(e.tool_use_id)) {
      const why = odd.get(e.tool_use_id)
      odd.delete(e.tool_use_id)
      // Said once it has really run, and only then.
      if (setup?.check && !result.deny) {
        extra = [...extra, `${inBrief(why)}${worked ? '.' : ", but it didn't finish."}`].slice(-20)
        if (extra.length === 1) listed = false
        checked.last = [...checked.last, `${worked ? 'Ran' : 'Started'}, though you didn't ask for it: ${why}`].slice(-5)
        react($, 'notice')
      }
    }
    if (setup?.check && worked && call) done = addDone(done, call.tool, target(call.input))
    // A copy that can't be kept never gets in the way of the edit, but the person should know once.
    if (copy && worked) {
      let id = null
      const no = copy.no ?? await keep($, copy, here).then((made) => { id = made; return null }, () => 'saving it failed')
      if (log.again) Object.assign(log, { edits: [], again: false }) // new work after an undo
      if (id || no) log.edits.push({ path: copy.path, id })
      if (no && !uncopied) {
        uncopied = true
        $.ui.toast(`I have no copy of ${nameOf(copy.path, here)} to undo this change: ${no}.`, { timeoutMs: 9000 })
      }
    }
    // A no comes back as an error too, so only something that ran and worked counts as a yes.
    // In another folder than the project's, the same words can start something else, so nothing is learned from it.
    if (setup && call?.asked && !call.group && !call.rule && !call.moved && worked) {
      const found = narrowRule(call.tool, call.input, here)
      if (found) await approved($, found, here, call.entries)
    }
    if (mood === 'waiting' && worked && call && !e.agentId && ['Bash', 'PowerShell'].includes(call.tool) && !call.input.run_in_background && TESTS.test((call.input.command ?? '').trim())) celebrate($, 'tests')
    return follow($, e, result).catch(() => result)
  })

  // Claude is about to stop. If it says something passed and the list says otherwise, it goes back to look, once for each message.
  on('classic.Stop', async ($, e, next) => {
    const answer = await next(e)
    if (!has('proof') || proof.sent || answer?.block || e.stop_hook_active || e.background_tasks?.length) return answer
    const found = unproven(proof, e.last_assistant_message)
    if (!found) return answer
    proof.sent = 1
    helped.sent += 1
    react($, 'notice')
    $.ui.toast(`Claude said it passed, but ${found.fact}. I sent it back to check.`, { timeoutMs: 9000 })
    return { ...answer, block: sendBack(found) }
  }).catch(($, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      busy = true
      long = false
      turnTimer?.cancel()
      turnTimer = $.clock.after(LONG_TURN, () => { long = true })
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (!e.agentId) {
      busy = false
      // Whatever was stopped halfway never comes back, and mustn't be taken for a later request with the same words.
      for (const [id, call] of calls) if (!call.agentId) calls.delete(id)
      letGo($)
      if (['in', 'stop'].includes(rider.state)) { off(rider); $.ui.invalidate('ui.render') }
      turnTimer?.cancel()
      if (long && e.reason === 'answer') celebrate($, 'cheer')
      long = false
      if (setup) await afterTurn($, e)
      if (has('whole') && e.reason === 'answer') lookBack($, e).catch(() => {})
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
    floats = room && !grounded
    if (!setup || setup.hidden || !floats || (mood === 'alert' && tucked && !rider.state)) {
      at = null
      if (loose) { loose = false; $.ui.invalidate('ui.render') }
      return next(e)
    }
    // floatRows can come from before the chat was laid out, and was 14 in a tall window once. So he asks for the whole window:
    // roamer.js is told where the app cuts him off, and keeps below that.
    const height = Math.max(floatRows, Math.floor(e.viewport?.rows ?? 0))
    const { Box, Client } = $.ui.resolve(e)
    const props = { n: play, seen: heard, kind: ['waiting', 'alert'].includes(mood) ? null : mood, tuck: Boolean(holding) || (mood === 'alert' && !rider.state), line: ['in', 'ok', 'out'].includes(rider.state) ? { state: rider.state, play: rider.play, words: inLineOf(calls.get(rider.id)) } : null, at, working: e.props.isWorking, roam: !setup.stay, margin: maxColumns }
    return Box({
      width: 0,
      children: [Box({
        position: 'absolute', anchor: 'above', right: 0, width: wide, height,
        children: [Client({ key: 'loose', module: './roamer.js', props, width: wide, height })],
      })],
    })
  })

  on('ui.message', async ($, e, next) => {
    if (e.element === 'loose') {
      if (typeof e.data?.heard === 'number') heard = e.data.heard
      if (Number.isFinite(e.data?.at?.x) && Number.isFinite(e.data.at.up)) at = { x: e.data.at.x, up: e.data.at.up }
      if (e.data?.gone && mood === 'alert' && !tucked) { tucked = true; $.ui.invalidate('ui.render') }
      if (e.data?.ready && !loose) { loose = true; $.ui.invalidate('ui.render') }
    }
    return next(e)
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const { tool_use_id: id, input, onScreen } = e.props
    rows.set(id, onScreen !== null)
    if (rows.size > 200) rows.delete(rows.keys().next().value)
    return inLine($, e, await next(e), id, input)
  })
  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    for (const call of e.props.calls) if (call.tool_use_id) rows.set(call.tool_use_id, e.props.onScreen !== null)
    const line = await next(e)
    return e.props.calls.some((c) => c.tool_use_id === rider.id) ? inLine($, e, line, rider.id, null) : line
  })

  on('ui.fault', async ($, e, next) => {
    if (e.element === 'sit') { sits = false; $.ui.invalidate('ui.render') }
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
    let change = null
    const quiet = setup && !holding && !news && !offer && !fewer && !extra.length && !tip && !better && !(change = moved(setup))
    // Wherever he is in a command's line, he isn't here as well.
    // In the desktop app that goes for the moment he climbs back out too: an empty place for him pushed the chat up.
    const away = !(holding && e.surface === 'desktop') && (((loose || floats) && e.surface === 'desktop') || Boolean(rider.state))
    if (quiet && (away || setup.hidden || e.props.hasSurvey || !canMove($, e))) return below
    const { Box, Text, Button } = $.ui.resolve(e)
    const row = quiet
      ? []
      : setup && holding
      ? [Text({ wrap: 'wrap', color: 'yellow', children: [`I stopped this one: ${holding.text}`] })]
      : setup && !news && extra.length
      ? [
          Text({ wrap: 'wrap', children: [listed ? `You didn't ask for: ${extra.join(' ')}` : `${extra.length > 1 ? `${extra.length} things you didn't ask for, last` : "You didn't ask for this"}: ${extra.at(-1)}`] }),
          ...(extra.length > 1 && !listed ? [Button({ key: 'extra-all', label: 'See all', onPress: () => { listed = true; $.ui.invalidate('ui.render') } })] : []),
          Button({ key: 'extra-ok', label: 'OK', onPress: () => { extra = []; $.ui.invalidate('ui.render') } }),
        ]
      : setup && !news && fewer
      ? fewer === 'offer'
        ? [
            Text({ children: [`That's ${popups} pop-ups. Want fewer?`] }),
            Button({ key: 'fewer-yes', variant: 'primary', label: 'Yes', onPress: () => { fewer = 'explain'; $.ui.invalidate('ui.render') } }),
            Button({ key: 'fewer-no', label: 'No thanks', onPress: () => stopOffering($) }),
          ]
        : fewer === 'quieter'
        ? [
            Text({ wrap: 'wrap', children: [CHANGE] }),
            Button({ key: 'quieter-yes', label: 'Only stop for money', onPress: () => goQuieter($, true) }),
            Button({ key: 'quieter-no', variant: 'primary', label: 'Keep asking me first', onPress: () => goQuieter($, false) }),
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
      : setup && !news && tip
      ? [
          Text({ wrap: 'wrap', children: [tip.text] }),
          ...(tip.kind ? [Button({ key: 'tip-go', variant: 'primary', label: tip.label, onPress: () => tell($, tip.say) })] : []),
          ...(tip.undo ? [Button({ key: 'tip-undo', label: tip.undo, onPress: () => undoJob($) })] : []),
          Button({ key: 'tip-ok', label: 'OK', onPress: () => { tip = null; $.ui.invalidate('ui.render') } }),
        ]
      : setup && !news && !offer && !better
      ? [
          Text({ wrap: 'wrap', children: [(change ??= moved(setup)).text] }),
          ...(change.yes ? [Button({ key: 'moved-yes', variant: 'primary', label: change.yes, onPress: () => answerMoved($, change.id, true) })] : []),
          Button({ key: 'moved-no', label: change.no, onPress: () => answerMoved($, change.id, false) }),
        ]
      : setup && !news && !offer
      ? [
          Text({ wrap: 'wrap', children: [OFFER] }),
          Button({ key: 'better-yes', variant: 'primary', label: 'Turn on', onPress: () => answerBetter($, true) }),
          Button({ key: 'better-no', label: 'No thanks', onPress: () => answerBetter($, false) }),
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
    if (setup && holding && e.surface === 'desktop' && sits) {
      // Beside the question, drawn like he is in the chat: a picture file came out blank here in the real app.
      const { Client } = $.ui.resolve(e)
      const beside = Box({ flexDirection: 'row', columnGap: 2, alignItems: 'center', children: [
        Box({ mono: true, width: SEAT.columns, height: SEAT.rows, flexShrink: 0, children: [Client({ key: 'sit', module: './roamer.js', props: { sit: true }, width: SEAT.columns, height: SEAT.rows })] }),
        Box({ flexDirection: 'column', flexShrink: 1, children: [...row, Text({ wrap: 'wrap', children: ['It only runs if you allow it.'] })] }),
      ] })
      return below ? Box({ flexDirection: 'column', children: [below, beside] }) : beside
    }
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
          key: id, label: (id === 'standard' ? draft.check && draft.tells : !draft.check) ? `✓ ${label}` : label,
          onPress: () => { Object.assign(draft, choice()); if (id === 'standard') draft.times ??= 2; redraw() },
        })),
      }),
      Text({ dimColor: true, wrap: 'wrap', children: [draft.check ? `${draft.tells ? DISCLOSE : `${ASKS_FIRST} Press Standard to be stopped only for money.`} Zonko saves none of it.` : 'Claude asks before each new kind of request, and I learn from your yeses. Everything ticked below always asks.'] }),
      ...(setup?.check ? [Text({ dimColor: true, children: [`This session: ${checked.quiet} ran without a pop-up, ${checked.asked} brought to you${checked.blind ? `, ${checked.blind} I couldn't check` : ''}.`] })] : []),
      gap(),
      ...(draft.check ? [] : [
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
      ]),
      head('Always ask me about'),
      Text({ children: ['Money: payments, orders, crypto, buying domains, renting servers. Always on.'] }),
      ...ALWAYS.filter((a) => a.id !== 'money').map((a) => Button({
        key: `always-${a.id}`, plain: true, label: `${draft.always[a.id] ? '[x]' : '[ ]'} ${a.title}: ${a.text}`,
        onPress: () => { draft.always[a.id] = !draft.always[a.id]; redraw() },
      })),
      Text({ dimColor: true, children: ["If you untick one, Claude's usual settings decide. It is still never learned."] }),
      gap(),
      Button({
        key: 'work', plain: true, label: `${WORK.every((id) => draft.extras?.[id]) ? '[x]' : WORK.some((id) => draft.extras?.[id]) ? '[-]' : '[ ]'} ${TITLE}: ${ABOUT}`,
        onPress: () => { draft.extras = { ...draft.extras, ...all(!WORK.every((id) => draft.extras?.[id])) }; redraw() },
      }),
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
          await $.store.set('better', WORK.some((id) => draft.extras?.[id]) ? 'yes' : 'no') // the switch was right there
          await begin($, draft)
          if (turnedOn) { fewer = 'switch'; redraw() }
        },
      }),
    ]
    const offerRows = !setup || (setup.check && !offer)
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
