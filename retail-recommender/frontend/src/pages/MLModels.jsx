import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getEvaluation, safeFetch } from '../api'
import LoadingSpinner from '../components/LoadingSpinner'

const MODEL_CATALOG = [
  {
    id: 'svd',
    key: 'svd',
    title: 'SVD collaborative filtering',
    shortTitle: 'SVD / matrix factorization',
    badge: 'Recommendations',
    badgeClass: 'bg-emerald-100 text-emerald-800',
    whereUsed:
      'Personal product suggestions on the Recommendations page and in the recommender API. Learns patterns from purchase history.',
    implementation:
      'Python: Trained on aggregated customer–product quantities. Uses SciPy sparse SVD (or the Implicit ALS library when installed) to build latent factors.',
    dataSource: 'UCI Online Retail–style transactions',
  },
  {
    id: 'rfm',
    key: 'rfm',
    title: 'RFM customer scoring',
    shortTitle: 'RFM segmentation',
    badge: 'Customer groups',
    badgeClass: 'bg-blue-100 text-blue-800',
    whereUsed:
      'Customer Groups page and customer profiles: assigns each shopper to High Value, Regular, Occasional, or New from Recency, Frequency, and Monetary scores.',
    implementation:
      'Python: Pandas quartile cuts on R, F, and M; rule-based segment labels (no separate classifier trained).',
    dataSource: 'UCI retail transactions',
  },
  {
    id: 'kmeans',
    key: 'kmeans',
    title: 'K-Means clustering',
    shortTitle: 'K-Means',
    badge: 'Istanbul groups',
    badgeClass: 'bg-purple-100 text-purple-800',
    whereUsed:
      'Optional Istanbul customer grouping: four clusters from age, spend, quantity, and gender encoding, then mapped to readable segment names.',
    implementation:
      'Python: scikit-learn KMeans (4 clusters) on StandardScaler-normalized features.',
    dataSource: 'Customer shopping (Istanbul) dataset',
  },
  {
    id: 'popularity',
    key: 'popularity',
    title: 'Popularity baseline',
    shortTitle: 'Frequency ranking',
    badge: 'Popular products',
    badgeClass: 'bg-amber-100 text-amber-800',
    whereUsed:
      'Popular Products charts and dashboards; baseline to compare against personalized recommendations in evaluation.',
    implementation:
      'Python: Simple frequency and revenue aggregates — no matrix factorization.',
    dataSource: 'UCI + Istanbul data for charts',
  },
]

function metricSummary(modelKey, payload) {
  const m = payload?.[modelKey]
  if (!m || m.error) return null
  const metrics = m.metrics || {}
  if (modelKey === 'svd') {
    const p = metrics['Precision@5']?.value
    const r = metrics['Recall@5']?.value
    const c = metrics.Coverage?.value
    if (p == null && r == null) return null
    return `Precision@5: ${p ?? '—'}% · Recall@5: ${r ?? '—'}% · Coverage: ${c ?? '—'}%`
  }
  if (modelKey === 'rfm' || modelKey === 'kmeans') {
    const sil = metrics['Silhouette Score']?.value
    const q = metrics['Cluster Quality']?.value
    if (sil == null) return null
    return `Silhouette: ${sil} · Quality (scaled): ${q ?? '—'}%`
  }
  if (modelKey === 'popularity') {
    const p = metrics['Precision@5']?.value
    return p != null ? `Hold-out Precision@5: ${p}%` : null
  }
  return null
}

export default function MLModels() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'ML Models — Retailer Recommendation System'
    let cancelled = false
    const load = async () => {
      const res = await safeFetch(() => getEvaluation(), { data: null })
      if (cancelled) return
      const payload = res?.data
      if (!payload || payload.detail) {
        setError('Could not load evaluation data. Start the backend and try again.')
        setData(null)
      } else {
        setData(payload)
        setError('')
      }
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) return <LoadingSpinner />

  const svd = data?.svd
  const rfm = data?.rfm
  const kmeans = data?.kmeans
  const popularity = data?.popularity
  const comparison = data?.comparison || {}

  const svdScore = Number(svd?.overall_score ?? 0)
  const popScore = Number(popularity?.overall_score ?? 0)
  const svdWinsRec = svdScore >= popScore
  const apiBestRec = comparison.best_recommendation_model
  const bestRecName =
    apiBestRec === 'Popularity-Based Model'
      ? 'Popularity baseline'
      : apiBestRec === 'SVD Collaborative Filtering'
        ? 'SVD collaborative filtering'
        : svdWinsRec
          ? 'SVD collaborative filtering'
          : 'Popularity baseline'
  const bestRecDetail = svdWinsRec
    ? `SVD scores higher on the combined recommendation metric (${svdScore}% vs ${popScore}% for the baseline) on the current data.`
    : `On this snapshot the popularity baseline scored higher (${popScore}% vs ${svdScore}% for SVD). More transaction history often helps collaborative filtering.`

  const rfmSeg = Number(rfm?.overall_score ?? 0)
  const kmSeg = Number(kmeans?.overall_score ?? 0)
  const apiBestSeg = comparison.best_segmentation_model
  const bestSegName =
    apiBestSeg === 'KMeans Clustering'
      ? 'K-Means clustering'
      : apiBestSeg === 'RFM Segmentation'
        ? 'RFM segmentation'
        : rfmSeg >= kmSeg
          ? 'RFM segmentation'
          : 'K-Means clustering'
  const bestSegDetail = `Compared using each model’s reported “cluster quality” style score (RFM: ${rfmSeg}%, K-Means: ${kmSeg}%). These measure different datasets — use as a rough guide only.`

  return (
    <div className="animate-fadeIn space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-slate-900">Machine learning models</h2>
        <p className="mt-2 max-w-3xl text-slate-600">
          This project uses <strong>four techniques</strong>: personalized recommendations (SVD/ALS), RFM
          segmentation, K-Means on Istanbul shoppers, and a popularity baseline. Below is where each one appears
          in the app, how it is built, and — when the API is available — live scores from your loaded data.
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          {error} You can still read how each model is used below.{' '}
          <Link to="/evaluation" className="font-semibold underline">
            System Accuracy
          </Link>{' '}
          shows full metrics once the API responds.
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border-l-4 border-emerald-500 bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Best for recommendations</p>
          <p className="mt-2 text-xl font-bold text-slate-900">{bestRecName}</p>
          <p className="mt-2 text-sm text-slate-600">{bestRecDetail}</p>
          {comparison.svd_vs_baseline != null ? (
            <p className="mt-3 text-sm text-slate-500">
              Margin vs baseline:{' '}
              <span className="font-mono font-semibold text-slate-800">
                {comparison.svd_vs_baseline > 0 ? '+' : ''}
                {comparison.svd_vs_baseline}%
              </span>
            </p>
          ) : null}
        </div>
        <div className="rounded-2xl border-l-4 border-violet-500 bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <p className="text-sm font-semibold uppercase tracking-wide text-violet-700">Stronger segment scores (same scale)</p>
          <p className="mt-2 text-xl font-bold text-slate-900">{bestSegName}</p>
          <p className="mt-2 text-sm text-slate-600">{bestSegDetail}</p>
        </div>
      </section>

      <section className="rounded-2xl bg-slate-900 p-6 text-white shadow-sm">
        <h3 className="text-lg font-semibold">Quick reference</h3>
        <ul className="mt-3 list-inside list-disc space-y-2 text-sm text-slate-200">
          <li>
            <strong className="text-white">Recommendations</strong> → SVD / matrix factorization (primary ML for “what to suggest”).
          </li>
          <li>
            <strong className="text-white">Customer Groups (RFM)</strong> → Rule-based RFM scores from your retail transactions.
          </li>
          <li>
            <strong className="text-white">Istanbul clustering</strong> → K-Means on demographic and spend features.
          </li>
          <li>
            <strong className="text-white">Popular Products &amp; baseline</strong> → Ranking by purchase frequency (not personalized ML).
          </li>
        </ul>
      </section>

      <section>
        <h3 className="mb-4 text-xl font-semibold text-slate-900">All models in detail</h3>
        <div className="grid gap-5 md:grid-cols-2">
          {MODEL_CATALOG.map((row) => {
            const live = data ? metricSummary(row.key, data) : null
            return (
              <article
                key={row.id}
                className="flex flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="text-lg font-bold text-slate-900">{row.title}</h4>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${row.badgeClass}`}>
                    {row.badge}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-slate-500">{row.shortTitle}</p>
                <div className="mt-4 space-y-3 text-sm text-slate-600">
                  <div>
                    <span className="font-semibold text-slate-800">Where in the app: </span>
                    {row.whereUsed}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">How it is implemented: </span>
                    {row.implementation}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Data: </span>
                    {row.dataSource}
                  </div>
                </div>
                {live ? (
                  <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <span className="font-semibold text-slate-800">Current metrics: </span>
                    {live}
                  </div>
                ) : data && data[row.key]?.error ? (
                  <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{data[row.key].error}</div>
                ) : null}
              </article>
            )
          })}
        </div>
      </section>

      <p className="text-center text-sm text-slate-500">
        For charts and full definitions see{' '}
        <Link to="/evaluation" className="font-semibold text-emerald-700 underline">
          System Accuracy
        </Link>
        .
      </p>
    </div>
  )
}
