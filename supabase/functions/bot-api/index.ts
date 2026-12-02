// Гадны ботод (Messenger, Grok бот г.м.) зориулсан API — сурагчийн түвшний эрх
// Нэвтрэх: "x-bot-key: <түлхүүр>" толгой эсвэл ?key=<түлхүүр>
//
//   GET  ?action=tests[&subject=math]                       → нээлттэй сорилуудын жагсаалт
//   GET  ?action=question&test_id=…&n=5                       → сорилын 5 дахь даалгавар
//   GET  ?action=question&random=1[&subject=math][&kind=choice] → санамсаргүй даалгавар
//   POST {"action":"check","question_id":"…","answer":"B"}    → зөв эсэх, зөв хариулт, тайлбар
//        (нөхөх даалгавар бол "answer": {"a":"5","b":"4"})
import { createClient } from 'npm:@supabase/supabase-js@2'
import { scoreQuestion, displayAnswer } from './scoring.ts'

const SITE = Deno.env.get('SITE_URL') ?? 'https://eesh-soril.vercel.app'
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'x-bot-key, content-type, authorization, apikey',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body, null, 1), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } })

// deno-lint-ignore no-explicit-any
function publicQuestion(q: any, test?: any) {
  return {
    id: q.id,
    test_id: q.test_id,
    test_title: test?.title,
    label: q.label,
    kind: q.kind, // choice | blanks | input
    text: q.text,
    options: q.kind === 'choice' ? (q.options || []).map((o: string, i: number) => ({ letter: LETTERS[i], text: o })) : undefined,
    blanks: q.kind === 'blanks' ? q.options : undefined,
    image_url: q.image_url ? (/^(https?:|data:)/i.test(q.image_url) ? q.image_url : SITE + q.image_url) : null,
    points: Number(q.points),
    how_to_answer: q.kind === 'choice' ? 'Нэг үсэг: A, B, C, D, E'
      : q.kind === 'blanks' ? `Үсэг бүрт нэг оронтой тоо, жишээ нь {"${(q.options || ['a'])[0]}":"5"}`
      : 'Хариултаа тоо эсвэл илэрхийллээр',
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const url = new URL(req.url)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // ---- Нэвтрэх ----
  const botKey = req.headers.get('x-bot-key') ?? url.searchParams.get('key') ?? ''
  if (!botKey) return json({ error: 'x-bot-key шаардлагатай' }, 401)
  const { data: kr } = await db.from('bot_keys').select('id').eq('key', botKey).eq('active', true).maybeSingle()
  if (!kr) return json({ error: 'Түлхүүр буруу эсвэл идэвхгүй' }, 401)
  db.from('bot_keys').update({ last_used: new Date().toISOString() }).eq('id', kr.id).then(() => {})

  // deno-lint-ignore no-explicit-any
  let body: any = {}
  if (req.method === 'POST') { try { body = await req.json() } catch { /* хоосон */ } }
  const p = (k: string) => body[k] ?? url.searchParams.get(k)
  const action = p('action') ?? 'tests'

  try {
    if (action === 'tests') {
      let q = db.from('tests').select('*').eq('published', true).order('created_at', { ascending: false })
      if (p('subject')) q = q.eq('subject', p('subject'))
      const { data: tests, error } = await q
      if (error) throw error
      const { data: counts } = await db.from('questions').select('test_id')
      const n: Record<string, number> = {}
      for (const c of counts ?? []) n[c.test_id] = (n[c.test_id] ?? 0) + 1
      return json({ tests: (tests ?? []).map((t) => ({ id: t.id, title: t.title, description: t.description,
        subject: t.subject ?? 'math', duration_min: t.duration_min, questions: n[t.id] ?? 0 })) })
    }

    if (action === 'question') {
      const { data: tests } = await db.from('tests').select('*').eq('published', true)
      let pool = tests ?? []
      if (p('subject')) pool = pool.filter((t) => (t.subject ?? 'math') === p('subject'))
      if (p('test_id')) pool = pool.filter((t) => t.id === p('test_id'))
      if (!pool.length) return json({ error: 'Сорил олдсонгүй' }, 404)
      let q = db.from('questions').select('*').in('test_id', pool.map((t) => t.id)).order('position')
      if (p('kind')) q = q.eq('kind', p('kind'))
      const { data: qs, error } = await q
      if (error) throw error
      if (!qs?.length) return json({ error: 'Даалгавар олдсонгүй' }, 404)
      let pick
      if (p('n') && p('test_id')) pick = qs.find((x) => String(x.position) === String(p('n')) || x.label === String(p('n')))
      else pick = qs[Math.floor(Math.random() * qs.length)]
      if (!pick) return json({ error: 'Тийм дугаартай даалгавар алга' }, 404)
      return json({ question: publicQuestion(pick, pool.find((t) => t.id === pick.test_id)) })
    }

    if (action === 'check') {
      const qid = p('question_id')
      let answer = p('answer')
      if (!qid) return json({ error: 'question_id шаардлагатай' }, 400)
      const { data: q } = await db.from('questions').select('*, tests!inner(published)').eq('id', qid).maybeSingle()
      if (!q || !q.tests?.published) return json({ error: 'Даалгавар олдсонгүй' }, 404)
      const { data: k } = await db.from('answer_keys').select('answer, explanation').eq('question_id', qid).single()
      if (q.kind === 'blanks' && typeof answer === 'string') { try { answer = JSON.parse(answer) } catch { /* тэр чигт нь */ } }
      if (q.kind === 'choice' && typeof answer === 'string') answer = answer.trim().toUpperCase().slice(0, 1)
      const score = scoreQuestion(q, k?.answer, answer)
      return json({
        correct: score === Number(q.points),
        score, max_score: Number(q.points),
        correct_answer: displayAnswer(q.kind, k?.answer),
        explanation: k?.explanation ?? null,
      })
    }
    return json({ error: 'action буруу: tests | question | check' }, 400)
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500)
  }
})
