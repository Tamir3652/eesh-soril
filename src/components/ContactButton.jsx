import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

// Багшийн "Үнэ, данс" хэсэгт оруулсан Facebook хуудасны холбоос руу үсэргэх товч
let cache = null
let pending = null
function loadContact() {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = supabase.from('site_settings').select('key,value').in('key', ['facebook_url', 'contact'])
      .then(({ data }) => {
        cache = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]))
        return cache
      })
  }
  return pending
}

export const isSafeUrl = (u) => /^https:\/\/\S+$/i.test(String(u || '').trim())

export default function ContactButton({ className = '', showPhone = false }) {
  const [c, setC] = useState(cache)
  useEffect(() => { loadContact().then(setC) }, [])
  // Холбоосыг утасны талбарт бичсэн бол түүнийг ч ашиглана
  const rawContact = c?.contact?.trim()
  const url = isSafeUrl(c?.facebook_url) ? c.facebook_url.trim() : isSafeUrl(rawContact) ? rawContact : ''
  const phone = isSafeUrl(rawContact) ? '' : rawContact
  if (!isSafeUrl(url) && !(showPhone && phone)) return null
  return (
    <div className={'contact ' + className}>
      {isSafeUrl(url) && (
        <a className="btn ghost contact-btn" href={url} target="_blank" rel="noopener noreferrer">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.6-.8L3 21l1.9-5.1A8.4 8.4 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z" />
          </svg>
          Холбоо барих
          <span className="contact-tag">Facebook</span>
        </a>
      )}
      {showPhone && phone && <span className="small muted">Утас: {phone}</span>}
    </div>
  )
}

// Тохиргоо хадгалсны дараа шинэ утгыг харуулахын тулд
export function resetContactCache() { cache = null; pending = null }
