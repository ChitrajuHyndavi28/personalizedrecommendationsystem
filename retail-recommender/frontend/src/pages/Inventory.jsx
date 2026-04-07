import { useEffect, useMemo, useState } from 'react'
import { getInventory, getInventoryCategorySummary, getRestockTips, safeFetch } from '../api'
import LoadingSpinner from '../components/LoadingSpinner'

const statusCls = {
  Critical: 'bg-red-100 text-red-700',
  Low: 'bg-amber-100 text-amber-700',
  Medium: 'bg-blue-100 text-blue-700',
  Good: 'bg-emerald-100 text-emerald-700',
}

export default function Inventory() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [inventory, setInventory] = useState(null)
  const [tips, setTips] = useState([])
  const [categories, setCategories] = useState([])
  const [orderedRows, setOrderedRows] = useState({})
  const [toast, setToast] = useState('')
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    document.title = 'Stock & Restock Planner — Retailer Recommendation System'
    const load = async () => {
      setLoading(true)
      const invRes = await safeFetch(() => getInventory(), { data: null })
      const tipsRes = await safeFetch(() => getRestockTips(), { data: { tips: [] } })
      const catRes = await safeFetch(() => getInventoryCategorySummary(), { data: { category_summary: [] } })
      setInventory(invRes.data)
      setTips(tipsRes?.data?.tips || [])
      setCategories(catRes?.data?.category_summary || [])
      setError(invRes?.data && !invRes?.data?.error ? '' : "Couldn't load inventory right now.")
      setLoading(false)
    }
    load()
  }, [])

  const attentionItems = useMemo(() => {
    if (!inventory) return []
    return [...(inventory.critical_items || []), ...(inventory.low_items || [])].sort((a, b) => {
      if (a.stock_status === b.stock_status) return a.days_until_restock - b.days_until_restock
      return a.stock_status === 'Critical' ? -1 : 1
    })
  }, [inventory])

  const markOrdered = (productId) => {
    setOrderedRows((prev) => ({ ...prev, [productId]: true }))
    setToast('Order placed!')
    setTimeout(() => setToast(''), 2000)
  }

  const dotCls = (days) => {
    if (days <= 0) return 'bg-red-500'
    if (days <= 7) return 'bg-amber-500'
    if (days <= 14) return 'bg-blue-500'
    return 'bg-emerald-500'
  }

  const dateLabel = (item) => {
    if (item.days_until_restock <= 0) return 'TODAY'
    if (item.days_until_restock <= 7) return `In ${item.days_until_restock} days`
    return item.restock_by_date
  }

  if (loading) return <LoadingSpinner />
  if (error) return <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">{error}</div>
  if (!inventory) return null

  const s = inventory.summary || {}

  return (
    <div className="animate-fadeIn space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-slate-900">Stock & Restock Planner</h2>
        <p className="mt-1 text-slate-500">Know exactly when to order so your store never runs out of any product.</p>
      </div>

      {toast ? <div className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{toast}</div> : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border-l-4 border-red-500 bg-red-50 p-4">
          <p className="text-sm">⚠️ Need to Order Today</p>
          <p className="text-3xl font-bold">{s.critical_count || 0}</p>
        </div>
        <div className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-4">
          <p className="text-sm">📉 Order Within This Week</p>
          <p className="text-3xl font-bold">{s.low_count || 0}</p>
        </div>
        <div className="rounded-xl border-l-4 border-emerald-500 bg-emerald-50 p-4">
          <p className="text-sm">✅ Well Stocked Products</p>
          <p className="text-3xl font-bold">{s.good_count || 0}</p>
        </div>
        <div className="rounded-xl border-l-4 border-blue-500 bg-blue-50 p-4">
          <p className="text-sm">📦 Total Products Tracked</p>
          <p className="text-3xl font-bold">{s.total_products || 0}</p>
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="text-xl font-semibold">Smart Restock Alerts</h3>
        <div className="space-y-2">
          {tips.map((tip, idx) => {
            const cls =
              tip.urgency === 'critical'
                ? 'border-red-500 bg-red-50'
                : tip.urgency === 'high'
                ? 'border-amber-400 bg-amber-50'
                : 'border-emerald-400 bg-emerald-50'
            const icon = tip.urgency === 'critical' ? '⚠️' : tip.urgency === 'high' ? '📢' : '✅'
            return (
              <div key={`${tip.title}-${idx}`} className={`rounded-xl border-l-4 p-4 ${cls}`}>
                <p className="font-semibold">
                  {icon} {tip.title}
                </p>
                <p className="text-sm text-slate-700">{tip.message}</p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h3 className="mb-4 text-xl font-semibold">Products That Need Attention</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2">Product Name</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Stock Left</th>
                <th className="px-3 py-2">Daily Sales</th>
                <th className="px-3 py-2">Reorder By</th>
                <th className="px-3 py-2">Order Qty</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {attentionItems.map((item) => (
                <tr key={item.product_id} className={`border-t ${orderedRows[item.product_id] ? 'opacity-70 line-through' : ''}`}>
                  <td className="px-3 py-2">{item.product_name}</td>
                  <td className="px-3 py-2">{item.category}</td>
                  <td className="px-3 py-2">{item.current_stock}</td>
                  <td className="px-3 py-2">{item.avg_daily_sales}</td>
                  <td className="px-3 py-2">{item.restock_by_date}</td>
                  <td className="px-3 py-2">{item.suggested_order_qty}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${statusCls[item.stock_status] || 'bg-slate-100 text-slate-600'}`}>
                      {item.stock_status}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => markOrdered(item.product_id)}
                      className="rounded-lg border border-emerald-500 px-3 py-1 text-emerald-600 hover:bg-emerald-50"
                    >
                      Mark as Ordered
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h3 className="text-xl font-semibold">Upcoming Restock Schedule</h3>
        <p className="mb-4 text-sm text-slate-500">Order these products on or before the dates shown to avoid running out.</p>
        <div className="space-y-3">
          {(inventory.upcoming_30days || []).map((item) => (
            <div key={`${item.product_id}-${item.restock_by_date}`} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
              <span className={`h-3 w-3 rounded-full ${dotCls(item.days_until_restock)}`} />
              <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold">{dateLabel(item)}</span>
              <p className="text-sm">
                <span className="font-semibold">{item.product_name}</span> - Order {item.suggested_order_qty} units
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-semibold">All Products — Stock Overview</h3>
          <button className="rounded-lg border px-3 py-1.5 text-sm" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Hide All Products' : 'Show All Products'}
          </button>
        </div>
        {showAll ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Current Stock</th>
                  <th className="px-3 py-2">Max Stock</th>
                  <th className="px-3 py-2">Avg Daily Sales</th>
                  <th className="px-3 py-2">Days Left</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {(inventory.all_products || []).map((item) => {
                  const maxStock = Number(item.max_stock || 0)
                  const pct = maxStock > 0 ? Math.min(100, (Number(item.current_stock) / maxStock) * 100) : 0
                  const barColor = pct < 30 ? 'bg-red-500' : pct <= 60 ? 'bg-amber-500' : 'bg-emerald-500'
                  return (
                    <tr key={`all-${item.product_id}`} className="border-t">
                      <td className="px-3 py-2">{item.product_name}</td>
                      <td className="px-3 py-2">{item.category}</td>
                      <td className="px-3 py-2">
                        {item.current_stock}
                        <div className="mt-1 h-1.5 w-full rounded bg-slate-200">
                          <div className={`h-1.5 rounded ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="px-3 py-2">{item.max_stock ?? '-'}</td>
                      <td className="px-3 py-2">{item.avg_daily_sales}</td>
                      <td className="px-3 py-2">{item.days_of_stock_left}</td>
                      <td className="px-3 py-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${statusCls[item.stock_status] || 'bg-slate-100 text-slate-600'}`}>
                          {item.stock_status}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section>
        <h3 className="mb-3 text-xl font-semibold">Stock Health by Category</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((cat) => {
            const needs = Number(cat.critical_count || 0) + Number(cat.low_count || 0)
            return (
              <div key={cat.category} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <p className="font-semibold">{cat.category}</p>
                <p className="text-sm text-slate-600">Total products: {cat.products_total}</p>
                <div className="mt-2 flex gap-2 text-xs">
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">Critical: {cat.critical_count}</span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">Low: {cat.low_count}</span>
                </div>
                {needs > 0 ? <p className="mt-2 text-sm text-red-600">{needs} products need attention</p> : null}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
