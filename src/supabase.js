import { createClient } from '@supabase/supabase-js'

// Supabase-ийн хаяг ба нийтэд ил байж болох (publishable) түлхүүр.
// Энэ түлхүүр хөтөч рүү ямар ч байсан очдог тул нууц биш; хамгаалалтыг мэдээллийн сангийн RLS дүрэм хийнэ.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://wusvegcjvdrvjkpntykt.supabase.co'
const key = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_Z_qgmu_nQYnVQGwVIX9xCw_HcaiikS2'

export const configured = Boolean(url && key)
export const supabase = configured ? createClient(url, key) : null
