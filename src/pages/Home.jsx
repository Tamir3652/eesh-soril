import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth.jsx'
import { SITE_NAME, SITE_TAGLINE } from '../config'

export default function Home() {
  const { user } = useAuth()
  const [tests, setTests] = useState(null)
  const [done, setDone] = useState({})

  useEffect(() => {
    if (!user) return
    supabase.from('tests').select('id,title,description,duration_min,published,questions(count)')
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
          </ul>
          <div className="row center gap">
            <Link to="/register" className="btn lg">Үнэгүй бүртгүүлэх</Link>
            <Link to="/login" className="btn ghost lg">Нэвтрэх</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <h2>Сорилууд</h2>
      {tests === null && <p>Ачаалж байна…</p>}
      {tests?.length === 0 && <p className="muted">Одоогоор нээлттэй сорил алга байна.</p>}
      <div className="grid">
        {tests?.map((t) => {
          const b = done[t.id]
          return (
            <div className="card test-card" key={t.id}>
              <h3>{t.title}</h3>
              {t.description && <p className="muted">{t.description}</p>}
              <p className="meta">
                {t.questions?.[0]?.count ?? 0} даалгавар · {t.duration_min} минут
              </p>
              {b && <p className="badge ok">Хамгийн өндөр: {fmt(b.score)} / {fmt(b.max_score)}</p>}
              <Link to={`/test/${t.id}`} className="btn">{b ? 'Дахин өгөх' : 'Эхлэх'}</Link>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export const fmt = (n) => (n == null ? '-' : Number(n).toString())
