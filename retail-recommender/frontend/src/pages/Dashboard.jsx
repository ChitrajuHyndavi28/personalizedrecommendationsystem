import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getInventory, getPopular, getStats, safeFetch } from '../api'
import LoadingSpinner from '../components/LoadingSpinner'
import StatCard from '../components/StatCard'

export default function Dashboard() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState(null)
  const [popular, setPopular] = useState({ by_frequency: [] })
  const [inventory, setInventory] = useState({ summary: {} })
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Dashboard — Retailer Recommendation System'
    const load = async () => {
      const statsRes = await safeFetch(() => getStats(), { data: null })
      const popularRes = await safeFetch(() => getPopular(), { data: null })
      const inventoryRes = await safeFetch(() => getInventory(), { data: { summary: {} } })
      setStats(statsRes.data || null)
      setPopular(popularRes.data || { by_frequency: [] })
      setInventory(inventoryRes.data || { summary: {} })
      setError(statsRes.data ? '' : "Couldn't load data right now. Please check your connection.")
      setLoading(false)
    }
    setLoading(true)
    load()
    const timer = setInterval(load, 60000)
    return () => clearInterval(timer)
  }, [])

  if (loading) return <LoadingSpinner />
  if (error) return <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">{error}</div>

  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const top5 = (popular.by_frequency || []).slice(0, 5)
  const trend = stats.monthly_revenue || []
  const actions = [
    { label: '🔍 Find a Customer', to: '/customers' },
    { label: '🔥 Popular Products', to: '/popular' },
    { label: '📊 Customer Groups', to: '/segments' },
    { label: '💡 Business Tips', to: '/insights' },
  ]

  return (
    <div className="animate-fadeIn space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-slate-900">Welcome back! Here is what is happening in your store today.</h2>
        <p className="mt-1 text-slate-500">{today}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <div
          onClick={() => navigate('/inventory')}
          className="cursor-pointer rounded-2xl border-l-4 border-red-500 bg-red-50 p-5 shadow-sm ring-1 ring-slate-200"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-700">Stock Alerts</p>
            <span className="text-xl">⚠️</span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{inventory?.summary?.needs_attention || 0}</p>
          <p className="mt-1 text-sm text-slate-600">Products Need Restocking</p>
        </div>
        <StatCard title="Total Customers" value={stats.total_customers} subtitle="Customers in your records" icon="👥" color="emerald" />
        <StatCard title="Products in System" value={stats.total_products} subtitle="Products tracked" icon="📦" color="blue" />
        <StatCard title="Total Transactions" value={stats.total_transactions} subtitle="All recorded purchases" icon="🛒" color="purple" />
        <StatCard title="Avg Basket Size" value={`£${Number(stats.avg_basket_size || 0).toFixed(2)}`} subtitle="Average order value" icon="💰" color="amber" />
      </div>
      {(inventory?.summary?.critical_count || 0) > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
          <div className="flex items-start gap-3">
            <span className="text-xl">⚠️</span>
            <div>
              <p className="font-semibold text-red-700">Stock Alert - Action Required</p>
              <p className="text-sm text-red-700">
                {inventory.summary.critical_count} products are critically low on stock. Order them today to avoid running out.
              </p>
            </div>
          </div>
          <button onClick={() => navigate('/inventory')} className="rounded-lg border border-red-500 px-3 py-2 text-sm text-red-700 hover:bg-red-100">
            View Stock Planner →
          </button>
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h3 className="mb-4 text-lg font-semibold">Top 5 Best Selling Products</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={top5}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" label={{ value: 'Product', position: 'insideBottom', offset: -3 }} />
              <YAxis label={{ value: 'Sales Count', angle: -90, position: 'insideLeft' }} />
              <Tooltip formatter={(v, _, p) => [v, p.payload.name]} />
              <Bar dataKey="value" fill="#10B981" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h3 className="mb-4 text-lg font-semibold">Monthly Revenue Trend</h3>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis label={{ value: 'Revenue (£)', angle: -90, position: 'insideLeft' }} />
              <Tooltip />
              <Area type="monotone" dataKey="revenue" stroke="#10B981" fill="#D1FAE5" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        {actions.map((a) => (
          <button
            key={a.to}
            onClick={() => navigate(a.to)}
            className="rounded-2xl bg-white px-4 py-6 text-center text-lg font-semibold shadow-sm ring-1 ring-slate-200 transition hover:scale-[1.02] hover:ring-emerald-400"
          >
            {a.label}
          </button>
        ))}
      </div>
    </div>
  )
}

