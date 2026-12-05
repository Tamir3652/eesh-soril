import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, canStartTest } from '../auth.jsx'

export const fmt = (n) => (n == null ? '-' : Number(n).toString())

// Эрхгүй хүн төлбөртэй сорил дээр дарахад гарах санал
export function NeedPlanModal({ test, onClose }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="card modal" role="dialog" aria-modal="true" aria-labelledby="need-plan-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="need-plan-title">🔒 Эрх авах шаардлагатай</h3>
        <p><b>{test.title}</b> сорил эрхтэй сурагчдад нээлттэй.</p>
        <p className="muted">Эрх аваад математик, физикийн бүх сорилыг хязгааргүй өгч, даалгавар бүрийн бодолтын тайлбарыг хараарай. "Үнэгүй" гэсэн сорилуудыг эрхгүй ч өгч болно.</p>
        <div className="row gap wrap" style={{ marginTop: 16 }}>
          <Link to="/pricing" className="btn">Эрх авах</Link>
          <button className="btn ghost" onClick={onClose}>Болих</button>
        </div>
      </div>
    </div>
  )
}

export default function TestCard({ test: t, best: b }) {
  const auth = useAuth()
  const open = canStartTest(t, auth)
  const [offer, setOffer] = useState(false)
  return (
    <div className={'card test-card' + (open ? '' : ' locked')} onClick={open ? undefined : () => setOffer(true)}>
      <div className="row between">
        <h3>{t.title}</h3>
        {t.is_free ? <span className="badge ok">Үнэгүй</span> : !open && <span className="badge">🔒 Эрхтэй</span>}
      </div>
      {t.description && <p className="muted clamp">{t.description}</p>}
      <div className="meta"><span className="chip">{t.question_count ?? 0} даалгавар</span><span className="chip">{t.duration_min} минут</span></div>
      {b && <p className="badge ok">Хамгийн өндөр: {fmt(b.score)} / {fmt(b.max_score)}</p>}
      {open
        ? <Link to={`/test/${t.id}`} className="btn">{b ? 'Дахин өгөх' : 'Эхлэх'}</Link>
        : <button className="btn ghost" onClick={(e) => { e.stopPropagation(); setOffer(true) }}>🔒 Эхлэх</button>}
      {offer && <NeedPlanModal test={t} onClose={(e) => { e?.stopPropagation(); setOffer(false) }} />}
    </div>
  )
}
