import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getRecommendations, safeFetch } from '../api'
import LoadingSpinner from '../components/LoadingSpinner'
import SegmentBadge from '../components/SegmentBadge'

export default function Recommendations() {
  const navigate = useNavigate()
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    document.title = 'Recommendations — Retailer Recommendation System'
  }, [])

  useEffect(() => {
    if (id === '0') {
      navigate('/customers')
      return
    }
    const load = async () => {
      setLoading(true)
      const res = await safeFetch(() => getRecommendations(id), { data: null })
      setData(res.data)
      setLoading(false)
    }
    load()
  }, [id, navigate])

  if (loading) return <LoadingSpinner />
  if (!data || !data.customer_id || (data.customer_id === id && data.total_spend === 0 && data.recommendations.length === 0)) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
        <p className="text-lg font-semibold">Customer not found.</p>
        <button onClick={() => navigate('/customers')} className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-white">Back to Customers</button>
      </div>
    )
  }

  const daysAgo = data.last_purchase ? Math.max(0, Math.floor((Date.now() - new Date(data.last_purchase).getTime()) / 86400000)) : 0
  const barColor = (score) => (score > 70 ? 'bg-emerald-500' : score >= 40 ? 'bg-amber-500' : 'bg-slate-400')

  return (
    <div className="animate-fadeIn space-y-5">
      <h2 className="text-3xl font-bold">What to Suggest to This Customer</h2>
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-lg font-semibold">ID: {data.customer_id}</p>
          <SegmentBadge segment={data.segment} />
          <p>Total Spent: £{Number(data.total_spend || 0).toFixed(2)}</p>
          <p>Last Visit: {daysAgo} days ago</p>
        </div>
      </div>
      <h3 className="text-xl font-semibold">What to suggest to this customer today</h3>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.recommendations.map((item) => (
          <div key={item.product_id} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <p className="text-lg font-bold">{item.product_name}</p>
            <span className="mt-2 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{item.category || 'General'}</span>
            <p className="mt-4 text-sm font-medium">Match confidence</p>
            <div className="mt-2 h-3 rounded-full bg-slate-200">
              <div className={`h-3 rounded-full ${barColor(item.score)}`} style={{ width: `${item.score}%` }} />
            </div>
            <p className="mt-2 text-sm text-slate-600">This customer is likely to buy this</p>
            {item.restock_alert ? (
              <div className="mt-3 rounded-lg bg-red-50 px-2 py-1 text-xs text-red-600">⚠️ Low stock - reorder soon</div>
            ) : item.stock_status === 'Good' ? (
              <div className="mt-3 rounded-lg bg-emerald-50 px-2 py-1 text-xs text-emerald-600">✅ In stock</div>
            ) : null}
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h4 className="text-lg font-semibold">Customers who shop similarly</h4>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
          {data.similar_customers.map((x) => (
            <button key={x} onClick={() => navigate(`/recommend/${x}`)} className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-sm">
              {x}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

