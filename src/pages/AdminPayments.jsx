import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../supabase'
import { fmtDate } from '../auth.jsx'
import { money } from './Pricing.jsx'
import { isSafeUrl, resetContactCache } from '../components/ContactButton.jsx'

// ---------- Төлбөр баталгаажуулах ----------
export function Payments() {
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('pending')
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    let query = supabase.from('payments')
      .select('*,profiles(full_name,school,grade,phone,paid_until)')
      .order('created_at', { ascending: false }).limit(200)
    if (filter !== 'all') query = query.eq('status', filter)
    const { data } = await query
    setRows(data ?? [])
  }, [filter])
  useEffect(() => { load() }, [load])

  async function approve(p) {
    const { data, error } = await supabase.rpc('approve_payment', { p_id: p.id })
    setMsg(error ? error.message : `${p.profiles?.full_name}: эрх ${fmtDate(data)} хүртэл нээгдлээ.`)
    load()
  }
  async function reject(p) {
    const { error } = await supabase.rpc('reject_payment', { p_id: p.id })
    setMsg(error ? error.message : `${p.profiles?.full_name}: хүсэлтийг татгалзлаа.`)
    load()
  }

  const list = (rows ?? []).filter((r) =>
    `${r.ref_code} ${r.profiles?.full_name} ${r.profiles?.phone}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <div>
      <p className="muted small">
        Сурагч багц сонгоход энд "Хүлээгдэж буй" хүсэлт үүснэ. Дансны хуулгаас <b>гүйлгээний утга (ES…)</b> болон дүнг
        тулгаж шалгаад <b>Баталгаажуулах</b> дарна.
      </p>
      <div className="row gap wrap" style={{ marginBottom: 12 }}>
        {[['pending', 'Хүлээгдэж буй'], ['approved', 'Баталгаажсан'], ['rejected', 'Татгалзсан'], ['all', 'Бүгд']].map(([k, l]) => (
          <button key={k} className={'btn sm ' + (filter === k ? '' : 'ghost')} onClick={() => setFilter(k)}>{l}</button>
        ))}
        <input className="search" style={{ marginBottom: 0 }} placeholder="Код, нэр, утсаар хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {msg && <p className="success">{msg}</p>}
      {rows === null ? <p>Ачаалж байна…</p> : !list.length ? <p className="muted">Хүсэлт алга.</p> : (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Огноо</th><th>Сурагч</th><th>Утас</th><th>Код</th><th>Багц</th><th>Дүн</th><th>Төлөв</th><th></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td data-label="Огноо">{new Date(p.created_at).toLocaleString('mn-MN')}</td>
                  <td data-label="Сурагч">{p.profiles?.full_name}</td>
                  <td data-label="Утас">{p.profiles?.phone}</td>
                  <td data-label="Код"><b className="code">{p.ref_code}</b></td>
                  <td data-label="Багц">{p.plan_name} ({p.days} хоног)</td>
                  <td data-label="Дүн"><b>{money(p.amount)}</b></td>
                  <td data-label="Төлөв">{{ pending: '⏳ Хүлээгдэж буй', approved: '✅ Баталгаажсан', rejected: '❌ Татгалзсан' }[p.status]}</td>
                  <td className="td-action">
                    {p.status === 'pending' && <>
                      <button className="btn sm ok" onClick={() => approve(p)}>Баталгаажуулах</button>{' '}
                      <button className="btn sm ghost" onClick={() => reject(p)}>Татгалзах</button>
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ---------- Үнэ, дансны тохиргоо ----------
const SETTING_FIELDS = [
  ['bank_name', 'Банкны нэр', 'Хаан банк'],
  ['account_number', 'Дансны дугаар (эсвэл IBAN)', '5000 1234 56'],
  ['account_name', 'Хүлээн авагчийн нэр', 'Б. Тамир'],
  ['payment_note', 'Сурагчид харагдах тэмдэглэл', ''],
  ['contact', 'Холбоо барих утас', '9911 2233'],
  ['facebook_url', 'Facebook хуудасны холбоос ("Холбоо барих" товч)', 'https://www.facebook.com/таны-хуудас'],
]

export function Settings() {
  const [settings, setSettings] = useState({})
  const [plans, setPlans] = useState([])
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const [{ data: s }, { data: p }] = await Promise.all([
      supabase.from('site_settings').select('*'),
      supabase.from('plans').select('*').order('sort'),
    ])
    setSettings(Object.fromEntries((s ?? []).map((r) => [r.key, r.value])))
    setPlans(p ?? [])
  }, [])
  useEffect(() => { load() }, [load])

  async function saveSettings(e) {
    e.preventDefault()
    const fb = (settings.facebook_url ?? '').trim()
    if (fb && !isSafeUrl(fb)) return setMsg('Facebook холбоос https:// -ээр эхэлсэн бүтэн хаяг байх ёстой.')
    const rows = SETTING_FIELDS.map(([key]) => ({ key, value: (settings[key] ?? '').trim() }))
    const { error } = await supabase.from('site_settings').upsert(rows)
    if (!error) resetContactCache()
    setMsg(error ? error.message : 'Мэдээлэл хадгалагдлаа.')
  }

  const setPlan = (i, k, v) => setPlans(plans.map((p, j) => (j === i ? { ...p, [k]: v } : p)))

  async function savePlan(p) {
    const row = { name: p.name, days: Number(p.days), price: Number(p.price), active: p.active, sort: Number(p.sort) || 0,
      featured: Boolean(p.featured), note: (p.note ?? '').trim() || null }
    if (!row.name || row.days <= 0 || row.price < 0) return setMsg('Багцын нэр, хоног, үнийг зөв бөглөнө үү.')
    const { error } = p.id
      ? await supabase.from('plans').update(row).eq('id', p.id)
      : await supabase.from('plans').insert(row)
    setMsg(error ? error.message : `"${row.name}" багц хадгалагдлаа.`)
    load()
  }
  async function removePlan(p) {
    if (!p.id) return setPlans(plans.filter((x) => x !== p))
    const { error } = await supabase.from('plans').delete().eq('id', p.id)
    setMsg(error ? 'Энэ багцаар төлбөр хийгдсэн тул устгах боломжгүй. "Идэвхгүй" болгоно уу.' : 'Устгалаа.')
    load()
  }

  return (
    <div>
      {msg && <p className="success">{msg}</p>}
      <h3>Эрхийн багцууд</h3>
      <div className="plan-editor">
        {plans.map((p, i) => (
          <div key={p.id || 'new' + i} className={'card plan-edit' + (p.featured ? ' is-featured' : '') + (p.active ? '' : ' is-off')}>
            <div className="plan-edit-head">
              <input className="plan-edit-name" value={p.name} placeholder="Багцын нэр" onChange={(e) => setPlan(i, 'name', e.target.value)} />
              {p.featured && <span className="plan-badge static">Онцгой санал</span>}
            </div>
            <div className="plan-edit-grid">
              <label>Хоног<input type="number" min="1" value={p.days} onChange={(e) => setPlan(i, 'days', e.target.value)} /></label>
              <label>Үнэ (₮)<input type="number" min="0" step="500" value={p.price} onChange={(e) => setPlan(i, 'price', e.target.value)} /></label>
              <label>Дараалал<input type="number" value={p.sort} onChange={(e) => setPlan(i, 'sort', e.target.value)} /></label>
            </div>
            <label>Нэмэлт тайлбар
              <input value={p.note ?? ''} maxLength={140} placeholder="Жишээ нь: ЭЕШ хүртэл хамгийн хэмнэлттэй"
                onChange={(e) => setPlan(i, 'note', e.target.value)} />
            </label>
            <div className="plan-edit-toggles">
              <label className="check"><input type="checkbox" checked={p.active} onChange={(e) => setPlan(i, 'active', e.target.checked)} /> Идэвхтэй</label>
              <label className="check"><input type="checkbox" checked={Boolean(p.featured)} onChange={(e) => setPlan(i, 'featured', e.target.checked)} /> Онцгой санал</label>
            </div>
            <div className="plan-edit-actions">
              <button className="btn sm" onClick={() => savePlan(p)}>Хадгалах</button>
              <button className="btn sm ghost" onClick={() => removePlan(p)}>Устгах</button>
            </div>
          </div>
        ))}
      </div>
      <p className="muted small">"Онцгой" гэж тэмдэглэсэн багц сурагчдад тод өнгөөр, "Онцгой санал" гэсэн шошготой харагдана. Нэмэлт тайлбар нь үнийн доор гарна.</p>
      <button className="btn ghost" onClick={() => setPlans([...plans, { name: '', days: 30, price: 0, active: true, sort: plans.length + 1, featured: false, note: '' }])}>
        + Шинэ багц
      </button>

      <h3 style={{ marginTop: 28 }}>Төлбөрийн данс, холбоо барих</h3>
      <form className="card form" style={{ marginTop: 0 }} onSubmit={saveSettings}>
        {SETTING_FIELDS.map(([key, label, ph]) => (
          <label key={key}>{label}
            <input value={settings[key] ?? ''} placeholder={ph} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
          </label>
        ))}
        <button className="btn">Хадгалах</button>
      </form>
    </div>
  )
}

// ---------- Сурагчид гараар эрх олгох ----------
export function GrantButton({ student, onDone }) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState(30)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function go() {
    setBusy(true)
    const { error } = await supabase.rpc('grant_access', { p_user: student.id, p_days: Number(days) })
    setBusy(false)
    if (error) return setErr(error.message)
    setErr(''); setOpen(false); onDone?.()
  }
  if (!open) return <button className="btn sm ghost" onClick={() => setOpen(true)}>Эрх олгох</button>
  return (
    <span className="row gap">
      <input type="number" className="num-sm" value={days} onChange={(e) => setDays(e.target.value)} title="Хоног (хасах тоо бол хасна)" />
      <span className="small">хоног</span>
      <button className="btn sm ok" disabled={busy} onClick={go}>OK</button>
      <button className="btn sm ghost" onClick={() => setOpen(false)}>✕</button>
      {err && <span className="error small">{err}</span>}
    </span>
  )
}
