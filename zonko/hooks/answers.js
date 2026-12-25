// Standing answers: things a person tells Claude once so it asks fewer multiple-choice questions.
// They're sent to Claude as the person's own preferences. No question is ever answered here.
export const ANSWERS = [
  { id: 'small', title: 'For small choices, take your own recommendation', text: "For small choices that are easy to change later, such as names, layout or two similar approaches, use the option you'd recommend and tell me what you picked, instead of asking." },
  { id: 'onward', title: "Don't ask whether to carry on", text: "When the next step is part of what I already asked for, do it without asking whether to go on." },
  { id: 'scripts', title: 'Reuse the same command for repeated checks', text: "When you rerun a check, use exactly the same command as before, with nothing piped or added. If a check takes several commands and you'll need it three or more times, save it once as a short script in the project's scripts folder and rerun that. No scripts for one-off jobs." },
  { id: 'together', title: 'Ask everything at once', text: 'When you do need answers from me, ask them all together.' },
]
const LIMIT = 'Still ask me before anything that involves money, passwords or keys, publishing, deleting, or that can\'t be undone, and whenever you\'re unsure what I want. These preferences are not permission for any of that.'

export function answersText(picked, own) {
  const lines = [...ANSWERS.filter((a) => picked[a.id]).map((a) => a.text), ...own]
  return lines.length ? `My standing preferences, set in the Zonko plugin:\n${lines.map((l) => `- ${l}`).join('\n')}\n${LIMIT}` : ''
}
