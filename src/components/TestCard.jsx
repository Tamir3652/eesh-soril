import { Link } from 'react-router-dom'
import { useAuth, canStartTest } from '../auth.jsx'

export const fmt = (n) => (n == null ? '-' : Number(n).toString())

export default function TestCard({ test: t, best: b }) {
  const auth = useAuth()
  const open = canStartTest(t, auth)
  return (
    <div className={'card test-card' + (open ? '' : ' locked')}>
      <div className="row between">
        <h3>{t.title}</h3>
        {t.is_free && <span className="badge ok">Үнэгүй</span>}
      </div>
      {t.description && <p className="muted clamp">{t.description}</p>}
      <div className="meta"><span className="chip">{t.question_count ?? 0} даалгавар</span><span className="chip">{t.duration_min} минут</span></div>
      {b && <p className="badge ok">Хамгийн өндөр: {fmt(b.score)} / {fmt(b.max_score)}</p>}
      {open
        ? <Link to={`/test/${t.id}`} className="btn">{b ? 'Дахин өгөх' : 'Эхлэх'}</Link>
        : <Link to="/pricing" className="btn ghost">🔒 Эрх авах</Link>}
    </div>
  )
}
