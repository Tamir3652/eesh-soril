// Grok-оор даалгавар бодуулж, зөв хариулттай тулгах (зөвхөн багш дуудна)
import { createClient } from 'npm:@supabase/supabase-js@2'
import { scoreQuestion } from './scoring.ts'

const SITE = Deno.env.get('SITE_URL') ?? 'https://eesh-soril.vercel.app'
const MODEL = Deno.env.get('GROK_MODEL') ?? 'grok-4.7'
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const SYSTEM = `You are an expert mathematics and physics teacher solving problems from the Mongolian university entrance exam (ЭЕШ).
Solve each problem carefully and check your work. Formulas are written in LaTeX between $...$.
Reply with ONLY one JSON object, no other text. Write "reasoning" briefly (2-5 sentences) in Mongolian.`

// deno-lint-ignore no-explicit-any
function buildPrompt(q: any) {
  let task = q.text
  if (q.kind === 'choice') {
    task += '\n\nСонголтууд:\n' + (q.options || []).map((o: string, i: number) => `${LETTERS[i]}. ${o}`).join('\n')
    task += '\n\nReturn: {"reasoning": "...", "answer": "<one letter A-E>"}'
  } else if (q.kind === 'blanks') {
    const letters = (q.options || []).join(', ')
    task += `\n\nThe boxes ${letters} each hold exactly ONE digit (0-9). A box like \\boxed{cd} means c and d are the two digits of a number.`
    task += `\nReturn: {"reasoning": "...", "blanks": {${(q.options || []).map((l: string) => `"${l}": "<digit>"`).join(', ')}}}`
  } else {
    task += '\n\nReturn: {"reasoning": "...", "answer": "<final answer as a short number or expression>"}'
  }
  // deno-lint-ignore no-explicit-any
  const content: any[] = [{ type: 'text', text: task }]
  if (q.image_url) {
    const url = /^(https?:|data:)/i.test(q.image_url) ? q.image_url : SITE + q.image_url
    content.push({ type: 'image_url', image_url: { url, detail: 'high' } })
  }
  return content
}

// deno-lint-ignore no-explicit-any
function parseReply(text: string): any {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) throw new Error('JSON олдсонгүй: ' + text.slice(0, 200))
  return JSON.parse(m[0])
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: isAdmin } = await userClient.rpc('is_admin')
    if (!isAdmin) return json({ error: 'Зөвхөн багш ашиглана' }, 403)

    const apiKey = Deno.env.get('XAI_API_KEY')
    if (!apiKey) return json({ error: 'XAI_API_KEY тохируулаагүй байна (Supabase → Edge Functions → Secrets)' }, 400)

    const { question_id } = await req.json()
    const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: q, error } = await db.from('questions')
      .select('id,test_id,label,kind,text,options,image_url,points,answer_keys(answer)')
      .eq('id', question_id).single()
    if (error || !q) return json({ error: 'Даалгавар олдсонгүй' }, 404)
    // deno-lint-ignore no-explicit-any
    const key = (q as any).answer_keys?.answer ?? (q as any).answer_keys?.[0]?.answer

    let row
    try {
      const r = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          temperature: 0,
          messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: buildPrompt(q) }],
        }),
      })
      const body = await r.json()
      if (!r.ok) throw new Error(body?.error?.message || body?.error || `xAI алдаа ${r.status}`)
      const out = parseReply(body.choices?.[0]?.message?.content ?? '')
      const given = q.kind === 'blanks' ? out.blanks : q.kind === 'choice' ? String(out.answer ?? '').trim().toUpperCase().slice(0, 1) : out.answer
      const score = scoreQuestion(q, key, given)
      row = { test_id: q.test_id, question_id: q.id, model: MODEL, ai_answer: given ?? null, score, max_score: Number(q.points),
        match: score === Number(q.points), reasoning: String(out.reasoning ?? '').slice(0, 2000) }
    } catch (e) {
      row = { test_id: q.test_id, question_id: q.id, model: MODEL, error: String((e as Error).message ?? e).slice(0, 500) }
    }
    const { data: saved } = await db.from('ai_checks').insert(row).select().single()
    return json(saved ?? row)
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500)
  }
})
