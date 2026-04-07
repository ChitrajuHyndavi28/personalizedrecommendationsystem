import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { uploadFile } from '../api'
import { useEffect } from 'react'

export default function Upload() {
  const navigate = useNavigate()
  const [file, setFile] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('idle')
  const [rows, setRows] = useState(0)
  const [successNote, setSuccessNote] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Upload Data — Retailer Recommendation System'
  }, [])

  const formatUploadError = (e) => {
    const status = e?.response?.status
    const data = e?.response?.data

    if (e?.code === 'ECONNABORTED' || e?.message?.includes('timeout')) {
      return 'Request timed out. Try a smaller CSV (under ~100k rows) or run the backend closer to the data folder. The dev proxy is set to 15 minutes — very large uploads may still need a smaller file.'
    }
    if (!e?.response) {
      return 'Cannot reach the API. Start the backend: cd backend → uvicorn main:app --reload --port 8000. Vite must proxy /api to that port (see vite.config.js).'
    }
    if (status === 413) {
      return 'File is too large for the server. Try splitting the CSV.'
    }
    if (status === 504 || status === 502) {
      return `Gateway timeout (${status}). The file may be too big for one request — use a smaller sample (e.g. 20k–50k rows) or increase proxy/backend limits.`
    }

    const detail = data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      const parts = detail.map((d) => (typeof d === 'string' ? d : d?.msg || JSON.stringify(d))).filter(Boolean)
      if (parts.length) return parts.join(' ')
    }
    if (detail && typeof detail === 'object') {
      try {
        return JSON.stringify(detail)
      } catch {
        /* fall through */
      }
    }
    if (typeof data === 'string' && data.length > 0 && data.length < 800) {
      return data.replace(/<[^>]+>/g, ' ').slice(0, 500)
    }
    if (data?.message && typeof data.message === 'string') return data.message

    return `Upload failed (HTTP ${status || '?'}). ${e?.message || 'No details from server.'}`
  }

  const upload = async () => {
    if (!file) return
    setStatus('uploading')
    setError('')
    setSuccessNote('')
    let timer
    try {
      timer = setInterval(() => setProgress((p) => Math.min(p + 10, 90)), 400)
      const res = await uploadFile(file)
      setProgress(100)
      const body = res?.data
      if (body?.status === 'success' || body?.rows_processed != null) {
        setRows(body.rows_processed || 0)
        setSuccessNote(typeof body?.note === 'string' ? body.note : '')
        setStatus('success')
      } else {
        setStatus('error')
        setError(typeof body?.detail === 'string' ? body.detail : 'Unexpected response from server.')
      }
    } catch (e) {
      setStatus('error')
      setError(formatUploadError(e))
    } finally {
      if (timer) clearInterval(timer)
    }
  }

  const sampleCsv = `Invoice,StockCode,Description,Quantity,InvoiceDate,Price,Customer ID,Country
10001,P001,Notebook,2,2026-01-10,50,90001,India
10002,P002,Pen Set,1,2026-01-11,12.5,90002,India
10003,P003,T-Shirt,3,2026-01-12,20,90003,India
10004,P001,Notebook,1,2026-01-12,50,90002,India
10005,P004,Water Bottle,2,2026-01-13,15,90001,India`

  const downloadSample = () => {
    const blob = new Blob([sampleCsv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'sample_sales_data.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="animate-fadeIn space-y-4">
      <h2 className="text-3xl font-bold">Add Your Store Data</h2>
      <p className="text-slate-600">Upload your sales records and we will automatically find patterns and suggestions</p>
      <p className="text-sm text-slate-500">
        Large files can take several minutes while the system retrains models — keep this page open until you see a success message.
      </p>
      <label
        className={`block cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
          dragOver ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-white'
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); setFile(e.dataTransfer.files?.[0] || null) }}
      >
        <p className="text-5xl">📁</p>
        <p className="mt-2 text-lg font-semibold">Drag your file here or click to browse</p>
        <p className="mt-2 text-slate-500">Supports CSV and Excel files (.csv, .xlsx)</p>
        <input type="file" className="hidden" accept=".csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      </label>
      {file ? <p className="text-sm text-slate-700">Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)</p> : null}
      <button onClick={upload} disabled={!file || status === 'uploading'} className="rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-white disabled:opacity-50">
        Process My Data
      </button>
      {status === 'uploading' && (
        <div className="h-3 rounded-full bg-slate-200">
          <div className="h-3 rounded-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
      {status === 'success' && (
        <div className="rounded-2xl bg-emerald-50 p-6 text-emerald-900">
          <p className="text-4xl">✅</p>
          <p className="mt-1 text-lg font-semibold">Your data has been processed!</p>
          <p>{rows} transaction rows loaded into the model</p>
          {successNote ? <p className="mt-2 text-sm text-emerald-800">{successNote}</p> : null}
          <p>Recommendations are now ready</p>
          <button onClick={() => navigate('/')} className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-white">View Your Dashboard</button>
        </div>
      )}
      {status === 'error' && (
        <div className="rounded-2xl bg-red-50 p-4 text-red-700">
          <p>{error}</p>
          <button onClick={upload} className="mt-2 rounded border border-red-300 px-3 py-1">Retry</button>
        </div>
      )}
      <button onClick={downloadSample} className="rounded-lg border border-slate-300 bg-white px-4 py-2">Download Sample File</button>
    </div>
  )
}

