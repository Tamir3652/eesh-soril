// Сорилын JSON файлыг шалгах — Багшийн хэсэг (Сорил оруулах) болон scripts/check-tests.mjs хоёул ашиглана.
// supabase/004_blank_parts.sql доторх public.import_test-ийн шалгалттай ижил дүрэм.
import { SUBJECTS } from './config.js'

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

export function validateTest(p) {
  const errs = []
  if (!p || typeof p !== 'object') return ['JSON объект биш байна']
  if (!p.title) errs.push('"title" (сорилын нэр) алга')
  if (p.subject != null && !SUBJECTS.some((s) => s.id === p.subject))
    errs.push('"subject" нь ' + SUBJECTS.map((s) => `"${s.id}"`).join(' эсвэл ') + ' байх ёстой')
  if (!Array.isArray(p.questions) || !p.questions.length) errs.push('"questions" жагсаалт хоосон')
  ;(p.questions || []).forEach((q, i) => {
    const n = i + 1
    if (!q.text) errs.push(`${n}-р асуултад "text" алга`)
    if (q.blanks !== undefined) {
      if (!q.blanks || typeof q.blanks !== 'object' || Array.isArray(q.blanks) || !Object.keys(q.blanks).length)
        errs.push(`${n}-р асуултын "blanks" буруу байна`)
      else Object.entries(q.blanks).forEach(([k, v]) => {
        if (!/^[0-9]$/.test(String(v))) errs.push(`${n}-р асуултын "${k}" нүдэнд нэг оронтой тоо (0-9) байх ёстой`)
      })
      if (q.parts !== undefined) {
        if (!Array.isArray(q.parts)) errs.push(`${n}-р асуултын "parts" жагсаалт байх ёстой`)
        else q.parts.forEach((p) => {
          ;[...String(p.keys || '')].forEach((l) => { if (!(l in (q.blanks || {}))) errs.push(`${n}-р асуултын parts дотор "${l}" нүд blanks-д алга`) })
          if (!(Number(p.points) > 0)) errs.push(`${n}-р асуултын parts-ын оноо буруу`)
        })
      }
      return
    }
    if (q.answer == null || q.answer === '') errs.push(`${n}-р асуултад "answer" алга`)
    if (q.options) {
      if (!Array.isArray(q.options) || q.options.length < 2) errs.push(`${n}-р асуултын "options" буруу`)
      else if (!LETTERS.slice(0, q.options.length).includes(String(q.answer).toUpperCase()))
        errs.push(`${n}-р асуултын хариулт A–${LETTERS[q.options.length - 1]} байх ёстой`)
    }
  })
  return errs
}
