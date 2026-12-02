import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, fmtDate } from '../auth.jsx'
import { SUBJECTS } from '../config'
import { useTests } from '../useTests'
import TestCard from '../components/TestCard.jsx'
import MathText from '../components/MathText.jsx'
import { LETTERS } from './TakeTest.jsx'

export { fmt } from '../components/TestCard.jsx'

function AccessBanner() {
  const { isAdmin, hasPlan, paidUntil, access } = useAuth()
  if (isAdmin || !access) return null
  if (hasPlan) {
    const days = Math.ceil((paidUntil - new Date()) / 86400000)
    return (
      <div className={'banner ' + (days <= 5 ? 'warn' : 'ok')}>
        <span>{days <= 5 ? '⏳' : '✅'} Таны эрх <b>{fmtDate(paidUntil)}</b> хүртэл идэвхтэй ({days} хоног үлдсэн).
          {days <= 5 && ' Удахгүй дуусах тул сунгаарай.'}</span>
        <Link to="/pricing" className={'btn sm' + (days <= 5 ? '' : ' ghost')}>Эрх сунгах</Link>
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

const PICK_KEY = 'eesh-subject'
function loadPick() {
  try { return localStorage.getItem(PICK_KEY) || 'all' } catch { return 'all' }
}

// Хажуу тийш гүйлгэдэг нэг хичээлийн мөр
function SubjectRow({ subject, tests, best }) {
  const ref = useRef(null)
  const [edge, setEdge] = useState({ start: true, end: true })
  const update = () => {
    const el = ref.current
    if (!el) return
    setEdge({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
  }
  useEffect(() => {
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [tests])
  const go = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' })

  return (
    <section className="subject-row">
      <div className="row between subject-head">
        <h3><span className="subject-icon">{subject.icon}</span>{subject.name} <span className="muted count">{tests.length}</span></h3>
        <div className="row gap">
          <button className="arrow" aria-label="Өмнөх" disabled={edge.start} onClick={() => go(-1)}>‹</button>
          <button className="arrow" aria-label="Дараах" disabled={edge.end} onClick={() => go(1)}>›</button>
          <Link to={`/subject/${subject.id}`} className="see-all">Бүгдийг харах →</Link>
        </div>
      </div>
      {tests.length === 0
        ? <p className="muted empty-row">{subject.name}ийн сорил удахгүй нэмэгдэнэ.</p>
        : (
          <div className="scroller" ref={ref} onScroll={update}>
            {tests.slice(0, 12).map((t) => <TestCard key={t.id} test={t} best={best[t.id]} />)}
            {tests.length > 12 && (
              <Link to={`/subject/${subject.id}`} className="card more-card">
                <b>+{tests.length - 12}</b><span>Бүгдийг харах</span>
              </Link>
            )}
          </div>
        )}
    </section>
  )
}

export default function Home() {
  const { user } = useAuth()
  const { tests, best } = useTests(user)
  const [pick, setPick] = useState(loadPick)
  const choose = (id) => {
    setPick(id)
    try { localStorage.setItem(PICK_KEY, id) } catch { /* хадгалахгүй байж болно */ }
  }

  if (!user) {
    return (
      <div className="hero">
        <div className="container hero-grid">
          <div>
            <h1>Математик, физикийн ЭЕШ-д сорилоор бэлд</h1>
            <p className="lead">Жинхэнэ шалгалт шиг цагтай сорил өгч, алдсан даалгавар бүрийнхээ тайлбарыг шууд хар.</p>
            <div className="hero-actions">
              <Link to="/register" className="btn lg">Үнэгүй сорил өгөх</Link>
              <Link to="/login" className="btn ghost lg">Нэвтрэх</Link>
            </div>
            <ul className="hero-facts">
              <li><b>2</b> Математик, физик — хичээлээ сонгоод сорил өг</li>
              <li><b>1</b> Бүртгүүлэхэд эхний сорил үнэгүй</li>
              <li><b>A–E</b> ЭЕШ-ийн загвараар сонгох ба нөхөх даалгавар</li>
            </ul>
            <p className="muted small" style={{ marginTop: 24 }}><Link to="/pricing">Эрхийн багц, үнэ</Link></p>
          </div>
          <DemoQuestion />
        </div>
      </div>
    )
  }

  const shown = SUBJECTS.filter((s) => pick === 'all' || s.id === pick)
  return (
    <div className="container">
      <AccessBanner />
      <div className="page-title"><h2>Сорилууд</h2></div>
      <div className="seg subject-pick" role="tablist" aria-label="Хичээл сонгох">
        <button role="tab" aria-selected={pick === 'all'} className={pick === 'all' ? 'active' : ''} onClick={() => choose('all')}>Бүх хичээл</button>
        {SUBJECTS.map((s) => (
          <button key={s.id} role="tab" aria-selected={pick === s.id} className={pick === s.id ? 'active' : ''} onClick={() => choose(s.id)}>
            {s.icon} {s.name}
          </button>
        ))}
      </div>
      {tests === null && <p>Ачаалж байна…</p>}
      {tests && shown.map((s) => (
        <SubjectRow key={s.id} subject={s} tests={tests.filter((t) => (t.subject ?? 'math') === s.id)} best={best} />
      ))}
    </div>
  )
}
