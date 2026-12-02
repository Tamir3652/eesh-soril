import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth, fmtDate } from '../auth.jsx'

// Нэвтэрсэн хэрэглэгч нууц үгээ солих. "Нууц үгээ мартсан" имэйлийн холбоосоор орж ирсэн үед ч энэ хуудас ашиглагдана.
export default function Account({ recovery = false }) {
  const { user, signOut, isAdmin, hasPlan, paidUntil, access } = useAuth()
  const nav = useNavigate()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setErr(''); setOk('')
    if (pw.length < 6) return setErr('Нууц үг дор хаяж 6 тэмдэгт байна.')
    if (pw !== pw2) return setErr('Хоёр нууц үг таарахгүй байна.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) {
      setErr(error.message.includes('different') ? 'Шинэ нууц үг хуучнаасаа өөр байх ёстой.' : error.message)
    } else {
      setPw(''); setPw2('')
      setOk('Нууц үг амжилттай солигдлоо.')
      if (recovery) setTimeout(() => nav('/'), 1500)
    }
  }

  if (recovery && !user) {
    return (
      <div className="container narrow">
        <div className="card">
          <p>Холбоосыг шалгаж байна… Удаан хүлээгдвэл холбоосын хугацаа дууссан байж магадгүй. Дахин "Нууц үгээ мартсан" гэж хүсэлт илгээнэ үү.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container narrow">
      {user && !recovery && !isAdmin && access && (
        <div className="card my-plan account-plan">
          <div>
            <div className="muted small">Миний эрх</div>
            {hasPlan ? (
              <>
                <div className="my-plan-date">{fmtDate(paidUntil)} хүртэл</div>
                <div className="muted small">{Math.max(0, Math.ceil((paidUntil - new Date()) / 86400000))} хоног үлдсэн</div>
              </>
            ) : (
              <>
                <div className="my-plan-date">Эрхгүй</div>
                <div className="muted small">{access.free_used ? 'Үнэгүй сорилоо ашигласан' : '1 үнэгүй сорил өгөх боломжтой'}</div>
              </>
            )}
          </div>
          <Link to="/pricing" className="btn sm">{hasPlan ? 'Эрх сунгах' : 'Эрх авах'}</Link>
        </div>
      )}
      <form className="card form" onSubmit={submit}>
        <h2>{recovery ? 'Шинэ нууц үг тохируулах' : 'Нууц үг солих'}</h2>
        {user && <p className="muted small">{user.email}</p>}
        <label>Шинэ нууц үг<input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <label>Шинэ нууц үгээ давтах<input type="password" required value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
        {err && <p className="error">{err}</p>}
        {ok && <p className="success">{ok}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Түр хүлээнэ үү…' : 'Хадгалах'}</button>
      </form>
      {user && !recovery && (
        <button className="btn ghost" style={{ width: '100%' }} onClick={async () => { await signOut(); nav('/') }}>Гарах</button>
      )}
    </div>
  )
}
