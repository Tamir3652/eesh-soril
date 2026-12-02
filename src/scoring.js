// Оноо тооцох — сервер дээрх public.score_question функцтэй ижил дүрэм

export const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, '').replace(/,/g, '.')

export function parseBlanksKey(key) {
  if (!key) return {}
  if (typeof key === 'object') return key
  try { return JSON.parse(key) } catch { return {} }
}

// Даалгаварт хариулсан эсэх (blanks бол дор хаяж нэг нүд бөглөсөн)
export function isAnswered(q, value) {
  if (q.kind === 'blanks') return value && typeof value === 'object' && Object.values(value).some((v) => v !== '' && v != null)
  return value !== '' && value != null
}

// Бүх нүд бөглөгдсөн эсэх
export function isComplete(q, value) {
  if (q.kind !== 'blanks') return isAnswered(q, value)
  return (q.options || []).every((k) => value?.[k] !== undefined && value[k] !== '')
}

export function scoreQuestion(q, key, given) {
  const pts = Number(q.points) || 0
  if (key == null) return 0
  if (q.kind === 'blanks') {
    const k = parseBlanksKey(key)
    const letters = Object.keys(k)
    if (!letters.length || !given || typeof given !== 'object') return 0
    const c = letters.filter((l) => given[l] !== '' && given[l] != null && norm(given[l]) === norm(k[l])).length
    return Math.round((pts * c / letters.length) * 100) / 100
  }
  if (given === '' || given == null) return 0
  return String(key).split('|').some((a) => norm(a) === norm(given)) ? pts : 0
}
