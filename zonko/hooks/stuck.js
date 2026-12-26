// The same error coming back means the last tries taught nothing. He says so right beside the error, while Claude is still working,
// so it costs no extra turn. Different errors are progress, and he leaves those alone.
const FIRST = 3
const AGAIN = 6
const PROBLEM = /\b(?:\w*error|\w*exception|errors?|err|fail(?:ed|s|ure|ures|ing)?|fatal|exception|panic\w*|denied|refused|not found|no such|cannot|can't|unable|invalid|undefined|expected|assert\w*|unexpected|missing|timed? ?out)\b|^E\s|[✗✕×]/i

// The error without what changes from one try to the next: times, line numbers, addresses, temporary names.
export function sign(text) {
  const lines = String(text ?? '').replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '').split('\n').map((l) => l.trim()).filter(Boolean)
  const bad = lines.filter((l) => PROBLEM.test(l))
  // A bare "Exit code 1" is also what a search says when it finds nothing.
  return bad.slice(0, 12).join('\n')
    .replace(/0x[0-9a-f]+|\b[0-9a-f]{8,}\b/gi, '#')
    .replace(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d\S*|\d\d:\d\d:\d\d\S*/g, '#')
    .replace(/\b\d+(?:\.\d+)?\s?(?:ms|s|sec|seconds|m)\b/g, '#')
    .replace(/(?:\/tmp|\/var\/folders|AppData\\Local\\Temp)[^\s:'")]*/g, '#')
    .replace(/(:|\bline )\d+/gi, '$1#').slice(0, 1500)
}

export const freshStuck = () => new Map() // what failed how often since the person last wrote

// Returns how many times this same error has come back, when that is worth saying, or 0.
export function stuck(seen, who, { tool, what, text, worked }) {
  const did = `${who}|did|${tool}|${what}`
  if (worked) {
    // It works now, so its errors are history.
    const errors = seen.get(did)
    for (const key of errors ?? []) seen.delete(key)
    seen.delete(did)
    return 0
  }
  const error = `${who}|error|${sign(text)}`
  if (error.endsWith('|error|')) return 0
  const n = (seen.get(error) ?? 0) + 1
  seen.set(error, n)
  seen.set(did, new Set([...(seen.get(did) ?? []), error]))
  return n === FIRST || n === AGAIN ? n : 0
}

export const stuckText = (n) => (n < AGAIN
  ? `Zonko, a plugin the user turned on, counts: the same error has now come back ${n} times, so the tries in between changed nothing. Before the next try, write two or three lines: what you know for certain, what is ruled out, and what you assumed but never checked. Check that first, then take a different way. If only the user can fix it, like a sign-in, a key or a missing program, tell them now.`
  : `Zonko counts: the same error has come back ${n} times. Stop trying variations. Tell the user what fails, what you ruled out, and what you'd need or suggest, unless you have found a cause you haven't acted on yet.`)
