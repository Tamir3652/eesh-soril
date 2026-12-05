import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Нээлттэй сорилууд + сурагчийн сорил бүрийн хамгийн өндөр дүн
export function useTests(user, subject) {
  const [tests, setTests] = useState(null)
  const [best, setBest] = useState({})

  useEffect(() => {
    if (!user) return
    let q = supabase.from('tests').select('id,title,description,duration_min,published,is_free,subject,question_count')
      .eq('published', true).order('is_free', { ascending: false }).order('created_at', { ascending: true })
    if (subject) q = q.eq('subject', subject)
    q.then(({ data }) => setTests(data ?? []))
    supabase.from('attempts').select('test_id,score,max_score,submitted_at')
      .eq('user_id', user.id).not('submitted_at', 'is', null)
      .then(({ data }) => {
        const b = {}
        for (const a of data ?? []) {
          if (!b[a.test_id] || a.score > b[a.test_id].score) b[a.test_id] = a
        }
        setBest(b)
      })
  }, [user, subject])

  return { tests, best }
}
