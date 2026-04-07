import { useEffect, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getInsights, safeFetch } from '../api'
import LoadingSpinner from '../components/LoadingSpinner'

export default function Insights() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [offerSent, setOfferSent] = useState('')

  useEffect(() => {
    document.title = 'Business Tips — Retailer Recommendation System'
    safeFetch(() => getInsights(), { data: null }).then((res) => {
      setData(res.data)
      setLoading(false)
    })
  }, [])

  if (loading) return <LoadingSpinner />
  if (!data) return <p className="rounded-xl bg-white p-6">Couldn't load data right now. Please check your connection.</p>
  const styleByType = {
    success: 'border-emerald-500 bg-emerald-50',
    warning: 'border-amber-500 bg-amber-50',
    info: 'border-blue-500 bg-blue-50',
  }
  const iconByType = { success: '✅', warning: '⚠️', info: 'ℹ️' }
  const copyOffer = (customerId) => {
    const msg = `Hi ${customerId}, we miss you at Retailer Recommendation System! Here's a special offer just for you.`
    navigator.clipboard.writeText(msg)
    setOfferSent(customerId)
  }

  return (
    <div className="animate-fadeIn space-y-4">
      <h2 className="text-3xl font-bold">Business Tips For You</h2>
      <p className="text-slate-600">Based on your store data, here is what we recommend</p>
      <div className="grid gap-4 md:grid-cols-3">
        {data.insight_cards.map((card, i) => (
          <div key={i} className={`rounded-2xl border-l-4 p-5 ${styleByType[card.type] || styleByType.info}`}>
            <p className="text-xl">{iconByType[card.type] || 'ℹ️'}</p>
            <p className="mt-1 font-bold">{card.title}</p>
            <p className="text-slate-700">{card.message}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h3 className="mb-3 text-lg font-semibold">Your Revenue Over the Last 12 Months</h3>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={data.revenue_trend}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip />
            <Area type="monotone" dataKey="revenue" stroke="#10B981" fill="#A7F3D0" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h3 className="text-xl font-semibold">Customers at Risk of Leaving</h3>
        <p className="mb-3 text-sm text-slate-600">These customers haven't visited in a while. A small gesture could bring them back.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr><th className="py-2">Customer ID</th><th>Days Since Last Visit</th><th>Total Spent</th><th>Action</th></tr></thead>
            <tbody>
              {data.churn_risk_customers.map((c) => (
                <tr key={c.customer_id} className="border-b">
                  <td className="py-2">{c.customer_id}</td>
                  <td>{c.days_since_purchase}</td>
                  <td>£{Number(c.total_spend || 0).toFixed(2)}</td>
                  <td>
                    <button onClick={() => copyOffer(c.customer_id)} className="rounded bg-emerald-500 px-3 py-1 text-white">Send Offer</button>
                    {offerSent === c.customer_id ? <span className="ml-2 text-xs text-slate-500">Message copied</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

