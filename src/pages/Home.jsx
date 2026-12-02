import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth, canStartTest, fmtDate } from '../auth.jsx'
import { SITE_NAME, SITE_TAGLINE } from '../config'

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
        <div className="container narrow center">
          <h1>{SITE_NAME}</h1>
          <p className="lead">{SITE_TAGLINE}</p>
          <ul className="features">
            <li>⏱ Жинхэнэ шалгалт шиг цаг хэмжинэ</li>
            <li>✅ Дуусмагц оноо, зөв хариулт, тайлбар гарна</li>
            <li>📈 Өмнөх дүнгээ хадгалж, ахицаа харна</li>
            <li>🎁 Бүртгүүлэхэд эхний сорил үнэгүй</li>
          </ul>
          <div className="row center gap">
            <Link to="/register" className="btn lg">Бүртгүүлэх</Link>
            <Link to="/login" className="btn ghost lg">Нэвтрэх</Link>
          </div>
          <p className="muted" style={{ marginTop: 20 }}><Link to="/pricing">Үнийн мэдээлэл →</Link></p>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <AccessBanner />
      <h2>Сорилууд</h2>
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
              <p className="meta">{t.question_count ?? 0} даалгавар · {t.duration_min} минут</p>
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
