import { Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import Customers from './pages/Customers'
import Dashboard from './pages/Dashboard'
import Evaluation from './pages/Evaluation'
import MLModels from './pages/MLModels'
import Insights from './pages/Insights'
import Inventory from './pages/Inventory'
import PopularProducts from './pages/PopularProducts'
import Recommendations from './pages/Recommendations'
import Segments from './pages/Segments'
import Upload from './pages/Upload'

function App() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="p-4 md:ml-[240px] md:p-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/recommend/:id" element={<Recommendations />} />
          <Route path="/segments" element={<Segments />} />
          <Route path="/popular" element={<PopularProducts />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/evaluation" element={<Evaluation />} />
          <Route path="/models" element={<MLModels />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
