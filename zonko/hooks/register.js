import { ANSWERS, answersText } from './answers.js'
import { canMove, character } from './character.js'
import { ALWAYS, clash, DOES_MORE, narrowRule, programFile, scriptName, sensitive } from './classify.js'
import { headStart, scriptText, START } from './headstart.js'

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
let learned = [] // [{ rules, label, cwd, scripts }], scripts being the package.json text that was allowed
let here = '' // the project this session is in
let told = '' // the standing answers Claude was last given in this session
let more = false // whether setup shows the head start and standing answers
let offer = null // the head start waiting for a yes in this project
let news = null // the rule just learned, shown above the prompt until dismissed
let mood = 'waiting' // which movement the character shows: waiting, notice, count, learned or alert
let play = 0 // goes up with each new moment
let rest = null // the timer that takes him back to waiting
const REST_AFTER = 6000
const calls = new Map() // tool_use_id -> { tool, input, group, asked, cwd }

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

// "npm run ship" and "node tidy.js" say nothing about what they do, so read what's behind them.
// Returns an always-ask group, null when nothing stands out, or 'unsure', which keeps asking but isn't in a group.
async function groupOf($, tool, input) {
  const group = sensitive(tool, input)
  if (group) return group
  const name = scriptName(tool, input)
  let text = ''
  try {
    if (name) {
      const scripts = JSON.parse(await $.fs.read('package.json')).scripts ?? {}
      const lines = [`pre${name}`, name, `post${name}`].map((key) => scripts[key]).filter(Boolean).map(String)
      if (!scripts[name]) return 'unsure'
      for (const command of lines) {
        const found = sensitive('Bash', { command })
        if (found) return found
        // A script that starts another script would need following further than this does.
        if (scriptName('Bash', { command })) return 'unsure'
        const file = programFile('Bash', { command })
        if (file) text += await $.fs.read(file)
      }
    } else {
      const file = programFile(tool, input)
      if (file) text = await $.fs.read(file)
    }
  } catch {
    return 'unsure'
  }
  return DOES_MORE.test(text) ? 'unsure' : null
}

// True when a learned command starts a package.json script whose text isn't what the person allowed.
async function changedSince($, tool, input) {
  const name = scriptName(tool, input)
  const item = name && learned.find((l) => l.cwd === here && l.scripts && Object.hasOwn(l.scripts, name))
  return Boolean(item) && item.scripts[name] !== (await scriptText($, name))
}

async function loadLearned($) {
  learned = (await $.store.get('learned')) ?? []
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

async function approved($, { rule, label }, cwd, input) {
  await dropRemoved($, cwd)
  if (rulesIn(cwd).includes(rule) || clash(rule, rulesIn(cwd))) return
  const key = countKey(cwd, rule)
  const before = (await $.store.get(key)) ?? 0
  if (before === 'never') return
  const count = before + 1
  if (count < setup.times) {
    await $.store.set(key, count)
    react($, setup.times === 3 && count === 2 ? 'count' : 'notice')
    const left = setup.times - count
    $.ui.log(`You allowed ${label}. ${left === 1 ? 'Once more' : 'Twice more'} and I'll stop asking about it here.`)
    $.ui.invalidate('ui.render')
    return
  }
  try {
    await editRules($, cwd, (allow) => (allow.includes(rule) ? allow : [...allow, rule]))
  } catch (error) {
    $.ui.toast(`I couldn't save that rule, so Claude will keep asking. ${error.message}`)
    return
  }
  const name = scriptName(rule.split('(')[0], input)
  news = { rules: [rule], label, cwd, ...(name && { scripts: { [name]: await scriptText($, name) } }) }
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
async function makeOffer($) {
  offer = null
  if (!setup?.start || !here || (await $.store.get(startKey(here)))) return
  const items = await headStart($, here, setup.start)
  if (items.length) offer = items
}

async function answerOffer($, yes) {
  const items = offer
  if (!items) return false
  if (yes) {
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
  if (word === 'start') return (await answerOffer($, true)) ? listText() : 'There is no head start waiting in this project.'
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
    // Learned rules outlive turning this off, so their check does too.
    const changed = verdict.decision === 'allow' && (await changedSince($, e.tool, e.input))
    if (!setup) return changed ? CHANGED : verdict
    const group = await groupOf($, e.tool, e.input)
    if (e.tool_use_id) calls.set(e.tool_use_id, { tool: e.tool, input: e.input, group, asked: false })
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
      if (found) await approved($, found, call.cwd, call.input)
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
          Text({ children: [`Head start for this project: ${offer.map((i) => i.label).join(', and ')}. Stop asking about these?`] }),
          Button({ key: 'offer-yes', variant: 'primary', label: 'Yes, in this project', onPress: () => answerOffer($, true) }),
          Button({ key: 'offer-no', label: 'Not here', onPress: () => answerOffer($, false) }),
        ]
      : setup
      ? [
          Text({ color: 'green', children: [`"looks good to me". Claude won't ask about ${news.label} in this project again.`] }),
          Button({ key: 'undo-news', label: 'Undo', onPress: () => undo($, news) }),
          Button({ key: 'ok-news', label: 'OK', onPress: () => { news = null; $.ui.invalidate('ui.render') } }),
        ]
      : [
          Text({ children: ['Zonko is off until you set it up.'] }),
          Button({ key: 'open-setup', label: 'Set it up', onPress: () => openPane($) }),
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
          await start($, draft)
          $.ui.toast(`On. After you allow the same thing ${often(setup.times)}, Claude stops asking about it.`)
        },
      }),
    ]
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
    return Box({ flexDirection: 'column', children: [...(picture ? [picture] : []), ...setupRows, ...listRows] })
  })
}
