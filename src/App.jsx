import ContactButton from './components/ContactButton.jsx'
import { Routes, Route, Link, NavLink, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import { SITE_NAME } from './config'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import TakeTest from './pages/TakeTest.jsx'
import Result from './pages/Result.jsx'
import MyResults from './pages/MyResults.jsx'
import Admin from './pages/Admin.jsx'
import Account from './pages/Account.jsx'
import Forgot from './pages/Forgot.jsx'
import Pricing from './pages/Pricing.jsx'
import Subject from './pages/Subject.jsx'

function RequireAuth({ children, admin }) {
  const { user, isAdmin, loading, profile } = useAuth()
  if (loading || (user && !profile && admin)) return <div className="container">Ачаалж байна…</div>
  if (!user) return <Navigate to="/login" replace />
  if (admin && !isAdmin) return <Navigate to="/" replace />
  return children
}

function Header() {
  const { user, profile, isAdmin, hasPlan, signOut } = useAuth()
  const nav = useNavigate()
  return (
    <header className="header">
      <div className="container header-inner">
        <Link to="/" className="logo">
          <span className="logo-mark">∑</span> {SITE_NAME}
        </Link>
        <nav className="nav">
          {user ? (
            <>
              <NavLink to="/" end>Тестүүд</NavLink>
              <NavLink to="/my">Миний дүн</NavLink>
              {isAdmin ? <NavLink to="/admin">Багш</NavLink> : <NavLink to="/pricing" className="nav-cta">{hasPlan ? 'Эрх сунгах' : 'Эрх авах'}</NavLink>}
              <NavLink to="/account" className="nav-user" title="Нууц үг солих">👤 {profile?.full_name || user.email}</NavLink>
              <button className="btn ghost sm logout" onClick={async () => { await signOut(); nav('/') }}>Гарах</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Нэвтрэх</NavLink>
              <Link to="/register" className="btn sm">Бүртгүүлэх</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}

export default function App() {
  return (
    <>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot" element={<Forgot />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/reset-password" element={<Account recovery />} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/test/:id" element={<RequireAuth><TakeTest /></RequireAuth>} />
          <Route path="/result/:id" element={<RequireAuth><Result /></RequireAuth>} />
          <Route path="/subject/:id" element={<RequireAuth><Subject /></RequireAuth>} />
          <Route path="/my" element={<RequireAuth><MyResults /></RequireAuth>} />
          <Route path="/admin/*" element={<RequireAuth admin><Admin /></RequireAuth>} />
          <Route path="*" element={<div className="container"><h2>Хуудас олдсонгүй</h2></div>} />
        </Routes>
      </main>
      <footer className="footer">
        <div className="container footer-inner">
          <span>© {new Date().getFullYear()} {SITE_NAME}</span>
          <ContactButton className="footer-contact" />
        </div>
      </footer>
    </>
  )
}
