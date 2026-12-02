import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import MathText from '../components/MathText.jsx'
import { LETTERS } from './TakeTest.jsx'
import { fmt } from './Home.jsx'

import BlankInputs from '../components/BlankInputs.jsx'
import { scoreQuestion, parseBlanksKey } from '../scoring.js'

const earned = (q, given, key) => scoreQuestion(q, key, given)

export default function Result() {
  const { id } = useParams()
  const [attempt, setAttempt] = useState(null)
  const [test, setTest] = useState(null)
  const [questions, setQuestions] = useState([])
  const [keys, setKeys] = useState({})
  const [err, setErr] = useState('')

  useEffect(() => {
    (async () => {
      const { data: a } = await supabase.from('attempts').select('*').eq('id', id).maybeSingle()
      if (!a || !a.submitted_at) return setErr('Дүн олдсонгүй.')
      setAttempt(a)
      const [{ data: t }, { data: qs }, { data: rv, error }] = await Promise.all([
        supabase.from('tests').select('*').eq('id', a.test_id).maybeSingle(),
        supabase.from('questions').select('*').eq('test_id', a.test_id).order('position'),
        supabase.rpc('attempt_review', { p_attempt: id }),
      ])
      if (error) setErr(error.message)
      setTest(t); setQuestions(qs ?? [])
      setKeys(Object.fromEntries((rv ?? []).map((r) => [r.question_id, r])))
    })()
  }, [id])

  if (err && !attempt) return <div className="container"><p className="error">{err}</p></div>
  if (!attempt) return <div className="container">Ачаалж байна…</div>

  const pct = attempt.max_score ? Math.round((attempt.score / attempt.max_score) * 100) : 0
  const mins = Math.round((new Date(attempt.submitted_at) - new Date(attempt.started_at)) / 60000)

  return (
    <div className="container narrow-wide">
      <div className="card result-head">
        <div>
          <h2>{test?.title ?? 'Сорил'}</h2>
          <p className="muted">Зарцуулсан хугацаа: {mins} минут</p>
        </div>
        <div className="center">
          <div className="score-circle" style={{ '--p': pct }}>
            <span>{fmt(attempt.score)}<small>/ {fmt(attempt.max_score)} оноо</small></span>
          </div>
          <div className="score-pct">{pct}%</div>
        </div>
      </div>

      <h3>Даалгавар бүрээр</h3>
      <div className="review-summary">
        <span className="badge ok">Бүрэн зөв: {questions.filter((q) => earned(q, attempt.answers?.[q.id], keys[q.id]?.correct_answer) === Number(q.points)).length}</span>
        <span className="badge">Нийт: {questions.length}</span>
      </div>
      {questions.map((q, i) => {
        const given = attempt.answers?.[q.id] ?? ''
        const k = keys[q.id]
        const got = earned(q, given, k?.correct_answer)
        const ok = got === Number(q.points)
        const partial = !ok && got > 0
        return (
          <div key={q.id} className={'card review ' + (ok ? 'right' : partial ? 'partial' : 'wrong')}>
            <div className="qhead">
              <span className="qlabel">{ok ? '✅' : partial ? '🟡' : '❌'} Даалгавар {q.label || i + 1}</span>
              <span className="muted small">{Number(got)} / {Number(q.points)} оноо</span>
            </div>
            <MathText text={q.text} as="div" className="qtext" />
            {q.image_url && <img src={q.image_url} alt="" className="qimg" />}
            {q.kind === 'choice' ? (
              <div className="options readonly">
                {(q.options || []).map((opt, j) => {
                  const L = LETTERS[j]
                  const cls = L === k?.correct_answer ? ' correct' : L === given ? ' sel-wrong' : ''
                  return (
                    <div key={L} className={'option' + cls}>
                      <span className="opt-letter">{L}</span><MathText text={opt} />
                    </div>
                  )
                })}
              </div>
            ) : q.kind === 'blanks' ? (
              <BlankInputs letters={q.options || []} value={given} readOnly keyValues={parseBlanksKey(k?.correct_answer)} onChange={() => {}} />
            ) : (
              <p>Таны хариулт: <b>{given || '—'}</b> · Зөв хариулт: <b>{k?.correct_answer?.split('|')[0]}</b></p>
            )}
            {q.kind === 'choice' && !given && <p className="muted small">Хариулаагүй</p>}
            {k?.explanation && (
              <div className="explain"><b>Тайлбар: </b><MathText text={k.explanation} /></div>
            )}
          </div>
        )
      })}
      <div className="row center gap">
        <Link to="/" className="btn">Бусад сорил</Link>
        <Link to="/my" className="btn ghost">Миний дүнгүүд</Link>
      </div>
    </div>
  )
}
