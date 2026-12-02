import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/unbounded/600.css'
import '@fontsource/unbounded/700.css'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/600.css'
import '@fontsource/manrope/700.css'
import './index.css'
import App from './App.jsx'
import { configured } from './supabase'
import { AuthProvider } from './auth.jsx'

function NotConfigured() {
  return (
    <div className="container narrow">
      <div className="card">
        <h2>Supabase холбогдоогүй байна</h2>
        <p>
          Төслийн хавтаст <code>.env</code> файл үүсгээд <code>VITE_SUPABASE_URL</code>,{' '}
          <code>VITE_SUPABASE_KEY</code> утгуудыг бичнэ үү (<code>.env.example</code>-г хараарай).
          Vercel дээр бол Settings → Environment Variables хэсэгт нэмнэ.
        </p>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {configured ? (
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    ) : (
      <NotConfigured />
    )}
  </StrictMode>,
)
