import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 12000,
})

// Backward compatibility for older calls like api.get('/api/stats').
api.interceptors.request.use((config) => {
  if (typeof config.url === 'string' && config.url.startsWith('/api/')) {
    config.url = config.url.replace('/api/', '/')
  }
  return config
})

export const getStats = () => api.get('/stats')
export const getCustomers = (page, limit) => api.get('/customers', { params: { page, limit } })
export const getRecommendations = (id) => api.get(`/recommend/${id}`)
export const getSegments = () => api.get('/segments')
export const getPopular = () => api.get('/popular')
export const getInsights = () => api.get('/insights')
export const getEvaluation = () => api.get('/evaluation')
export const getInventory = () => api.get('/inventory')
export const getRestockTips = () => api.get('/inventory/restock-tips')
export const getInventoryCategorySummary = () => api.get('/inventory/category-summary')
export const searchCustomers = (q) => api.get('/search', { params: { q } })
/** Upload retrains models and can take several minutes — use a long timeout. */
export const uploadFile = (file) => {
  const form = new FormData()
  form.append('file', file)
  return api.post('/upload', form, { timeout: 900000 })
}

export const safeFetch = async (fn, fallback) => {
  try {
    return await fn()
  } catch {
    return fallback
  }
}

export default api
