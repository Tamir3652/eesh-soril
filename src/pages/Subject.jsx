import { useMemo, useState } from 'react'
import { Link, NavLink, useParams, Navigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { SUBJECTS } from '../config'
import { useTests } from '../useTests'
import TestCard from '../components/TestCard.jsx'

// Нэг хичээлийн бүх сорил
export default function Subject() {
  const { id } = useParams()
  const { user } = useAuth()
  const subject = SUBJECTS.find((s) => s.id === id)
  const { tests, best } = useTests(user, subject?.id)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (tests ?? []).filter((t) =>
      (!s || t.title.toLowerCase().includes(s) || (t.description ?? '').toLowerCase().includes(s)) &&
      (filter === 'all' || (filter === 'new' ? !best[t.id] : !!best[t.id])))
  }, [tests, best, q, filter])

  if (!subject) return <Navigate to="/" replace />

  return (
    <div className="container">
      <p className="small"><Link to="/">← Бүх хичээл</Link></p>
      <div className="tabs">
        {SUBJECTS.map((s) => <NavLink key={s.id} to={`/subject/${s.id}`}>{s.icon} {s.name}</NavLink>)}
      </div>
      <div className="page-title">
        <h2>{subject.name}: бүх сорил {tests && <span className="muted count">({tests.length})</span>}</h2>
      </div>
      <div className="row gap wrap toolbar">
        <input className="search" placeholder="Сорил хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="seg">
          {[['all', 'Бүгд'], ['new', 'Өгөөгүй'], ['done', 'Өгсөн']].map(([k, label]) => (
            <button key={k} className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
      </div>
      {tests === null && <p>Ачаалж байна…</p>}
      {tests?.length === 0 && <p className="muted">{subject.name}ийн сорил одоогоор алга байна. Удахгүй нэмэгдэнэ.</p>}
      {tests?.length > 0 && shown.length === 0 && <p className="muted">Тохирох сорил олдсонгүй.</p>}
      <div className="grid">
        {shown.map((t) => <TestCard key={t.id} test={t} best={best[t.id]} />)}
      </div>
    </div>
  )
}
