import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'

export default function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setErr(error.message.includes('Invalid') ? 'Имэйл эсвэл нууц үг буруу байна.' : error.message)
    else nav('/')
  }

  return (
    <div className="container narrow">
      <form className="card form" onSubmit={submit}>
        <h2>Нэвтрэх</h2>
        <label>Имэйл<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Нууц үг<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <Link to="/forgot" className="small">Нууц үгээ мартсан уу?</Link>
        {err && <p className="error">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Түр хүлээнэ үү…' : 'Нэвтрэх'}</button>
        <p className="muted">Бүртгэлгүй юу? <Link to="/register">Бүртгүүлэх</Link></p>
      </form>
    </div>
  )
}
