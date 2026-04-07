export default function RecommendCard({ item, maxScore }) {
  const percent = Math.min(100, Math.round(((item.score || 0) / Math.max(maxScore, 1)) * 100))
  const color = percent > 60 ? 'bg-emerald-500' : 'bg-amber-500'

  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <h3 className="text-lg font-semibold text-slate-900">{item.product_name}</h3>
      <p className="mt-1 text-xs text-slate-500">ID: {item.product_id}</p>
      <p className="mt-3 text-sm text-slate-600">This customer will likely buy this</p>
      <div className="mt-3 h-3 w-full rounded-full bg-slate-200">
        <div className={`h-3 rounded-full ${color}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

