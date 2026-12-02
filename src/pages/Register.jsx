import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'

export default function Register() {
  const nav = useNavigate()
  const [f, setF] = useState({ full_name: '', school: '', grade: '12', phone: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setErr(''); setInfo('')
    if (f.password.length < 6) return setErr('Нууц үг дор хаяж 6 тэмдэгт байна.')
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: { data: { full_name: f.full_name.trim(), school: f.school.trim(), grade: f.grade, phone: f.phone.trim() } },
    })
    setBusy(false)
    if (error) {
      setErr(error.message.includes('registered') ? 'Энэ имэйлээр аль хэдийн бүртгүүлсэн байна.' : error.message)
    } else if (data.session) {
      nav('/')
    } else {
      setInfo('Бүртгэл үүслээ. Имэйлээ шалгаж баталгаажуулаад нэвтэрнэ үү.')
    }
  }

  return (
    <div className="container narrow">
      <form className="card form" onSubmit={submit}>
        <h2>Бүртгүүлэх</h2>
        <label>Овог нэр<input required value={f.full_name} onChange={set('full_name')} placeholder="Бат-Эрдэнийн Номин" /></label>
        <div className="row gap">
          <label className="grow">Сургууль<input value={f.school} onChange={set('school')} placeholder="1-р сургууль" /></label>
          <label>Анги
            <select value={f.grade} onChange={set('grade')}>
              {['9', '10', '11', '12', 'Төгссөн', 'Бусад'].map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
        </div>
        <label>Утас (заавал биш)<input value={f.phone} onChange={set('phone')} inputMode="tel" /></label>
        <label>Имэйл<input type="email" required value={f.email} onChange={set('email')} /></label>
        <label>Нууц үг<input type="password" required value={f.password} onChange={set('password')} /></label>
        {err && <p className="error">{err}</p>}
        {info && <p className="success">{info}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Түр хүлээнэ үү…' : 'Бүртгүүлэх'}</button>
        <p className="muted">Бүртгэлтэй юу? <Link to="/login">Нэвтрэх</Link></p>
      </form>
    </div>
  )
}
