import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'

export default function Forgot() {
  const [email, setEmail] = useState('')
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setBusy(false)
    if (error) {
      setErr(/rate|limit|seconds/i.test(error.message)
        ? 'Хэт олон хүсэлт илгээгдсэн байна. Хэсэг хугацааны дараа дахин оролдоно уу, эсвэл багшдаа хандана уу.'
        : error.message)
    } else setSent(true)
  }

  return (
    <div className="container narrow">
      <form className="card form" onSubmit={submit}>
        <h2>Нууц үгээ мартсан</h2>
        {sent ? (
          <p className="success">
            Хэрэв <b>{email}</b> хаягаар бүртгэл байгаа бол нууц үг сэргээх холбоос илгээгдлээ.
            Имэйлээ (Spam хавтсыг оролцуулан) шалгана уу.
          </p>
        ) : (
          <>
            <p className="muted">Бүртгэлтэй имэйлээ оруулбал нууц үг шинэчлэх холбоос илгээнэ.</p>
            <label>Имэйл<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            {err && <p className="error">{err}</p>}
            <button className="btn" disabled={busy}>{busy ? 'Илгээж байна…' : 'Холбоос илгээх'}</button>
          </>
        )}
        <p className="muted"><Link to="/login">Нэвтрэх хуудас руу буцах</Link></p>
      </form>
    </div>
  )
}
