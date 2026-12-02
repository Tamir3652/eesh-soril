import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth, canStartTest, fmtDate } from '../auth.jsx'
import MathText from '../components/MathText.jsx'
import { LETTERS } from './TakeTest.jsx'

export const fmt = (n) => (n == null ? '-' : Number(n).toString())

function AccessBanner() {
  const { isAdmin, hasPlan, paidUntil, access } = useAuth()
  if (isAdmin || !access) return null
  if (hasPlan) {
    const days = Math.ceil((paidUntil - new Date()) / 86400000)
    return (
      <div className="banner ok">
        ✅ Таны эрх <b>{fmtDate(paidUntil)}</b> хүртэл идэвхтэй ({days} хоног үлдсэн).
        {days <= 5 && <> <Link to="/pricing">Сунгах</Link></>}
      </div>
    )
  }
  if (!access.free_used) {
    return (
      <div className="banner info">
        🎁 Танд <b>1 үнэгүй сорил</b> өгөх эрх байна. Дурын сорилоо сонгоод эхлээрэй!
      </div>
    )
  }
  return (
    <div className="banner warn">
      <span>🔒 Үнэгүй сорилоо ашигласан байна. Бүх сорилыг хязгааргүй өгөхийн тулд эрх аваарай.</span>
      <Link to="/pricing" className="btn sm">Эрх авах</Link>
    </div>
  )
}

const DEMO = {
  text: '$\\log_2 x + \\log_2 (x - 2) = 3$ тэгшитгэлийг бод.',
  options: ['$2$', '$-2$', '$4$', '$6$', '$8$'],
  answer: 2,
  explanation: '$x(x-2) = 8$ тул $x = 4$ эсвэл $x = -2$. Логарифм тодорхойлогдохын тулд $x > 2$ байх ёстой, иймд $x = 4$.',
}

// Зочин шууд бодож үзэх жишээ даалгавар
function DemoQuestion() {
  const [pick, setPick] = useState(null)
  const done = pick !== null
  const right = pick === DEMO.answer
  return (
    <div className="demo" aria-label="Жишээ даалгавар">
      <div className="demo-top">
        <span>Жишээ даалгавар</span>
        <span className="demo-timer">1:39:42</span>
      </div>
      <MathText text={DEMO.text} as="div" className="qtext" />
      <div className={'options' + (done ? ' readonly' : '')}>
        {DEMO.options.map((o, i) => {
          const cls = !done ? '' : i === DEMO.answer ? ' correct' : i === pick ? ' sel-wrong' : ''
          return (
            <button key={i} className={'option' + cls} disabled={done} onClick={() => setPick(i)}>
              <span className="opt-letter">{LETTERS[i]}</span><MathText text={o} />
            </button>
          )
        })}
      </div>
      {done && (
        <div className={'demo-result ' + (right ? 'right' : 'wrong')}>
          <b>{right ? 'Зөв байна!' : 'Буруу байна.'}</b> <MathText text={DEMO.explanation} />
          <div className="row gap wrap" style={{ marginTop: 12 }}>
            <Link to="/register" className="btn sm">Бүртгүүлээд бүтэн сорил өгөх</Link>
            <button className="btn sm ghost" onClick={() => setPick(null)}>Дахин оролдох</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Home() {
  const auth = useAuth()
  const { user } = auth
  const [tests, setTests] = useState(null)
  const [done, setDone] = useState({})

  useEffect(() => {
    if (!user) return
    supabase.from('tests').select('id,title,description,duration_min,published,is_free,question_count')
      .eq('published', true).order('created_at', { ascending: false })
      .then(({ data }) => setTests(data ?? []))
    supabase.from('attempts').select('test_id,score,max_score,submitted_at')
      .eq('user_id', user.id).not('submitted_at', 'is', null)
      .then(({ data }) => {
        const best = {}
        for (const a of data ?? []) {
          if (!best[a.test_id] || a.score > best[a.test_id].score) best[a.test_id] = a
        }
        setDone(best)
      })
  }, [user])

  if (!user) {
    return (
      <div className="hero">
        <div className="container hero-grid">
          <div>
            <h1>Математикийн ЭЕШ-д сорилоор бэлд</h1>
            <p className="lead">Жинхэнэ шалгалт шиг цагтай сорил өгч, алдсан даалгавар бүрийнхээ тайлбарыг шууд хар.</p>
            <div className="hero-actions">
              <Link to="/register" className="btn lg">Үнэгүй сорил өгөх</Link>
              <Link to="/login" className="btn ghost lg">Нэвтрэх</Link>
            </div>
            <ul className="hero-facts">
              <li><b>1</b> Бүртгүүлэхэд эхний сорил үнэгүй</li>
              <li><b>A–E</b> ЭЕШ-ийн загвараар сонгох ба нөхөх даалгавар</li>
              <li><b>100'</b> Жинхэнэ шалгалт шиг цаг хэмжинэ</li>
            </ul>
            <p className="muted small" style={{ marginTop: 24 }}><Link to="/pricing">Эрхийн багц, үнэ</Link></p>
          </div>
          <DemoQuestion />
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <AccessBanner />
      <div className="page-title"><h2>Сорилууд</h2></div>
      {tests === null && <p>Ачаалж байна…</p>}
      {tests?.length === 0 && <p className="muted">Одоогоор нээлттэй сорил алга байна.</p>}
      <div className="grid">
        {tests?.map((t) => {
          const b = done[t.id]
          const open = canStartTest(t, auth)
          return (
            <div className={'card test-card' + (open ? '' : ' locked')} key={t.id}>
              <div className="row between">
                <h3>{t.title}</h3>
                {t.is_free && <span className="badge ok">Үнэгүй</span>}
              </div>
              {t.description && <p className="muted">{t.description}</p>}
              <div className="meta"><span className="chip">{t.question_count ?? 0} даалгавар</span><span className="chip">{t.duration_min} минут</span></div>
              {b && <p className="badge ok">Хамгийн өндөр: {fmt(b.score)} / {fmt(b.max_score)}</p>}
              {open
                ? <Link to={`/test/${t.id}`} className="btn">{b ? 'Дахин өгөх' : 'Эхлэх'}</Link>
                : <Link to="/pricing" className="btn ghost">🔒 Эрх авах</Link>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
