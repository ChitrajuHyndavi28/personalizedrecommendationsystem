import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getPopular, safeFetch } from '../api'
import LoadingSpinner from '../components/LoadingSpinner'

export default function PopularProducts() {
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState('frequency')
  const [data, setData] = useState(null)

  useEffect(() => {
    document.title = 'Popular Products — Retailer Recommendation System'
    safeFetch(() => getPopular(), { data: null }).then((res) => {
      setData(res.data)
      setLoading(false)
    })
  }, [])

  if (loading) return <LoadingSpinner />
  if (!data) return <p className="rounded-xl bg-white p-6">Couldn't load data right now. Please check your connection.</p>

  const top = mode === 'frequency' ? data.by_frequency : data.by_revenue
  const categories = mode === 'frequency' ? data.categories_frequency : data.categories_revenue

  return (
    <div className="animate-fadeIn space-y-4">
      <h2 className="text-3xl font-bold">What's Selling Well</h2>
      <div className="flex gap-2">
        <button onClick={() => setMode('frequency')} className={`rounded-lg border px-4 py-2 ${mode === 'frequency' ? 'bg-emerald-500 text-white' : 'bg-white text-slate-600'}`}>By Number of Sales</button>
        <button onClick={() => setMode('revenue')} className={`rounded-lg border px-4 py-2 ${mode === 'revenue' ? 'bg-emerald-500 text-white' : 'bg-white text-slate-600'}`}>By Revenue</button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <ResponsiveContainer width="100%" height={360}>
            <BarChart layout="vertical" data={top}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis type="category" dataKey="name" width={180} />
              <Tooltip />
              <Bar dataKey="value" fill="#10B981">
                <LabelList dataKey="value" position="right" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <ResponsiveContainer width="100%" height={360}>
            <PieChart>
              <Pie data={categories} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} label>
                {categories.map((_, i) => <Cell key={i} fill={['#10B981', '#3B82F6', '#F59E0B', '#A855F7', '#64748B'][i % 5]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="rounded-xl bg-amber-100 p-4 text-amber-900">
        <p className="font-semibold">Top 3 products to keep well stocked:</p>
        <ol className="mt-2 list-decimal pl-5">
          {(top || []).slice(0, 3).map((x) => <li key={x.name}>{x.name}</li>)}
        </ol>
      </div>
    </div>
  )
}

