import { Link } from 'react-router-dom'
import { useAuth, fmtDate } from '../auth.jsx'

// Сурагчийн эрхийн төлөв: үлдсэн хоног, дуусах огноо, сунгах товч — нүүр хуудас, Миний хуудас-д
export default function PlanStatus({ className = '' }) {
  const { isAdmin, hasPlan, paidUntil, access } = useAuth()
  if (isAdmin || !access) return null

  let num, unit, title, sub, cta, tone, pct
  if (hasPlan) {
    const days = Math.max(0, Math.ceil((paidUntil - new Date()) / 86400000))
    num = days; unit = 'хоног үлдсэн'
    title = days <= 5 ? 'Эрх удахгүй дуусна' : 'Эрх идэвхтэй'
    sub = `${fmtDate(paidUntil)} хүртэл бүх сорил нээлттэй`
    cta = { to: '/pricing', label: 'Эрх сунгах', ghost: days > 5 }
    tone = days <= 5 ? 'low' : 'ok'
    pct = Math.min(100, Math.round((days / 30) * 100))
  } else if (!access.free_used) {
    num = 1; unit = 'үнэгүй сорил'
    title = 'Эхний сорил үнэгүй'; sub = 'Дурын сорилоо сонгоод эхлээрэй'
    cta = { to: '/pricing', label: 'Багцууд', ghost: true }
    tone = 'info'
  } else {
    num = 0; unit = 'хоног'
    title = 'Эрхгүй байна'; sub = 'Бүх сорилыг хязгааргүй өгөхийн тулд эрх аваарай'
    cta = { to: '/pricing', label: 'Эрх авах', ghost: false }
    tone = 'low'
  }

  return (
    <div className={`plan-status tone-${tone} ${className}`}>
      <div className="ps-count">
        <span className="ps-num">{num}</span>
        <span className="ps-unit">{unit}</span>
      </div>
      <div className="ps-info">
        <div className="ps-title">{title}</div>
        <div className="ps-sub">{sub}</div>
        {pct != null && <div className="ps-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>}
      </div>
      <Link to={cta.to} className={'btn sm ps-cta' + (cta.ghost ? ' ghost' : '')}>{cta.label}</Link>
    </div>
  )
}
