import { useEffect, useState } from 'react'
import { NavLink, Routes, Route, Link, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import MathText from '../components/MathText.jsx'
import { LETTERS } from './TakeTest.jsx'
import { fmt } from './Home.jsx'
import { fmtDate } from '../auth.jsx'
import { Payments, Settings, GrantButton } from './AdminPayments.jsx'
import BlankInputs from '../components/BlankInputs.jsx'
import { SUBJECTS, subjectOf, BOT_ENABLED } from '../config'
import { BotPage } from './AdminBot.jsx'

export default function Admin() {
  return (
    <div className="container">
      <h2>Багшийн хэсэг</h2>
      <div className="tabs">
        <NavLink to="/admin" end>Сорилууд</NavLink>
        <NavLink to="/admin/import">Сорил оруулах</NavLink>
        <NavLink to="/admin/students">Сурагчид</NavLink>
        <NavLink to="/admin/payments">Төлбөр</NavLink>
        <NavLink to="/admin/settings">Үнэ, данс</NavLink>
        {BOT_ENABLED && <NavLink to="/admin/bot">Grok бот</NavLink>}
      </div>
      <Routes>
        <Route index element={<TestList />} />
        <Route path="import" element={<Import />} />
        <Route path="students" element={<Students />} />
        <Route path="payments" element={<Payments />} />
        <Route path="settings" element={<Settings />} />
        {BOT_ENABLED && <Route path="bot" element={<BotPage />} />}
        <Route path="results/:id" element={<TestResults />} />
      </Routes>
    </div>
  )
}

function TestList() {
  const [tests, setTests] = useState(null)
  const [delId, setDelId] = useState(null)
  const [subj, setSubj] = useState('all')
  const load = () =>
    supabase.from('tests').select('*,questions(count),attempts(count)').order('is_free', { ascending: false }).order('created_at', { ascending: true })
      .then(({ data }) => setTests(data ?? []))
  useEffect(() => { load() }, [])

  async function toggle(t) {
    await supabase.from('tests').update({ published: !t.published }).eq('id', t.id)
    load()
  }
  async function saveField(t, field, value) {
    await supabase.from('tests').update({ [field]: value }).eq('id', t.id)
    load()
  }
  async function remove(id) {
    await supabase.from('tests').delete().eq('id', id)
    setDelId(null); load()
  }

  if (!tests) return <p>Ачаалж байна…</p>
  if (!tests.length) return <p className="muted">Сорил алга. <Link to="/admin/import">Шинэ сорил оруулах</Link></p>

  const hiddenCount = tests.filter((t) => !t.published).length
  const list = tests.filter((t) => subj === 'all' || (subj === 'hidden' ? !t.published : (t.subject ?? 'math') === subj))
  return (
    <>
    <div className="seg" style={{ marginBottom: 14 }}>
      <button className={subj === 'all' ? 'active' : ''} onClick={() => setSubj('all')}>Бүгд ({tests.length})</button>
      {SUBJECTS.map((s) => (
        <button key={s.id} className={subj === s.id ? 'active' : ''} onClick={() => setSubj(s.id)}>
          {s.icon} {s.name} ({tests.filter((t) => (t.subject ?? 'math') === s.id).length})
        </button>
      ))}
      {hiddenCount > 0 && <button className={subj === 'hidden' ? 'active' : ''} onClick={() => setSubj('hidden')}>🙈 Нуусан ({hiddenCount})</button>}
    </div>
    <div className="card table-wrap">
      <table>
        <thead><tr><th>Нэр</th><th>Хичээл</th><th>Даалгавар</th><th>Минут</th><th>Өгсөн</th><th>Төлөв</th><th>Үнэ</th><th></th></tr></thead>
        <tbody>
          {list.map((t) => (
            <tr key={t.id} className={t.published ? '' : 'row-hidden'}>
              <td data-label="Нэр"><input className="inline" defaultValue={t.title} onBlur={(e) => e.target.value !== t.title && saveField(t, 'title', e.target.value)} /></td>
              <td data-label="Хичээл">
                <select className="inline" value={t.subject ?? 'math'} onChange={(e) => saveField(t, 'subject', e.target.value)}>
                  {SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </td>
              <td data-label="Даалгавар">{t.questions?.[0]?.count ?? 0}</td>
              <td data-label="Минут"><input className="inline num" type="number" min="1" defaultValue={t.duration_min}
                onBlur={(e) => Number(e.target.value) !== t.duration_min && saveField(t, 'duration_min', Number(e.target.value))} /></td>
              <td data-label="Өгсөн">{t.attempts?.[0]?.count ?? 0}</td>
              <td data-label="Төлөв">
                <button className={'btn sm ' + (t.published ? 'ok' : 'ghost')} onClick={() => toggle(t)}
                  title={t.published ? 'Сурагчдаас түр нуух' : 'Сурагчдад дахин харуулах'}>
                  {t.published ? '👁 Харагдаж байна' : '🙈 Нуусан'}
                </button>
              </td>
              <td data-label="Үнэ">
                <button className={'btn sm ' + (t.is_free ? 'ok' : 'ghost')} onClick={() => saveField(t, 'is_free', !t.is_free)}>
                  {t.is_free ? 'Үнэгүй' : 'Төлбөртэй'}
                </button>
              </td>
              <td className="td-action">
                <Link to={`/admin/results/${t.id}`} className="btn sm ghost">Дүн</Link>{' '}
                <Link to={`/test/${t.id}`} className="btn sm ghost">Турших</Link>{' '}
                <button className="btn sm ghost" onClick={() => toggle(t)}>{t.published ? 'Түр нуух' : 'Харуулах'}</button>{' '}
                {delId === t.id
                  ? <><button className="btn sm danger" onClick={() => remove(t.id)}>Тийм, устга</button>{' '}
                      <button className="btn sm ghost" onClick={() => setDelId(null)}>Үгүй</button></>
                  : <button className="btn sm ghost" onClick={() => setDelId(t.id)}>Устгах</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Нэр, минутыг шууд засаад өөр газар дарахад хадгалагдана. "Түр нуух" дарвал сорил сурагчдад харагдахгүй, эхлүүлэх боломжгүй болно (даалгавар, дүн нь устахгүй). "Харуулах" дарвал буцаж гарна.
        "Үнэгүй" сорилыг эрхгүй сурагч ч өгнө. Хичээлийг сольж болно.</p>
    </div>
    </>
  )
}

const SAMPLE = `{
  "title": "ЭЕШ сорил №1",
  "subject": "math",
  "description": "Математикийн ерөнхий сорил",
  "duration_min": 100,
  "published": false,
  "questions": [
    {
      "section": "1",
      "text": "$x^2 - 5x + 6 = 0$ тэгшитгэлийн шийдүүдийн нийлбэрийг ол.",
      "options": ["$-5$", "$5$", "$6$", "$-6$", "$1$"],
      "answer": "B",
      "points": 1,
      "explanation": "Виетийн теоремоор $x_1 + x_2 = 5$."
    },
    {
      "section": "2",
      "label": "2.1",
      "text": "$x^2 - 7x + 12 = 0$ тэгшитгэлийн шийдүүд $x_1 = a$, $x_2 = b$ $(a < b)$. Шийдүүдийн үржвэр $\\\\overline{cd}$.",
      "blanks": { "a": "3", "b": "4", "c": "1", "d": "2" },
      "explanation": "$(x-3)(x-4)=0$, $x_1 x_2 = 12$."
    }
  ]
}`

function validate(p) {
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

function Import() {
  const [raw, setRaw] = useState('')
  const [parsed, setParsed] = useState(null)
  const [errs, setErrs] = useState([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  function check(text) {
    setRaw(text); setMsg('')
    if (!text.trim()) { setParsed(null); setErrs([]); return }
    try {
      const p = JSON.parse(text)
      if (Array.isArray(p.questions)) p.questions.forEach((q) => { if (q.options) q.answer = String(q.answer).toUpperCase() })
      setParsed(p); setErrs(validate(p))
    } catch (e) {
      setParsed(null); setErrs(['JSON бичлэг алдаатай: ' + e.message])
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    if (file) check(await file.text())
    e.target.value = ''
  }

  async function doImport() {
    setBusy(true); setMsg('')
    const { error } = await supabase.rpc('import_test', { p: parsed })
    setBusy(false)
    if (error) setErrs([error.message])
    else { setMsg(`"${parsed.title}" сорил амжилттай орлоо (${parsed.questions.length} даалгавар).`); setRaw(''); setParsed(null) }
  }

  return (
    <div>
      <div className="card">
        <p>Сорилын файлыг (<code>.json</code>) сонгох эсвэл доорх хэсэгт хуулж тавина уу. Томьёог <code>$...$</code> дотор бичнэ.
          Хичээл: <code>"subject": "math"</code> (математик) эсвэл <code>"subject": "physics"</code> (физик) — бичээгүй бол математик.</p>
        <div className="row gap wrap">
          <label className="btn">📄 Файл сонгох<input type="file" accept=".json,application/json" hidden onChange={onFile} /></label>
          <button className="btn ghost" onClick={() => check(SAMPLE)}>Жишээ харах</button>
        </div>
        <textarea rows={10} value={raw} onChange={(e) => check(e.target.value)} placeholder="JSON энд..." className="mono" />
        {errs.length > 0 && <ul className="error">{errs.map((e) => <li key={e}>{e}</li>)}</ul>}
        {msg && <p className="success">{msg} <Link to="/admin">Сорилууд руу</Link></p>}
        {parsed && !errs.length && (
          <button className="btn ok" disabled={busy} onClick={doImport}>
            {busy ? 'Оруулж байна…' : `Оруулах (${parsed.questions.length} даалгавар)`}
          </button>
        )}
      </div>

      {parsed && !errs.length && (
        <>
          <h3>Урьдчилан харах: {parsed.title} <span className="badge">{subjectOf(parsed.subject).name}</span></h3>
          {parsed.questions.map((q, i) => (
            <div className="card review" key={i}>
              <div className="qhead"><span className="qlabel">Даалгавар {q.label || i + 1}</span>
                <span className="muted small">{q.parts ? q.parts.reduce((s, p) => s + Number(p.points), 0) : q.points ?? (q.blanks ? Object.keys(q.blanks).length : 1)} оноо
                  {!q.blanks && <> · хариулт: <b>{q.answer}</b></>}</span></div>
              <MathText text={q.text} as="div" className="qtext" />
              {q.image_url && <img src={q.image_url} alt="" className="qimg" />}
              {q.options && (
                <div className="options readonly">
                  {q.options.map((o, j) => (
                    <div key={j} className={'option' + (LETTERS[j] === q.answer ? ' correct' : '')}>
                      <span className="opt-letter">{LETTERS[j]}</span><MathText text={o} />
                    </div>
                  ))}
                </div>
              )}
              {q.blanks && (
                <BlankInputs letters={Object.keys(q.blanks).sort()} value={Object.fromEntries(Object.entries(q.blanks).map(([k, v]) => [k, String(v)]))}
                  readOnly onChange={() => {}} />
              )}
              {q.explanation && <div className="explain"><b>Тайлбар: </b><MathText text={q.explanation} /></div>}
            </div>
          ))}
        </>
      )}
    </div>
  )
}

function csvDownload(name, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
}

function TestResults() {
  const { id } = useParams()
  const [test, setTest] = useState(null)
  const [rows, setRows] = useState(null)

  useEffect(() => {
    supabase.from('tests').select('*').eq('id', id).maybeSingle().then(({ data }) => setTest(data))
    supabase.from('attempts').select('id,score,max_score,started_at,submitted_at,profiles(full_name,school,grade,phone)')
      .eq('test_id', id).not('submitted_at', 'is', null).order('score', { ascending: false })
      .then(({ data }) => setRows(data ?? []))
  }, [id])

  if (!rows) return <p>Ачаалж байна…</p>
  const avg = rows.length ? rows.reduce((s, r) => s + Number(r.score), 0) / rows.length : 0

  return (
    <div>
      <div className="row between wrap">
        <h3>{test?.title} — дүн ({rows.length} оролдлого, дундаж {avg.toFixed(1)})</h3>
        <button className="btn ghost" disabled={!rows.length} onClick={() => csvDownload(`${test?.title || 'dun'}.csv`, [
          ['Нэр', 'Сургууль', 'Анги', 'Утас', 'Оноо', 'Нийт', 'Огноо'],
          ...rows.map((r) => [r.profiles?.full_name, r.profiles?.school, r.profiles?.grade, r.profiles?.phone,
            r.score, r.max_score, new Date(r.submitted_at).toLocaleString('mn-MN')]),
        ])}>⬇ Excel (CSV) татах</button>
      </div>
      {!rows.length ? <p className="muted">Одоогоор хэн ч өгөөгүй байна.</p> : (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>#</th><th>Нэр</th><th>Сургууль</th><th>Анги</th><th>Оноо</th><th>Огноо</th><th></th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id}>
                  <td data-label="#">{i + 1}</td><td data-label="Нэр">{r.profiles?.full_name}</td><td data-label="Сургууль">{r.profiles?.school}</td><td data-label="Анги">{r.profiles?.grade}</td>
                  <td data-label="Оноо"><span><b>{fmt(r.score)}</b> / {fmt(r.max_score)}</span></td>
                  <td data-label="Огноо">{new Date(r.submitted_at).toLocaleString('mn-MN')}</td>
                  <td className="td-action"><Link to={`/result/${r.id}`}>Харах</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Students() {
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    load()
  }, [])
  function load() {
    supabase.from('profiles').select('id,full_name,school,grade,phone,role,created_at,paid_until,attempts(count)')
      .order('created_at', { ascending: false }).then(({ data }) => setRows(data ?? []))
  }
  if (!rows) return <p>Ачаалж байна…</p>
  const list = rows.filter((r) => `${r.full_name} ${r.school}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <input className="search" placeholder="Нэр, сургуулиар хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Нэр</th><th>Сургууль</th><th>Анги</th><th>Утас</th><th>Өгсөн сорил</th><th>Бүртгүүлсэн</th><th>Эрх</th><th></th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td data-label="Нэр"><span>{r.full_name} {r.role === 'admin' && <span className="badge">багш</span>}</span></td>
                <td data-label="Сургууль">{r.school}</td><td data-label="Анги">{r.grade}</td><td data-label="Утас">{r.phone}</td>
                <td data-label="Өгсөн сорил">{r.attempts?.[0]?.count ?? 0}</td>
                <td data-label="Бүртгүүлсэн">{new Date(r.created_at).toLocaleDateString('mn-MN')}</td>
                <td data-label="Эрх">{r.paid_until && new Date(r.paid_until) > new Date()
                  ? <span className="badge ok">{fmtDate(r.paid_until)} хүртэл</span> : <span className="muted small">—</span>}</td>
                <td className="td-action">{r.role !== 'admin' && <GrantButton student={r} onDone={load} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Нийт {rows.length} хэрэглэгч</p>
    </div>
  )
}
