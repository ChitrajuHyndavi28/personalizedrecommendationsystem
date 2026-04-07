const borderMap = {
  emerald: 'border-emerald-500',
  blue: 'border-blue-500',
  amber: 'border-amber-500',
  purple: 'border-purple-500',
  slate: 'border-slate-400',
}

export default function StatCard({ title, value, subtitle, icon = '📊', color = 'emerald' }) {
  const borderColor = borderMap[color] || borderMap.emerald
  return (
    <div className={`rounded-2xl border-l-4 ${borderColor} bg-white p-5 shadow-sm ring-1 ring-slate-200`}>
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <span className="text-xl">{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
    </div>
  )
}

