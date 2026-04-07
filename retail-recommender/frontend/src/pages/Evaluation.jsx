import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getEvaluation, safeFetch } from '../api'
import LoadingSpinner from '../components/LoadingSpinner'

/* ── helpers ─────────────────────────────────────────────── */

// Maps a silhouette value (-1…1) to a 0-100% position on a 320px-wide bar
const SilhouetteBar = ({ value }) => {
  const pct = Math.round(((value + 1) / 2) * 100) // -1→0%, 1→100%
  const good = value >= 0.3
  const label = value >= 0.5 ? 'Excellent' : value >= 0.3 ? 'Good' : value >= 0 ? 'Fair' : 'Poor'
  const dotColor = good ? '#10B981' : '#F59E0B'
  return (
    <div className="my-3">
      <div className="relative h-3 rounded-full bg-slate-200">
        <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-red-400 via-amber-300 to-emerald-400 w-full opacity-30" />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-5 w-5 rounded-full border-2 border-white shadow"
          style={{ left: `calc(${pct}% - 10px)`, background: dotColor }}
        />
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-400">
        <span>-1 (bad)</span>
        <span className={`font-semibold ${good ? 'text-emerald-600' : 'text-amber-600'}`}>
          {value} — {label}
        </span>
        <span>+1 (perfect)</span>
      </div>
    </div>
  )
}

// Segment colours
const SEG_COLORS = {
  'High Value': '#10B981',
  Regular: '#3B82F6',
  Occasional: '#F59E0B',
  New: '#8B5CF6',
}

const SegmentStackedBar = ({ distribution }) => {
  if (!distribution) return null
  const total = Object.values(distribution).reduce((a, b) => a + b, 0)
  if (!total) return null
  return (
    <div>
      <div className="flex h-6 w-full overflow-hidden rounded-full">
        {Object.entries(distribution).map(([seg, count]) => (
          <div
            key={seg}
            title={`${seg}: ${count}`}
            style={{ width: `${(count / total) * 100}%`, background: SEG_COLORS[seg] || '#94A3B8' }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {Object.entries(distribution).map(([seg, count]) => (
          <div key={seg} className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: SEG_COLORS[seg] || '#94A3B8' }} />
            {seg}: {count}
          </div>
        ))}
      </div>
    </div>
  )
}

const HowMeasured = ({ text }) => (
  <div className="mb-4 rounded-lg bg-slate-50 p-3 text-sm italic text-slate-500">{text}</div>
)

const MetricPill = ({ label, value, unit, good }) => {
  const color = good === null ? 'text-slate-700' : good ? 'text-emerald-600' : 'text-amber-600'
  return (
    <div className="flex flex-col items-center rounded-xl bg-white px-3 py-2 shadow-sm ring-1 ring-slate-200 text-center">
      <span className={`text-2xl font-bold ${color}`}>
        {value}{unit}
      </span>
      <span className="mt-1 text-xs text-slate-500">{label}</span>
    </div>
  )
}

/* ── page ─────────────────────────────────────────────────── */
export default function Evaluation() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'System Accuracy — Retailer Recommendation System'
    let cancelled = false
    const load = async () => {
      const res = await safeFetch(() => getEvaluation(), { data: null })
      if (cancelled) return
      const payload = res?.data
      if (!payload || payload.error || payload.detail) {
        setError("Couldn't load model evaluation right now. Please ensure the backend is running.")
      } else {
        setData(payload)
        setError('')
      }
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [])

  if (loading) return <LoadingSpinner />
  if (error || !data)
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
        {error || "Couldn't load data right now."}
      </div>
    )

  const { svd = {}, rfm = {}, kmeans = {}, popularity = {}, comparison = {} } = data
  const svdMetrics = svd.metrics || {}
  const rfmMetrics = rfm.metrics || {}
  const kmeansMetrics = kmeans.metrics || {}
  const popMetrics = popularity.metrics || {}

  const svdChartData = [
    { name: 'Precision@5', value: svdMetrics['Precision@5']?.value ?? 0 },
    { name: 'Recall@5', value: svdMetrics['Recall@5']?.value ?? 0 },
    { name: 'Coverage', value: svdMetrics['Coverage']?.value ?? 0 },
  ]

  const svdScore = svd.overall_score ?? 0
  const popScore = popularity.overall_score ?? 0
  const diff = comparison.svd_vs_baseline ?? round1(svdScore - popScore)

  function round1(n) { return Math.round((n ?? 0) * 10) / 10 }

  return (
    <div className="animate-fadeIn space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold">System Accuracy</h2>
        <p className="mt-1 text-slate-500">
          Each model is measured using its own correct evaluation method — not a single score for everything.
        </p>
      </div>

      {/* ── SECTION 1: SVD full-width card ── */}
      <div className="rounded-2xl border-t-4 border-emerald-500 bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xl font-bold">{svd.model_name}</p>
            <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">
              Recommendation Model
            </span>
          </div>
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 ring-2 ring-emerald-400">
            <span className="text-xl font-bold text-emerald-600">{svdScore}%</span>
          </div>
        </div>

        <HowMeasured text={svd.how_evaluated} />

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {Object.entries(svdMetrics).map(([key, m]) => (
            <div key={key} className="rounded-xl border-b-2 border-emerald-400 bg-white p-3 shadow-sm ring-1 ring-slate-100">
              <p className="text-2xl font-bold text-emerald-600">
                {m.value}{m.unit}
              </p>
              <p className="font-semibold">{key}</p>
              <p className="mt-1 text-xs text-slate-400">{m.meaning}</p>
            </div>
          ))}
        </div>

        <p className="mb-2 text-sm font-semibold text-slate-600">Precision@5 vs Recall@5 vs Coverage</p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={svdChartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Tooltip formatter={(v) => `${v}%`} />
            <Bar dataKey="value" fill="#10B981" radius={[4, 4, 0, 0]}>
              {svdChartData.map((_, i) => (
                <Cell key={i} fill={['#10B981', '#34D399', '#6EE7B7'][i]} />
              ))}
              <LabelList dataKey="value" position="top" formatter={(v) => `${v}%`} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── SECTION 2: RFM + KMeans side by side ── */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

        {/* RFM card */}
        <div className="rounded-2xl border-t-4 border-blue-500 bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-bold">{rfm.model_name}</p>
              <span className="mt-1 inline-block rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                Segmentation Model
              </span>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 ring-2 ring-blue-400">
              <span className="text-sm font-bold text-blue-600">{rfm.overall_score ?? 0}%</span>
            </div>
          </div>

          <HowMeasured text={rfm.how_evaluated} />

          {rfmMetrics['Silhouette Score'] && (
            <div className="mb-4">
              <p className="font-semibold">Silhouette Score</p>
              <SilhouetteBar value={rfmMetrics['Silhouette Score'].value} />
              <p className="text-xs text-slate-500">{rfmMetrics['Silhouette Score'].meaning}</p>
            </div>
          )}

          {rfmMetrics['Davies-Bouldin Score'] && (
            <MetricPill
              label="Davies-Bouldin Score"
              value={rfmMetrics['Davies-Bouldin Score'].value}
              unit=" (lower=better)"
              good={rfmMetrics['Davies-Bouldin Score'].value < 1 ? true : false}
            />
          )}

          <div className="mt-4">
            <p className="mb-2 font-semibold">Customer Segment Distribution</p>
            <SegmentStackedBar distribution={rfm.segment_distribution} />
          </div>
        </div>

        {/* KMeans card */}
        <div className="rounded-2xl border-t-4 border-purple-500 bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-bold">{kmeans.model_name}</p>
              <span className="mt-1 inline-block rounded-full bg-purple-100 px-2 py-0.5 text-xs text-purple-700">
                Segmentation Model
              </span>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-50 ring-2 ring-purple-400">
              <span className="text-sm font-bold text-purple-600">{kmeans.overall_score ?? 0}%</span>
            </div>
          </div>

          <HowMeasured text={kmeans.how_evaluated} />

          {kmeansMetrics['Silhouette Score'] && (
            <div className="mb-4">
              <p className="font-semibold">Silhouette Score</p>
              <SilhouetteBar value={kmeansMetrics['Silhouette Score'].value} />
              <p className="text-xs text-slate-500">{kmeansMetrics['Silhouette Score'].meaning}</p>
            </div>
          )}

          {kmeansMetrics['Inertia'] && (
            <div className="mt-3 rounded-lg bg-slate-50 p-3">
              <p className="text-xl font-bold text-purple-600">
                {Number(kmeansMetrics['Inertia'].value).toLocaleString()}
              </p>
              <p className="font-semibold">Inertia</p>
              <p className="text-xs text-slate-500">{kmeansMetrics['Inertia'].meaning}</p>
            </div>
          )}

          {kmeansMetrics['Davies-Bouldin Score'] && (
            <div className="mt-3">
              <MetricPill
                label="Davies-Bouldin Score"
                value={kmeansMetrics['Davies-Bouldin Score'].value}
                unit=" (lower=better)"
                good={kmeansMetrics['Davies-Bouldin Score'].value < 1}
              />
            </div>
          )}
        </div>
      </div>

      {/* ── SECTION 3: Baseline comparison ── */}
      <div className="rounded-2xl border-l-4 border-amber-400 bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center gap-3">
          <p className="text-xl font-bold">{popularity.model_name}</p>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">Baseline</span>
        </div>
        <HowMeasured text={popularity.how_evaluated} />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Baseline metric */}
          <div>
            {popMetrics['Precision@5'] && (
              <>
                <p className="text-4xl font-bold text-amber-500">
                  {popMetrics['Precision@5'].value}%
                </p>
                <p className="mt-1 font-semibold">Precision@5</p>
                <p className="mt-1 text-sm text-slate-500">{popMetrics['Precision@5'].meaning}</p>
              </>
            )}
            {popularity.note && (
              <p className="mt-3 text-sm italic text-slate-400">{popularity.note}</p>
            )}
          </div>

          {/* SVD vs Baseline */}
          <div className="rounded-xl bg-emerald-50 p-5">
            <p className="mb-3 text-center font-semibold text-slate-700">
              {diff > 10
                ? `SVD scores ${diff > 0 ? '+' : ''}${diff}% vs the baseline`
                : diff >= 0
                ? `SVD scores ${diff}% above the baseline`
                : `Baseline outperforms SVD by ${Math.abs(diff)}% on this dataset`}
            </p>

            <div className="space-y-2">
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-500">
                  <span>Popularity</span>
                  <span>{popScore}%</span>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-4 rounded-full bg-amber-400"
                    style={{ width: `${Math.min(100, popScore)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-500">
                  <span>SVD</span>
                  <span>{svdScore}%</span>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-4 rounded-full bg-emerald-500"
                    style={{ width: `${Math.min(100, svdScore)}%` }}
                  />
                </div>
              </div>
            </div>

            <p className="mt-3 text-center text-sm italic text-slate-500">
              {diff > 10
                ? 'Personalisation is working well. SVD significantly outperforms the simple popularity approach.'
                : 'Dataset is small. SVD improves with more customer data.'}
            </p>
          </div>
        </div>
      </div>

      {/* ── SECTION 4: Metrics reference table ── */}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h3 className="mb-4 text-xl font-semibold">Understanding These Metrics</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="px-4 py-2 font-semibold">Metric</th>
                <th className="px-4 py-2 font-semibold">Plain English</th>
                <th className="px-4 py-2 font-semibold">Good Range</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Precision@5', 'Out of 5 suggestions, how many were correct', '> 30%'],
                ['Recall@5', 'How many of the customer\'s actual purchases were found', '> 20%'],
                ['Coverage', '% of the product catalogue the system can recommend', '> 50%'],
                ['Silhouette Score', 'How clearly separated the customer groups are', '> 0.3'],
                ['Davies-Bouldin Score', 'Compactness of each cluster — lower is better', '< 1.0'],
                ['Inertia', 'How tight the clusters are internally — lower is better', 'Lower = better'],
              ].map(([metric, plain, range], i) => (
                <tr key={metric} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                  <td className="px-4 py-2 font-semibold">{metric}</td>
                  <td className="px-4 py-2 text-slate-600">{plain}</td>
                  <td className="px-4 py-2 text-emerald-600">{range}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
