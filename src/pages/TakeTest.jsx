import { useEffect, useRef, useState, useCallback } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import MathText from '../components/MathText.jsx'
import { useAuth } from '../auth.jsx'
import BlankInputs from '../components/BlankInputs.jsx'
import { isAnswered } from '../scoring.js'

import { LETTERS } from '../validateTest.js'
export { LETTERS }

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(r).padStart(2, '0')}`
}

export default function TakeTest() {
  const { id } = useParams()
  const nav = useNavigate()
  const [test, setTest] = useState(null)
  const [questions, setQuestions] = useState([])
  const [attempt, setAttempt] = useState(null)
  const [answers, setAnswers] = useState({})
  const [current, setCurrent] = useState(0)
  const [left, setLeft] = useState(null)
  const [err, setErr] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [needPlan, setNeedPlan] = useState(false)
  const { refreshProfile } = useAuth()
  const answersRef = useRef(answers)
  useEffect(() => { answersRef.current = answers }, [answers])
  const submittedRef = useRef(false)

  useEffect(() => {
    (async () => {
      const { data: t, error } = await supabase.from('tests').select('*,question_count').eq('id', id).maybeSingle()
      if (error || !t) return setErr('Тест олдсонгүй.')
      setTest(t)
    })()
  }, [id])

  async function loadQuestions() {
    const { data: qs } = await supabase.from('questions')
      .select('id,position,section,label,kind,text,image_url,options,points')
      .eq('test_id', id).order('position')
    setQuestions(qs ?? [])
  }

  const storageKey = attempt ? `answers-${attempt.id}` : null

  async function start() {
    setErr('')
    const { data, error } = await supabase.rpc('start_attempt', { p_test: id })
    if (error) {
      if (error.message.includes('NEED_PLAN')) return setNeedPlan(true)
      return setErr(error.message)
    }
    await loadQuestions()
    refreshProfile()
    let saved = {}
    try { saved = JSON.parse(localStorage.getItem(`answers-${data.id}`) || '{}') } catch { /* ignore */ }
    setAnswers({ ...(data.answers || {}), ...saved })
    setAttempt(data)
  }

  const submit = useCallback(async () => {
    if (!attempt || submittedRef.current) return
    submittedRef.current = true
    setSubmitting(true)
    const { error } = await supabase.rpc('submit_attempt', { p_attempt: attempt.id, p_answers: answersRef.current })
    if (error) {
      submittedRef.current = false
      setSubmitting(false)
      return setErr('Илгээхэд алдаа гарлаа: ' + error.message + '. Интернэтээ шалгаад дахин дарна уу.')
    }
    try { localStorage.removeItem(`answers-${attempt.id}`) } catch { /* ignore */ }
    nav(`/result/${attempt.id}`, { replace: true })
  }, [attempt, nav])

  // Цаг хэмжигч
  useEffect(() => {
    if (!attempt || !test) return
    const end = new Date(attempt.started_at).getTime() + test.duration_min * 60000
    const tick = () => {
      const s = (end - Date.now()) / 1000
      setLeft(s)
      if (s <= 0) submit()
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [attempt, test, submit])

  // Хариултыг төхөөрөмж дээр болон 20 секунд тутамд сервер дээр хадгална
  useEffect(() => {
    if (storageKey) try { localStorage.setItem(storageKey, JSON.stringify(answers)) } catch { /* ignore */ }
  }, [answers, storageKey])
  useEffect(() => {
    if (!attempt) return
    const t = setInterval(() => {
      if (!submittedRef.current) supabase.rpc('save_answers', { p_attempt: attempt.id, p_answers: answersRef.current })
    }, 20000)
    return () => clearInterval(t)
  }, [attempt])

  const setAnswer = (qid, val) => setAnswers((a) => ({ ...a, [qid]: val }))

  // Хариулт сонгомогц дараагийн даалгавар руу автоматаар шилжинэ
  const advanceTimer = useRef(null)
  useEffect(() => () => clearTimeout(advanceTimer.current), [])
  function goNext() {
    clearTimeout(advanceTimer.current)
    setCurrent((c) => (c < questions.length - 1 ? c + 1 : c))
  }
  function choose(qid, letter, selected) {
    setAnswer(qid, selected ? '' : letter)
    if (selected) return
    clearTimeout(advanceTimer.current)
    // Сонголтыг харуулахын тулд богино хугацаа хүлээгээд шилжинэ
    advanceTimer.current = setTimeout(goNext, 350)
  }

  if (err && !test) return <div className="container"><p className="error">{err}</p></div>
  if (!test) return <div className="container">Ачаалж байна…</div>

  if (!attempt) {
    return (
      <div className="container narrow">
        <div className="card">
          <h2>{test.title}</h2>
          {test.description && <p>{test.description}</p>}
          <ul className="rules">
            <li><b>{test.question_count}</b> даалгавар</li>
            <li>Хугацаа: <b>{test.duration_min} минут</b>. Цаг дуусахад автоматаар илгээгдэнэ.</li>
            <li>Хариултууд хадгалагдана. Хуудас хаагдвал дахин орж үргэлжлүүлж болно.</li>
            {test.subject === 'physics' && (
              <li>Хүндийн хүчний хурдатгалыг <b>g = 10 м/с²</b> гэж аваарай. Зургийг бодит хэмжээгээр өгөөгүй.</li>
            )}
          </ul>
          {err && <p className="error">{err}</p>}
          {needPlan ? (
            <div className="banner warn">
              <span>🔒 Үнэгүй сорилоо ашигласан тул энэ сорилыг өгөхийн тулд эрх авах шаардлагатай.</span>
              <Link to="/pricing" className="btn sm">Эрх авах</Link>
            </div>
          ) : (
            <button className="btn lg" onClick={start} disabled={!test.question_count}>Сорил эхлүүлэх</button>
          )}
        </div>
      </div>
    )
  }

  const q = questions[current]
  if (!q) return <div className="container">Даалгавар ачаалж байна…</div>
  const answeredCount = questions.filter((x) => isAnswered(x, answers[x.id])).length
  const low = left != null && left < 300

  return (
    <div className="container test-layout">
      <div className="test-top">
        <div>
          <b>{test.title}</b>
          <div className="muted small">{answeredCount} / {questions.length} хариулсан</div>
          <div className="progress"><span style={{ width: `${(answeredCount / questions.length) * 100}%` }} /></div>
        </div>
        <div className={'timer' + (low ? ' low' : '')}>⏱ {left == null ? '--' : formatTime(left)}</div>
      </div>

      <div className="test-body">
        <aside className="qnav">
          {questions.map((x, i) => (
            <button key={x.id}
              className={'qnum' + (i === current ? ' cur' : '') + (isAnswered(x, answers[x.id]) ? ' done' : '')}
              onClick={() => { clearTimeout(advanceTimer.current); setCurrent(i) }}>
              {x.label || i + 1}
            </button>
          ))}
        </aside>

        <section className="card question">
          <div className="qhead">
            <span className="qlabel">Даалгавар {q.label || current + 1}</span>
            <span className="muted small">{Number(q.points)} оноо</span>
          </div>
          <MathText text={q.text} as="div" className="qtext" />
          {q.image_url && <img src={q.image_url} alt="" className="qimg" />}

          {q.kind === 'choice' ? (
            <div className="options">
              {(q.options || []).map((opt, i) => {
                const L = LETTERS[i]
                const sel = answers[q.id] === L
                return (
                  <button key={L} className={'option' + (sel ? ' sel' : '')}
                    onClick={() => choose(q.id, L, sel)}>
                    <span className="opt-letter">{L}</span>
                    <MathText text={opt} />
                  </button>
                )
              })}
            </div>
          ) : q.kind === 'blanks' ? (
            <div className="blanks-wrap">
              <p className="muted small">Үсэг бүрийн нүдэнд нэг оронтой тоо бичнэ.</p>
              <BlankInputs key={q.id} letters={q.options || []} value={answers[q.id]}
                onChange={(val) => setAnswer(q.id, val)}
                onComplete={() => { clearTimeout(advanceTimer.current); advanceTimer.current = setTimeout(goNext, 350) }} />
            </div>
          ) : (
            <label className="input-answer">
              Хариулт:
              <input value={answers[q.id] ?? ''} onChange={(e) => setAnswer(q.id, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (answers[q.id] ?? '') !== '') goNext() }}
                enterKeyHint="next"
                placeholder="Хариултаа бичнэ үү" inputMode="decimal" />
            </label>
          )}

          <div className="row between">
            <button className="btn ghost" disabled={current === 0} onClick={() => { clearTimeout(advanceTimer.current); setCurrent(current - 1) }}>← Өмнөх</button>
            {current < questions.length - 1
              ? <button className="btn" onClick={goNext}>Дараах →</button>
              : <button className="btn ok" onClick={() => setConfirming(true)}>Дуусгах</button>}
          </div>
        </section>
      </div>

      <div className="row center" style={{ marginTop: 16 }}>
        <button className="btn ok" onClick={() => setConfirming(true)}>Сорил дуусгаж илгээх</button>
      </div>
      {err && <p className="error center">{err}</p>}

      {confirming && (
        <div className="modal-bg" onClick={() => !submitting && setConfirming(false)}>
          <div className="card modal" onClick={(e) => e.stopPropagation()}>
            <h3>Сорилоо илгээх үү?</h3>
            <p>
              {questions.length - answeredCount > 0
                ? <>Хариулаагүй <b>{questions.length - answeredCount}</b> даалгавар байна.</>
                : 'Бүх даалгаварт хариулсан байна.'}{' '}
              Илгээсний дараа өөрчлөх боломжгүй.
            </p>
            <div className="row gap end">
              <button className="btn ghost" disabled={submitting} onClick={() => setConfirming(false)}>Буцах</button>
              <button className="btn ok" disabled={submitting} onClick={submit}>{submitting ? 'Илгээж байна…' : 'Илгээх'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
