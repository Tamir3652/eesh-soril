import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth.jsx'
import { fmt } from './Home.jsx'

export default function MyResults() {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)

  useEffect(() => {
    supabase.from('attempts').select('id,score,max_score,started_at,submitted_at,tests(title)')
      .eq('user_id', user.id).not('submitted_at', 'is', null)
      .order('submitted_at', { ascending: false })
      .then(({ data }) => setRows(data ?? []))
  }, [user])

  return (
    <div className="container">
      <h2>Миний дүн</h2>
      {rows === null && <p>Ачаалж байна…</p>}
      {rows?.length === 0 && <p className="muted">Та одоогоор сорил өгөөгүй байна. <Link to="/">Сорил өгөх</Link></p>}
      {rows?.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Сорил</th><th>Огноо</th><th>Оноо</th><th>%</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label="Сорил">{r.tests?.title ?? <span className="muted">Түр нуусан сорил</span>}</td>
                  <td data-label="Огноо">{new Date(r.submitted_at).toLocaleString('mn-MN')}</td>
                  <td data-label="Оноо">{fmt(r.score)} / {fmt(r.max_score)}</td>
                  <td data-label="Хувь">{r.max_score ? Math.round((r.score / r.max_score) * 100) : 0}%</td>
                  <td className="td-action"><Link to={`/result/${r.id}`}>Харах</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
