import { useEffect, useState, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import MathText from '../components/MathText.jsx'
import { parseBlanksKey } from '../scoring.js'

const SUPABASE_URL = 'https://wusvegcjvdrvjkpntykt.supabase.co'
const BOT_URL = `${SUPABASE_URL}/functions/v1/bot-api`

const showAnswer = (kind, v) => {
  if (v == null || v === '') return '—'
  if (kind === 'blanks' && typeof v === 'object') return Object.entries(v).map(([k, d]) => `${k}=${d}`).join(' ')
  return String(v).split('|')[0]
}

// ---------- Grok-оор сорил шалгах ----------
export function GrokCheck() {
  const [tests, setTests] = useState([])
  const [testId, setTestId] = useState('')
  const [questions, setQuestions] = useState([])
  const [keys, setKeys] = useState({})
  const [checks, setChecks] = useState({})
  const [running, setRunning] = useState(false)
  const [busy, setBusy] = useState({})
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(null)
  const stopRef = useRef(false)

  useEffect(() => {
    supabase.from('tests').select('id,title,description').order('created_at', { ascending: false })
      .then(({ data }) => { setTests(data ?? []); if (data?.[0]) setTestId(data[0].id) })
  }, [])

  const load = useCallback(async () => {
    if (!testId) return
    const [{ data: qs }, { data: ak }, { data: ch }] = await Promise.all([
      supabase.from('questions').select('*').eq('test_id', testId).order('position'),
      supabase.from('answer_keys').select('question_id,answer,questions!inner(test_id)').eq('questions.test_id', testId),
      supabase.from('ai_checks').select('*').eq('test_id', testId).order('created_at', { ascending: false }),
    ])
    setQuestions(qs ?? [])
    setKeys(Object.fromEntries((ak ?? []).map((k) => [k.question_id, k.answer])))
    const latest = {}
    for (const c of ch ?? []) if (!latest[c.question_id]) latest[c.question_id] = c
    setChecks(latest)
  }, [testId])
  useEffect(() => { load() }, [load])

  async function checkOne(q) {
    setBusy((b) => ({ ...b, [q.id]: true }))
    const { data, error } = await supabase.functions.invoke('grok-check', { body: { question_id: q.id } })
    setBusy((b) => ({ ...b, [q.id]: false }))
    if (error) {
      let msg = error.message
      try { msg = (await error.context.json()).error || msg } catch { /* */ }
      setErr(msg)
      return false
    }
    setChecks((c) => ({ ...c, [q.id]: data }))
    return true
  }

  async function runAll(onlyMissing) {
    setErr(''); setRunning(true); stopRef.current = false
    const todo = questions.filter((q) => !onlyMissing || !checks[q.id] || checks[q.id].error || checks[q.id].match === false)
    let i = 0
    const worker = async () => {
      while (i < todo.length && !stopRef.current) {
        const q = todo[i++]
        const ok = await checkOne(q)
        if (!ok) { stopRef.current = true }
      }
    }
    await Promise.all([worker(), worker(), worker()])
    setRunning(false)
  }

  const done = questions.filter((q) => checks[q.id] && !checks[q.id].error)
  const mismatch = done.filter((q) => checks[q.id].match === false)

  return (
    <div>
      <p className="muted small">
        Grok сорил бүрийн даалгаврыг (зурагтай нь) өөрөө бодоод, сайтад байгаа зөв хариулттай тулгана.
        Зөрсөн даалгаврыг шар өнгөөр тэмдэглэнэ: тэнд хариулт эсвэл Grok алдсан байж болох тул нүдээр шалгаарай.
      </p>
      <div className="row gap wrap" style={{ marginBottom: 14 }}>
        <select value={testId} onChange={(e) => setTestId(e.target.value)} style={{ maxWidth: 320 }}>
          {tests.map((t) => <option key={t.id} value={t.id}>{t.title}{t.description ? ` — ${t.description}` : ''}</option>)}
        </select>
        <button className="btn" disabled={running || !questions.length} onClick={() => runAll(false)}>
          {running ? 'Шалгаж байна…' : 'Бүгдийг Grok-оор шалгах'}
        </button>
        {done.length > 0 && !running && (
          <button className="btn ghost" onClick={() => runAll(true)}>Зөрсөн, шалгаагүйг дахин</button>
        )}
        {running && <button className="btn ghost" onClick={() => { stopRef.current = true }}>Зогсоох</button>}
      </div>
      {err && <div className="banner warn"><span>{err}</span></div>}
      {questions.length > 0 && (
        <div className="review-summary">
          <span className="badge">Шалгасан: {done.length} / {questions.length}</span>
          <span className="badge ok">Таарсан: {done.length - mismatch.length}</span>
          {mismatch.length > 0 && <span className="badge warn-badge">Зөрсөн: {mismatch.length}</span>}
        </div>
      )}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>#</th><th>Зөв хариулт</th><th>Grok</th><th>Үр дүн</th><th></th></tr></thead>
          <tbody>
            {questions.map((q) => {
              const c = checks[q.id]
              const key = q.kind === 'blanks' ? parseBlanksKey(keys[q.id]) : keys[q.id]
              const status = busy[q.id] ? '⏳' : !c ? '—' : c.error ? '⚠️ алдаа' : c.match ? '✅ таарсан' : `🟡 зөрсөн (${Number(c.score)}/${Number(c.max_score)})`
              return [
                <tr key={q.id} className={c && c.match === false ? 'row-warn' : ''}>
                  <td data-label="#">{q.label}</td>
                  <td data-label="Зөв хариулт">{showAnswer(q.kind, key)}</td>
                  <td data-label="Grok">{c ? showAnswer(q.kind, c.ai_answer) : '—'}</td>
                  <td data-label="Үр дүн">{status}</td>
                  <td className="td-action">
                    {c && <button className="btn sm ghost" onClick={() => setOpen(open === q.id ? null : q.id)}>{open === q.id ? 'Хаах' : 'Дэлгэрэнгүй'}</button>}{' '}
                    <button className="btn sm ghost" disabled={busy[q.id] || running} onClick={() => checkOne(q)}>Шалгах</button>
                  </td>
                </tr>,
                open === q.id && c && (
                  <tr key={q.id + '-d'} className="detail-row"><td colSpan={5}>
                    <MathText text={q.text} as="div" className="qtext" />
                    {c.error ? <p className="error">{c.error}</p> : <div className="explain"><b>Grok-ийн бодолт: </b><MathText text={c.reasoning} /></div>}
                    <p className="muted small">{c.model} · {new Date(c.created_at).toLocaleString('mn-MN')}</p>
                  </td></tr>
                ),
              ]
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ---------- Ботын түлхүүр ба API ----------
export function BotKeys() {
  const [rows, setRows] = useState(null)
  const [name, setName] = useState('Messenger бот')
  const [shown, setShown] = useState(null)
  const [copied, setCopied] = useState('')

  const load = useCallback(() =>
    supabase.from('bot_keys').select('*').order('created_at', { ascending: false }).then(({ data }) => setRows(data ?? [])), [])
  useEffect(() => { load() }, [load])

  async function create() {
    const { data } = await supabase.from('bot_keys').insert({ name: name || 'Бот' }).select().single()
    if (data) setShown(data.id)
    load()
  }
  async function toggle(r) { await supabase.from('bot_keys').update({ active: !r.active }).eq('id', r.id); load() }
  async function remove(r) { await supabase.from('bot_keys').delete().eq('id', r.id); load() }
  const copy = (t, k) => navigator.clipboard?.writeText(t).then(() => { setCopied(k); setTimeout(() => setCopied(''), 1500) })

  return (
    <div>
      <p className="muted small">
        Бот (Messenger, Grok г.м.) энэ түлхүүрээр сайтын <b>нээлттэй</b> сорилуудаас даалгавар авч, сурагчийн хариултыг шалгуулна.
        Сурагчийн мэдээлэл, дүн рүү хандах эрхгүй. Түлхүүрээ хэнд ч бүү харуул.
      </p>
      <div className="row gap wrap" style={{ marginBottom: 14 }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ботын нэр" style={{ maxWidth: 260 }} />
        <button className="btn" onClick={create}>Шинэ түлхүүр үүсгэх</button>
      </div>
      {rows?.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Нэр</th><th>Түлхүүр</th><th>Сүүлд ашигласан</th><th>Төлөв</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label="Нэр">{r.name}</td>
                  <td data-label="Түлхүүр">
                    <span className="code small">{shown === r.id ? r.key : r.key.slice(0, 6) + '…'}</span>{' '}
                    <button className="btn sm ghost" onClick={() => setShown(shown === r.id ? null : r.id)}>{shown === r.id ? 'Нуух' : 'Харах'}</button>{' '}
                    <button className="btn sm ghost" onClick={() => copy(r.key, r.id)}>{copied === r.id ? '✓' : 'Хуулах'}</button>
                  </td>
                  <td data-label="Сүүлд ашигласан">{r.last_used ? new Date(r.last_used).toLocaleString('mn-MN') : '—'}</td>
                  <td data-label="Төлөв">{r.active ? '✅ Идэвхтэй' : '⛔ Хаасан'}</td>
                  <td className="td-action">
                    <button className="btn sm ghost" onClick={() => toggle(r)}>{r.active ? 'Хаах' : 'Нээх'}</button>{' '}
                    <button className="btn sm ghost" onClick={() => remove(r)}>Устгах</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 style={{ marginTop: 28 }}>Бот холбох заавар</h3>
      <div className="card">
        <p className="small">Хаяг: <span className="code small">{BOT_URL}</span>{' '}
          <button className="btn sm ghost" onClick={() => copy(BOT_URL, 'url')}>{copied === 'url' ? '✓' : 'Хуулах'}</button></p>
        <p className="small">Хүсэлт бүрт <span className="code small">x-bot-key: ТҮЛХҮҮР</span> толгой нэмнэ.</p>
        <pre className="mono api-doc">{`# Сорилуудын жагсаалт
GET  ${BOT_URL}?action=tests

# Санамсаргүй даалгавар (сонгох даалгавар л)
GET  ${BOT_URL}?action=question&random=1&kind=choice

# Тодорхой сорилын 5-р даалгавар
GET  ${BOT_URL}?action=question&test_id=СОРИЛ_ID&n=5

# Сурагчийн хариултыг шалгах
POST ${BOT_URL}
{"action": "check", "question_id": "ДААЛГАВАР_ID", "answer": "B"}
# Нөхөх даалгавар бол: "answer": {"a": "5", "b": "4"}

# Хариу: {"correct": true, "score": 2, "max_score": 2,
#         "correct_answer": "B", "explanation": "…"}`}</pre>
        <p className="muted small">
          Даалгаврын бичвэрт томьёо <span className="code small">$...$</span> (LaTeX) хэлбэртэй ирнэ, зураг байвал <span className="code small">image_url</span> өгнө.
          Grok ботынхоо зааварт (system prompt) эдгээр хаягийг "tool"/функц болгон өгвөл бот өөрөө даалгавар авч, шалгана.
        </p>
      </div>
    </div>
  )
}

export function BotPage() {
  const [tab, setTab] = useState('grok')
  return (
    <div>
      <div className="row gap" style={{ marginBottom: 16 }}>
        <button className={'btn sm ' + (tab === 'grok' ? '' : 'ghost')} onClick={() => setTab('grok')}>Grok-оор шалгах</button>
        <button className={'btn sm ' + (tab === 'keys' ? '' : 'ghost')} onClick={() => setTab('keys')}>Ботын түлхүүр, API</button>
        <Link to="/admin" className="muted small" style={{ marginLeft: 'auto' }}>Сорилууд руу</Link>
      </div>
      {tab === 'grok' ? <GrokCheck /> : <BotKeys />}
    </div>
  )
}
