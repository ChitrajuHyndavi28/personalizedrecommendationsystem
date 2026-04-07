import { NavLink, useLocation } from 'react-router-dom'

const navItems = [
  { to: '/', label: '🏠 Dashboard' },
  { to: '/customers', label: '👥 Customers' },
  { to: '/recommend/0', label: '🎯 Recommendations' },
  { to: '/segments', label: '📊 Customer Groups' },
  { to: '/popular', label: '🔥 Popular Products' },
  { to: '/inventory', label: '📦 Stock & Restock' },
  { to: '/insights', label: '💡 Business Tips' },
  { to: '/upload', label: '📁 Upload Data' },
  { to: '/evaluation', label: '📈 System Accuracy' },
  { to: '/models', label: '🤖 ML Models' },
]

export default function Navbar() {
  const location = useLocation()
  const isActive = (to) => {
    if (to === '/') return location.pathname === '/'
    if (to === '/recommend/0') return location.pathname.startsWith('/recommend/')
    return location.pathname.startsWith(to)
  }

  return (
    <aside className="fixed left-0 top-0 hidden h-screen w-[240px] flex-col bg-[#0F172A] text-white md:flex">
      <div className="px-6 pb-5 pt-6">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold">Retailer Recommendation System</h1>
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={() =>
              `block rounded-md border-l-4 px-4 py-3 text-sm transition ${
                isActive(item.to)
                  ? 'border-emerald-500 bg-slate-800/80'
                  : 'border-transparent hover:border-emerald-500 hover:bg-slate-700/40'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

