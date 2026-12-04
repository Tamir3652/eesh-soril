// Оноо тооцох дүрэм бүх хувилбарт ижил эсэхийг шалгана: npm test
// SQL хувилбар (supabase/004_blank_parts.sql → public.score_question)-ыг энд ажиллуулдаггүй тул
// дүрэм өөрчилбөл түүнийг гараар шинэчилж, шинэ migration болгон нэмнэ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as js from '../src/scoring.js'
import * as grok from '../supabase/functions/grok-check/scoring.ts'
import * as bot from '../supabase/functions/bot-api/scoring.ts'

test('Edge function-ийн хоёр scoring.ts хуулбар яг ижил', () => {
  assert.equal(
    readFileSync(new URL('../supabase/functions/bot-api/scoring.ts', import.meta.url), 'utf8'),
    readFileSync(new URL('../supabase/functions/grok-check/scoring.ts', import.meta.url), 'utf8'),
  )
})

const blanksKey = '{"a":"5","b":"1","c":"2","d":"0"}'
const partsKey = JSON.stringify({ blanks: { a: '3', b: '4', c: '1', d: '2', e: '7' }, parts: [{ keys: 'abcd', points: 3 }, { keys: 'e', points: 2 }] })

// [нэр, q, key, given, хүлээгдэх оноо]
const cases = [
  ['сонгох зөв', { kind: 'choice', points: 1 }, 'B', 'B', 1],
  ['сонгох жижиг үсэг', { kind: 'choice', points: 1 }, 'B', 'b', 1],
  ['сонгох буруу', { kind: 'choice', points: 1 }, 'B', 'C', 0],
  ['хоосон хариулт', { kind: 'choice', points: 1 }, 'B', '', 0],
  ['null хариулт', { kind: 'input', points: 2 }, '0.5', null, 0],
  ['түлхүүр байхгүй', { kind: 'input', points: 2 }, null, '1', 0],
  ['чөлөөт олон хариулт', { kind: 'input', points: 2 }, '0.5|1/2', '1/2', 2],
  ['таслал → цэг', { kind: 'input', points: 2 }, '0.5|1/2', '0,5', 2],
  ['зай хасна', { kind: 'input', points: 2 }, 'x+1', ' x + 1 ', 2],
  ['чөлөөт буруу', { kind: 'input', points: 2 }, '0.5', '0.6', 0],
  ['нөхөх бүгд зөв', { kind: 'blanks', points: 4 }, blanksKey, { a: '5', b: '1', c: '2', d: '0' }, 4],
  ['нөхөх хагас', { kind: 'blanks', points: 4 }, blanksKey, { a: '5', b: '1', c: '9' }, 2],
  ['нөхөх 1/3 бутархай', { kind: 'blanks', points: 1 }, '{"a":"1","b":"2","c":"3"}', { a: '1' }, 0.33],
  ['нөхөх хоосон нүд', { kind: 'blanks', points: 4 }, blanksKey, { a: '', b: '' }, 0],
  ['нөхөх объект биш', { kind: 'blanks', points: 4 }, blanksKey, '5120', 0],
  ['нөхөх объект түлхүүр', { kind: 'blanks', points: 2 }, { a: '1', b: '2' }, { a: '1', b: '2' }, 2],
  ['parts бүгд зөв', { kind: 'blanks', points: 5 }, partsKey, { a: '3', b: '4', c: '1', d: '2', e: '7' }, 5],
  ['parts эхний хэсэг', { kind: 'blanks', points: 5 }, partsKey, { a: '3', b: '4', c: '1', d: '2', e: '0' }, 3],
  ['parts нэг нүд буруу', { kind: 'blanks', points: 5 }, partsKey, { a: '3', b: '4', c: '1', d: '9', e: '7' }, 2],
  ['parts хоосон', { kind: 'blanks', points: 5 }, partsKey, {}, 0],
  ['parts объект биш', { kind: 'blanks', points: 5 }, partsKey, null, 0],
]

for (const [name, q, key, given, want] of cases) {
  test(name, () => {
    assert.equal(js.scoreQuestion(q, key, given), want, 'src/scoring.js')
    assert.equal(grok.scoreQuestion(q, key, given), want, 'grok-check/scoring.ts')
    assert.equal(bot.scoreQuestion(q, key, given), want, 'bot-api/scoring.ts')
  })
}

test('norm бүх хувилбарт ижил', () => {
  for (const s of ['A', ' 0,5 ', 'X + 1', null, undefined, 12])
    assert.equal(grok.norm(s), js.norm(s))
})
