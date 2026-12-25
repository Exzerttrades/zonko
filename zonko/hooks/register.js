import { ANSWERS, answersText } from './answers.js'
import { canMove, character } from './character.js'
import { ALWAYS, clash, narrowRule } from './classify.js'
import { headStart, START } from './headstart.js'
import { behind } from './scripts.js'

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

let setup = null // { level, times, always: { money: true, ... }, start: { checks, docs }, answers: { small: true, ... }, own: [text] } once the person has pressed Start
let draft = { level: null, times: null, start: { ...LEVELS.new.start }, answers: {}, own: [], always: Object.fromEntries(ALWAYS.map((a) => [a.id, true])) }
let learned = [] // [{ rules, label, cwd, texts }], texts being what each script or file said when it was allowed
let here = '' // the project this session is in
let told = '' // the standing answers Claude was last given in this session
let more = false // whether setup shows the head start and standing answers
let offer = null // the head start waiting for a yes in this project
let skipped = new Set() // labels in that offer the person has unticked
let news = null // the rule just learned, shown above the prompt until dismissed
let mood = 'waiting' // which movement the character shows: waiting, notice, count, learned or alert
let play = 0 // goes up with each new moment
let rest = null // the timer that takes him back to waiting
const REST_AFTER = 6000
const calls = new Map() // tool_use_id -> { tool, input, group, entries, asked, cwd }

const target = (input) => input?.command ?? input?.file_path ?? input?.notebook_path ?? input?.url ?? input?.query ?? JSON.stringify(input)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const rulesOf = (item) => item.rules ?? [item.rule] // version 0.3 saved one rule per item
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

// "/zonko show" plays each movement in turn.
function show($, [next, ...later] = ['notice', 'count', 'learned', 'alert']) {
  react($, next)
  if (later.length) $.clock.after(3000, () => show($, later))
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
  if (same(allow, next)) return
  const permissions = { ...settings.permissions, allow: next }
  if (!next.length) delete permissions.allow
  const result = { ...settings, permissions }
  if (!Object.keys(permissions).length) delete result.permissions
  await $.fs.write(path, `${JSON.stringify(result, null, 2)}\n`)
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
  try {
    await editRules($, cwd, (allow) => (allow.includes(rule) ? allow : [...allow, rule]))
  } catch (error) {
    $.ui.toast(`I couldn't save that rule, so Claude will keep asking. ${error.message}`)
    return
  }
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

async function answerOffer($, yes) {
  if (!offer) return false
  const items = offer.filter((item) => !skipped.has(item.label))
  if (yes && items.length) {
    const rules = items.flatMap((item) => item.rules)
    try {
      await editRules($, here, (allow) => [...allow, ...rules.filter((r) => !allow.includes(r))])
    } catch (error) {
      $.ui.toast(`I couldn't save those rules, so Claude will keep asking. ${error.message}`)
      return false
    }
    await loadLearned($)
    learned = [...learned, ...items.map((item) => ({ ...item, cwd: here }))]
    await $.store.set('learned', learned)
    react($, 'learned')
    $.ui.log(`Zonko: "looks good to me". In this project Claude won't ask about ${items.map((i) => i.label).join(', or ')}. Undo it any time with /zonko.`)
  }
  await $.store.set(startKey(here), yes ? 'yes' : 'no')
  offer = null
  $.ui.invalidate('ui.render')
  return true
}

async function start($, choice) {
  setup = structuredClone(choice)
  draft = structuredClone(choice)
  await $.store.set('setup', setup)
  await makeOffer($)
  $.ui.invalidate('ui.render')
}

async function begin($, choice) {
  await start($, choice)
  $.ui.toast(`On. After you allow the same thing ${often(setup.times)}, Claude stops asking about it. Use Manual or Accept edits mode, because Auto rarely asks.`, { timeoutMs: 9000 })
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
  if (!setup) return 'Zonko is off. How many times should you allow something before Claude stops asking? Type /zonko once, /zonko twice or /zonko three. If you use Claude Code most days, type /zonko daily.'
  const groups = ALWAYS.filter((a) => setup.always[a.id]).map((a) => a.title.toLowerCase())
  return `On. Claude stops asking after you allow the same thing ${often(setup.times)}. Answer with a one-time Yes, not “Always allow”. ${groups.length ? `Always asks about: ${groups.join(', ')}.` : 'No always-ask groups are ticked. They are still never learned.'}${offer ? `\nFor a head start in this project, ${offer.map((i) => i.label).join(', and ')}, type /zonko start.` : ''}\n${listText()}`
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
  if (word === 'show') {
    show($)
    return 'Zonko is showing what he does.'
  }
  if (word === 'off') {
    setup = null
    news = null
    offer = null
    await $.store.delete('setup')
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
  return 'Try /zonko once, twice, three, new, daily, start, answer, list, show, undo 1, undo all or off.'
}

const openPane = ($) => $.ui.open({ id: PANE, title: 'Zonko', focus: true, closeOnEscape: true, rows: 30 })

export function register(on) {
  on('session.start', async ($, e, next) => {
    setup = (await $.store.get('setup')) ?? null
    if (setup) draft = { ...draft, ...structuredClone(setup) }
    here = e.cwd ?? ''
    told = ''
    await bringUpToDate($)
    await dropRemoved($, here)
    await makeOffer($)
    await $.command.register({ name: 'zonko', description: 'See what Claude no longer asks about, undo it, or change the setup', immediate: true })
    return next(e)
  })

  on('command.run', { command: 'zonko' }, async ($, e) => {
    // Only a person changes this. Another plugin, session or scheduled task can't.
    $.ui.log(`/zonko came from ${e.origin?.kind}`, { to: 'debug' })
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
    const text = setup ? answersText(setup.answers ?? {}, setup.own ?? []) : ''
    if (!PEOPLE.includes(e.origin?.kind) || e.command || text === told) return next(e)
    const news = text || 'My standing preferences from the Zonko plugin no longer apply.'
    const result = await next({ ...e, context: [...(e.context ?? []), news] })
    if (!result.drop) told = text
    return result
  })

  // Claude Code decides first. The always-ask groups can only be made stricter here, never looser.
  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    const { group, entries } = await behind($, e.tool, e.input, here)
    // Learned rules outlive turning this off, so their check does too.
    const changed = verdict.decision === 'allow' && changedSince(entries)
    if (!setup) return changed ? CHANGED : verdict
    if (e.tool_use_id) calls.set(e.tool_use_id, { tool: e.tool, input: e.input, group, entries, asked: false })
    // Looking at release notes isn't releasing. Reading a password file still counts.
    const harmless = e.isReadOnly && group !== 'secrets'
    if (!setup.always[group] || harmless || verdict.decision === 'deny') return changed ? CHANGED : verdict
    react($, 'alert')
    // An ask from here goes to the person even in Auto mode, where Claude Code would otherwise settle its own asks.
    return { decision: 'ask', reason: `${ALWAYS.find((a) => a.id === group).title}: you chose to always be asked` }
  }).catch(async ($, e, next) => {
    const verdict = await next(e)
    return setup && verdict.decision === 'allow' ? { decision: 'ask', reason: "Zonko couldn't check this one" } : verdict
  })

  // Fires only when a person is about to be asked. Never answers for them.
  on('classic.PermissionRequest', async ($, e, next) => {
    const answer = await next(e)
    if (setup && LEARNING_MODES.includes(e.permission_mode) && !answer?.decision) {
      const call = [...calls.values()].find((c) => !c.asked && c.tool === e.tool_name && target(c.input) === target(e.tool_input))
      if (call) Object.assign(call, { asked: true, cwd: e.cwd })
    }
    return answer
  })

  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    const call = calls.get(e.tool_use_id)
    calls.delete(e.tool_use_id)
    // A no comes back as an error too, so only something that ran and worked counts as a yes.
    if (setup && call?.asked && !call.group && !result.deny && !result.isError) {
      const found = narrowRule(call.tool, call.input, call.cwd)
      if (found) await approved($, found, call.cwd, call.entries)
    }
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const below = await next(e)
    const quiet = setup && !news && !offer
    if (quiet && (setup.hidden || e.props.hasSurvey || !canMove($, e))) return below
    const { Box, Text, Button } = $.ui.resolve(e)
    const row = quiet
      ? []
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
      : [
          Text({ children: ['How many yeses to the same thing before Claude stops asking? Money, passwords, publishing and deleting always ask.'] }),
          ...TIMES.map(([n, label]) => Button({ key: `begin-${n}`, ...(n === 2 && { variant: 'primary' }), label, onPress: () => begin($, { ...draft, times: n }) })),
          Button({ key: 'open-setup', label: 'More choices', onPress: () => openPane($) }),
        ]
    const picture = await character($, e, mood, play, 10, 4)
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
      ...ALWAYS.map((a) => Button({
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
        key: 'hidden', plain: true, label: `${draft.hidden ? '[ ]' : '[x]'} Show Zonko above the message box`,
        onPress: () => { draft.hidden = !draft.hidden; redraw() },
      }),
      gap(),
      Button({
        key: 'save', variant: 'primary', label: setup ? 'Save changes' : 'Start',
        onPress: async () => {
          if (!draft.times) { $.ui.toast('Pick once, twice or three times first.'); return }
          await begin($, draft)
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
