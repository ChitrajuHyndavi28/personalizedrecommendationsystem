import { Link } from 'react-router-dom'
import SegmentBadge from './SegmentBadge'

export default function CustomerRow({ customer }) {
  return (
    <tr className="border-b border-slate-100">
      <td className="px-4 py-3">{customer.customer_id}</td>
      <td className="px-4 py-3"><SegmentBadge segment={customer.segment} /></td>
      <td className="px-4 py-3">{customer.last_purchase?.slice(0, 10) || 'N/A'}</td>
      <td className="px-4 py-3">{Math.round(customer.total_spent || 0)}</td>
      <td className="px-4 py-3">
        <Link className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-medium text-white" to={`/recommend/${customer.customer_id}`}>
          View Recommendations
        </Link>
      </td>
    </tr>
  )
}

