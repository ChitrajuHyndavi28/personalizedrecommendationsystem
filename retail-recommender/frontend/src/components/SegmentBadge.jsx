const colors = {
  'High Value': 'bg-emerald-100 text-emerald-800',
  Regular: 'bg-blue-100 text-blue-800',
  Occasional: 'bg-amber-100 text-amber-800',
  New: 'bg-purple-100 text-purple-800',
}

export default function SegmentBadge({ segment }) {
  const value = segment || 'Unknown'
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${colors[value] || 'bg-slate-100 text-slate-700'}`}>
      {value}
    </span>
  )
}

