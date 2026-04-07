import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCustomers, searchCustomers, safeFetch } from '../api'
import SegmentBadge from '../components/SegmentBadge'

export default function Customers() {
  const navigate = useNavigate()
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 400)
    return () => clearTimeout(t)
  }, [query])

  const load = async () => {
    setLoading(true)
    const res = debounced
      ? await safeFetch(() => searchCustomers(debounced), { data: [] })
      : await safeFetch(() => getCustomers(page, 20), { data: { data: [], total: 0 } })
    if (debounced) {
      const rows = Array.isArray(res.data) ? res.data : []
      setData(rows)
      setTotal(rows.length)
    } else {
      const payload = res.data || {}
      const rows = payload.data || payload.items || []
      setData(Array.isArray(rows) ? rows : [])
      setTotal(Number(payload.total || 0))
    }
    setLoading(false)
  }

  useEffect(() => {
    document.title = 'Customers — Retailer Recommendation System'
  }, [])

  useEffect(() => {
    load()
  }, [page, debounced])

  const range = useMemo(() => {
    const start = (page - 1) * 20 + 1
    const end = Math.min(page * 20, total)
    return `${start}-${Math.max(start, end)}`
  }, [page, total])

  return (
    <div className="animate-fadeIn space-y-4">
      <h2 className="text-3xl font-bold">Your Customers</h2>
      <input value={query} onChange={(e) => setQuery(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white p-3" placeholder="Search by customer ID..." />
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3">Customer ID</th>
              <th className="px-4 py-3">Group</th>
              <th className="px-4 py-3">Last Purchase</th>
              <th className="px-4 py-3">Total Spent</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && [...Array(6)].map((_, i) => (
              <tr key={i} className="animate-pulse border-b">
                <td className="px-4 py-3"><div className="h-4 w-16 rounded bg-slate-200" /></td>
                <td className="px-4 py-3"><div className="h-4 w-24 rounded bg-slate-200" /></td>
                <td className="px-4 py-3"><div className="h-4 w-28 rounded bg-slate-200" /></td>
                <td className="px-4 py-3"><div className="h-4 w-20 rounded bg-slate-200" /></td>
                <td className="px-4 py-3"><div className="h-8 w-32 rounded bg-slate-200" /></td>
              </tr>
            ))}
            {!loading && data.length === 0 && (
              <tr>
                <td colSpan="5" className="px-4 py-10 text-center text-slate-500">
                  <div className="text-4xl">🔎</div>
                  <p className="mt-2">No customers found</p>
                </td>
              </tr>
            )}
            {!loading && data.map((c, idx) => (
              <tr key={c.customer_id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'} border-b`}>
                <td className="px-4 py-3">{c.customer_id}</td>
                <td className="px-4 py-3"><SegmentBadge segment={c.segment} /></td>
                <td className="px-4 py-3">{c.last_purchase || '-'}</td>
                <td className="px-4 py-3">£{Number(c.total_spend || 0).toFixed(2)}</td>
                <td className="px-4 py-3">
                  <button onClick={() => navigate(`/recommend/${c.customer_id}`)} className="rounded-lg bg-emerald-500 px-3 py-2 text-white">
                    View Suggestions
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!debounced && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-600">Showing {range} of {total} customers</p>
          <div className="space-x-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded border px-3 py-2">Previous</button>
            <button onClick={() => setPage((p) => p + 1)} className="rounded border px-3 py-2">Next</button>
          </div>
        </div>
      )}
    </div>
  )
}

