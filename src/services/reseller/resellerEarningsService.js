import { apiRequest } from '../api'

/**
 * Reseller earnings & settlement APIs (backend module: src/modules/reseller).
 *
 * All endpoints require the logged-in customer to have an APPROVED reseller
 * profile. Requests from non-resellers fail with 403/404 - callers should
 * treat those as "section unavailable" and hide the UI.
 *
 * Earning statuses (backend): PENDING, ELIGIBLE, IN_SETTLEMENT, SETTLED, CANCELLED
 * Settlement statuses (backend): REQUESTED, APPROVED, REJECTED, PROCESSING, PAID, FAILED
 */

function notResellerError(err) {
  return err?.status === 403 || err?.status === 404
}

export async function getEarningsSummary() {
  const res = await apiRequest('/reseller/earnings/summary')
  return res?.data ?? null
}

export async function listEarnings({ page = 1, limit = 20, status } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (status) params.set('status', status)
  const res = await apiRequest(`/reseller/earnings?${params.toString()}`)
  return res?.data ?? { items: [], pagination: {} }
}

/**
 * The earnings API has no orderId filter, so we walk the pages
 * (newest first) and collect the rows of one order.
 */
export async function findEarningsForOrder(orderId, maxPages = 5) {
  const rows = []
  let page = 1
  let totalPages = 1

  while (page <= Math.min(maxPages, totalPages)) {
    const data = await listEarnings({ page, limit: 50 })
    const items = data?.items || []
    rows.push(...items.filter((e) => e.orderId === orderId))

    const p = data?.pagination || {}
    totalPages = p.totalPages || 1
    if (page >= totalPages) break
    page += 1
  }

  return rows
}

export async function listSettlements({ page = 1, limit = 20, status } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (status) params.set('status', status)
  const res = await apiRequest(`/reseller/settlements?${params.toString()}`)
  return res?.data ?? { items: [], pagination: {} }
}

export async function getSettlement(settlementId) {
  const res = await apiRequest(`/reseller/settlements/${settlementId}`)
  return res?.data ?? null
}

export { notResellerError }
