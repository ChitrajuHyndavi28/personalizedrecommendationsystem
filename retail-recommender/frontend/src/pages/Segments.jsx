import { useEffect, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { getCustomers, getSegments, safeFetch } from '../api'
import LoadingSpinner from '../components/LoadingSpinner'

export default function Segments() {
  const [segments, setSegments] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState({})

  useEffect(() => {
    document.title = 'Customer Groups — Retailer Recommendation System'
    Promise.all([
      safeFetch(() => getSegments(), { data: [] }),
      safeFetch(() => getCustomers(1, 5000), { data: { data: [] } }),
    ]).then(([segRes, custRes]) => {
      setSegments(segRes.data || [])
      setCustomers(custRes.data?.data || [])
      setLoading(false)
    })
  }, [])

  if (loading) return <LoadingSpinner />
  if (!segments.length) return <p className="rounded-xl bg-white p-6">Couldn't load data right now. Please check your connection.</p>

  const colors = {
    'High Value': '#10B981',
    Regular: '#3B82F6',
    Occasional: '#F59E0B',
    New: '#A855F7',
  }
  const actionMap = {
    'High Value': '🎁 Reward them with a loyalty discount',
    Regular: '📲 Send a monthly newsletter with new arrivals',
    Occasional: '💬 Send a WhatsApp message with a special offer',
    New: '👋 Welcome them with a first-purchase discount',
  }

  return (
    <div className="animate-fadeIn space-y-5">
      <h2 className="text-3xl font-bold">Your Customer Groups</h2>
      <p className="text-slate-600">Understanding who your customers are helps you serve them better</p>
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie data={segments} dataKey="customer_count" nameKey="name" outerRadius={90} label>
              {segments.map((s) => <Cell key={s.name} fill={colors[s.name] || '#94A3B8'} />)}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="mt-2 flex flex-wrap gap-4 text-sm">
          {segments.map((s) => (
            <div key={s.name} className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-full" style={{ background: colors[s.name] }} />
              {s.name}: {s.customer_count}
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {segments.map((s) => (
          <div key={s.name} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200" style={{ borderTop: `4px solid ${colors[s.name]}` }}>
            <h3 className="text-2xl font-bold">{s.name}</h3>
            <p className="mt-1">{s.customer_count} customers</p>
            <p>Average spend: £{Number(s.avg_spend || 0).toFixed(2)}</p>
            <p className="mt-2 text-slate-600">{s.description}</p>
            <div className="mt-3 rounded-xl bg-amber-100 p-3 text-amber-900">{actionMap[s.name] || s.action}</div>
            <button onClick={() => setOpen((prev) => ({ ...prev, [s.name]: !prev[s.name] }))} className="mt-3 text-sm text-emerald-700">
              {open[s.name] ? 'Hide' : 'Show'} customers
            </button>
            {open[s.name] && (
              <div className="mt-3 max-h-56 overflow-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50"><tr><th className="px-3 py-2 text-left">Customer ID</th><th className="px-3 py-2 text-left">Total Spent</th></tr></thead>
                  <tbody>
                    {customers.filter((c) => c.segment === s.name).map((c) => (
                      <tr key={c.customer_id} className="border-t"><td className="px-3 py-2">{c.customer_id}</td><td className="px-3 py-2">£{Number(c.total_spend || 0).toFixed(2)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

