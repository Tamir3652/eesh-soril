import ContactButton from '../components/ContactButton.jsx'
import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth, fmtDate } from '../auth.jsx'

export const money = (n) => Number(n || 0).toLocaleString('mn-MN') + '₮'

const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000)

export default function Pricing() {
  const { user, hasPlan, paidUntil, access } = useAuth()
  const [plans, setPlans] = useState(null)
  const [settings, setSettings] = useState({})
  const [pending, setPending] = useState([])
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState('')

  const loadPending = useCallback(async () => {
    if (!user) return
    const { data } = await supabase.from('payments').select('*')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(10)
    setPending(data ?? [])
  }, [user])

  useEffect(() => {
    supabase.from('plans').select('*').eq('active', true).order('sort').then(({ data }) => setPlans(data ?? []))
    supabase.from('site_settings').select('*').then(({ data }) =>
      setSettings(Object.fromEntries((data ?? []).map((r) => [r.key, r.value]))))
    loadPending()
  }, [loadPending])

  async function choose(plan) {
    setErr(''); setBusy(plan.id)
    const { error } = await supabase.rpc('request_payment', { p_plan: plan.id })
    setBusy(null)
    if (error) return setErr(error.message)
    await loadPending()
    setTimeout(() => document.getElementById('pay-info')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  async function cancel(id) {
    await supabase.rpc('cancel_payment', { p_id: id })
    loadPending()
  }

  function copy(text, key) {
    navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1500) })
  }

  const open = pending.filter((p) => p.status === 'pending')
  const daysLeft = paidUntil ? Math.max(0, Math.ceil((paidUntil - new Date()) / 86400000)) : 0
  const hasBank = settings.account_number

  return (
    <div className="container narrow-wide">
      <h2>{user && hasPlan ? 'Эрх сунгах' : 'Эрх авах'}</h2>
      <p className="muted">Эрх идэвхтэй байх хугацаанд бүх сорилыг хязгааргүй өгч, дүн шинжилгээгээ харна.</p>

      {user && hasPlan && (
        <div className="card my-plan">
          <div>
            <div className="muted small">Таны одоогийн эрх</div>
            <div className="my-plan-date">{fmtDate(paidUntil)} хүртэл</div>
            <div className="muted small">{daysLeft} хоног үлдсэн</div>
          </div>
          <p className="small my-plan-hint">Багц авбал шинэ хоног нь <b>одоогийн эрхийн дуусах өдөр дээр нэмэгдэнэ</b>, үлдсэн хоног чинь алга болохгүй.</p>
        </div>
      )}

      <div className="plans">
        {plans === null && <p>Ачаалж байна…</p>}
        {plans?.map((p) => {
          const anyFeatured = plans.some((x) => x.featured)
          const btnCls = 'btn' + (anyFeatured && !p.featured ? ' ghost' : '')
          return (
            <div className={'card plan' + (p.featured ? ' featured' : '')} key={p.id}>
              {p.featured && <span className="plan-badge">Онцгой санал</span>}
              <h3>{p.name}</h3>
              <div className="price">{money(p.price)}</div>
              <p className="muted small">{p.days} хоног, бүх сорил</p>
              {p.note && <p className="plan-note">{p.note}</p>}
              {user && hasPlan && <p className="plan-until small">Сунгавал <b>{fmtDate(addDays(paidUntil, p.days))}</b> хүртэл</p>}
              {user
                ? <button className={btnCls} disabled={busy === p.id} onClick={() => choose(p)}>{busy === p.id ? '…' : hasPlan ? 'Сунгах' : 'Сонгох'}</button>
                : <Link to="/register" className={btnCls}>Бүртгүүлэх</Link>}
            </div>
          )
        })}
      </div>
      {err && <p className="error">{err}</p>}

      {user && open.length > 0 && (
        <div className="card pay-info" id="pay-info">
          <h3>Төлбөр шилжүүлэх заавар</h3>
          {open.map((p) => (
            <div key={p.id} className="pay-request">
              <div className="row between wrap">
                <b>{p.plan_name} — {money(p.amount)}</b>
                <span className="badge">Хүлээгдэж байна</span>
              </div>
              {hasBank ? (
                <dl className="pay-list">
                  {settings.bank_name && <><dt>Банк</dt><dd>{settings.bank_name}</dd></>}
                  <dt>Дансны дугаар</dt>
                  <dd><b>{settings.account_number}</b>
                    <button className="btn sm ghost" onClick={() => copy(settings.account_number, 'acc')}>{copied === 'acc' ? '✓' : 'Хуулах'}</button></dd>
                  {settings.account_name && <><dt>Хүлээн авагч</dt><dd>{settings.account_name}</dd></>}
                  <dt>Дүн</dt><dd><b>{money(p.amount)}</b></dd>
                  <dt>Гүйлгээний утга</dt>
                  <dd><b className="code">{p.ref_code}</b>
                    <button className="btn sm ghost" onClick={() => copy(p.ref_code, 'ref')}>{copied === 'ref' ? '✓' : 'Хуулах'}</button></dd>
                </dl>
              ) : (
                <p className="muted">Дансны мэдээлэл удахгүй нэмэгдэнэ. Багштайгаа холбогдоно уу.</p>
              )}
              {settings.payment_note && <p className="small">{settings.payment_note}</p>}
              <p className="small muted">Шилжүүлсний дараа багш шалгаад эрхийг тань нээнэ. Энэ хуудсыг дахин шинэчлээд төлөвөө харна уу.</p>
              <button className="btn sm ghost" onClick={() => cancel(p.id)}>Хүсэлт цуцлах</button>
            </div>
          ))}
          <ContactButton showPhone />
        </div>
      )}

      {user && pending.some((p) => p.status !== 'pending') && (
        <>
          <h3>Төлбөрийн түүх</h3>
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Огноо</th><th>Багц</th><th>Дүн</th><th>Төлөв</th></tr></thead>
              <tbody>
                {pending.filter((p) => p.status !== 'pending').map((p) => (
                  <tr key={p.id}>
                    <td data-label="Огноо">{fmtDate(p.created_at)}</td>
                    <td data-label="Багц">{p.plan_name} ({p.days} хоног)</td>
                    <td data-label="Дүн">{money(p.amount)}</td>
                    <td data-label="Төлөв">{p.status === 'approved' ? '✅ Баталгаажсан' : '❌ Татгалзсан'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {user && access?.pay_code && <p className="muted small">Таны төлбөрийн код: <b>{access.pay_code}</b></p>}
    </div>
  )
}
