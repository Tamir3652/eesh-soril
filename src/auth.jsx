import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from './supabase'

const AuthCtx = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [access, setAccess] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (user) => {
    if (!user) { setProfile(null); setAccess(null); return }
    const [{ data }, { data: acc }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      supabase.rpc('my_access'),
    ])
    setProfile(data)
    setAccess(Array.isArray(acc) ? acc[0] ?? null : acc)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfile(data.session?.user)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setTimeout(() => loadProfile(s?.user), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const paidUntil = access?.paid_until ? new Date(access.paid_until) : null
  const hasPlan = Boolean(paidUntil && paidUntil > new Date())

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    access,
    paidUntil,
    hasPlan,
    isAdmin: profile?.role === 'admin',
    loading,
    refreshProfile: () => loadProfile(session?.user),
    signOut: () => supabase.auth.signOut(),
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)

// Тухайн сорилыг эхлүүлэх эрхтэй эсэх (сервер дээр ч дахин шалгагдана)
export function canStartTest(test, { isAdmin, hasPlan, access }) {
  if (isAdmin || test.is_free || hasPlan) return true
  if (!access?.free_used) return true
  return access.free_test === test.id
}

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('mn-MN') : '')
