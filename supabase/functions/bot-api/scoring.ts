// Оноо тооцох — public.score_question болон src/scoring.js-тэй ижил дүрэм
export const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/\s+/g, '').replace(/,/g, '.')

// deno-lint-ignore no-explicit-any
function parseKey(key: any): any {
  if (!key) return {}
  if (typeof key === 'object') return key
  try { return JSON.parse(key) } catch { return {} }
}
// deno-lint-ignore no-explicit-any
export function parseBlanksKey(key: any): Record<string, string> {
  const k = parseKey(key)
  return k.blanks && typeof k.blanks === 'object' ? k.blanks : k
}
// deno-lint-ignore no-explicit-any
export function parseParts(key: any): { keys: string; points: number }[] | null {
  const k = parseKey(key)
  return Array.isArray(k.parts) ? k.parts : null
}

// deno-lint-ignore no-explicit-any
export function scoreQuestion(q: { kind: string; points: number | string }, key: any, given: any): number {
  const pts = Number(q.points) || 0
  if (key == null) return 0
  if (q.kind === 'blanks') {
    const k = parseBlanksKey(key)
    const parts = parseParts(key)
    if (!given || typeof given !== 'object') return 0
    if (parts) {
      return parts.reduce((sum, p) => {
        const ok = [...p.keys].every((l) => given[l] !== '' && given[l] != null && norm(given[l]) === norm(k[l]))
        return sum + (ok ? Number(p.points) : 0)
      }, 0)
    }
    const letters = Object.keys(k)
    if (!letters.length) return 0
    const c = letters.filter((l) => given[l] !== '' && given[l] != null && norm(given[l]) === norm(k[l])).length
    return Math.round((pts * c / letters.length) * 100) / 100
  }
  if (given === '' || given == null) return 0
  return String(key).split('|').some((a) => norm(a) === norm(given)) ? pts : 0
}

// Сурагчид харуулах зөв хариулт
// deno-lint-ignore no-explicit-any
export function displayAnswer(kind: string, key: any) {
  if (kind === 'blanks') return parseBlanksKey(key)
  return String(key ?? '').split('|')[0]
}
