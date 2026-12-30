/**
 * Reseller API service — covers every endpoint in the reseller module.
 *
 * Profile     POST/GET/PATCH  /reseller/profile
 * Products    GET             /reseller/products
 * Shares      POST/GET        /reseller/shares
 * Margin      POST            /reseller/margin/quote
 * Orders      POST/GET        /reseller/orders  (order placement is in Checkout)
 * Earnings    GET summary + list
 * Settlements GET list + GET one + POST request
 * Bank accts  POST/GET/PATCH/DELETE + set-primary
 */

import { apiRequest } from '../api'

// ── Profile ──────────────────────────────────────────────────────────────────

export async function applyResellerProfile(body) {
  // body: { displayName, phone? }
  const res = await apiRequest('/reseller/profile', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res?.data ?? null
}

export async function getResellerProfile() {
  const res = await apiRequest('/reseller/profile')
  return res?.data ?? null
}

export async function updateResellerProfile(body) {
  // body: { displayName?, phone? }
  const res = await apiRequest('/reseller/profile', {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return res?.data ?? null
}

// ── Products ─────────────────────────────────────────────────────────────────

export async function listResellerProducts({ page = 1, limit = 20, search } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (search) params.set('search', search)
  const res = await apiRequest(`/reseller/products?${params.toString()}`)
  return res?.data ?? { items: [], page, limit, total: 0 }
}

// ── Shares ───────────────────────────────────────────────────────────────────

export async function createShare(productId, margin) {
  const body = { productId }
  if (margin !== undefined && margin !== '' && margin !== null) {
    const parsed = Number(margin)
    if (!Number.isNaN(parsed) && parsed >= 0) {
      body.margin = String(parsed)
    }
  }
  const res = await apiRequest('/reseller/shares', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res?.data ?? null
}

export async function resolveShareCode(code) {
  const res = await apiRequest(`/reseller/shares/resolve/${encodeURIComponent(code)}`)
  return res?.data ?? null
}

export async function listShares({ page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  const res = await apiRequest(`/reseller/shares?${params.toString()}`)
  return res?.data ?? { items: [], page, limit, total: 0 }
}

// ── Margin quote ─────────────────────────────────────────────────────────────

export async function quoteMargin({ variantId, quantity, margin }) {
  // margin must be a string like "50.00"
  const res = await apiRequest('/reseller/margin/quote', {
    method: 'POST',
    body: JSON.stringify({ variantId, quantity, margin: String(margin) }),
  })
  return res?.data ?? null
}

// ── Earnings ─────────────────────────────────────────────────────────────────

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

// ── Settlements ───────────────────────────────────────────────────────────────

export async function listSettlements({ page = 1, limit = 20, status } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (status) params.set('status', status)
  const res = await apiRequest(`/reseller/settlements?${params.toString()}`)
  return res?.data ?? { items: [], pagination: {} }
}

export async function getSettlement(id) {
  const res = await apiRequest(`/reseller/settlements/${id}`)
  return res?.data ?? null
}

export async function requestSettlement(bankAccountId) {
  // bankAccountId is optional — backend uses primary verified account if omitted
  const body = bankAccountId ? { bankAccountId } : {}
  const res = await apiRequest('/reseller/settlements', {
    method: 'POST',
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify(body),
  })
  return res?.data ?? null
}

// ── Bank accounts ─────────────────────────────────────────────────────────────

export async function listBankAccounts() {
  const res = await apiRequest('/reseller/bank-accounts')
  return res?.data ?? []
}

export async function getBankAccount(id) {
  const res = await apiRequest(`/reseller/bank-accounts/${id}`)
  return res?.data ?? null
}

export async function createBankAccount(body) {
  // body: { accountHolderName, accountNumber, ifsc, bankName?, upiId? }
  const res = await apiRequest('/reseller/bank-accounts', {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return res?.data ?? null
}

export async function updateBankAccount(id, body) {
  const res = await apiRequest(`/reseller/bank-accounts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return res?.data ?? null
}

export async function setPrimaryBankAccount(id) {
  const res = await apiRequest(`/reseller/bank-accounts/${id}/primary`, {
    method: 'PATCH',
    body: JSON.stringify({}),
  })
  return res?.data ?? null
}

export async function deleteBankAccount(id) {
  const res = await apiRequest(`/reseller/bank-accounts/${id}`, {
    method: 'DELETE',
  })
  return res?.data ?? null
}

// ── Order contacts ────────────────────────────────────────────────────────────

export async function getResellerOrderCustomerContact(orderId) {
  const res = await apiRequest(`/reseller/orders/${orderId}/customer-contact`)
  return res?.data ?? null
}

export async function getResellerOrderSellerContacts(orderId) {
  const res = await apiRequest(`/reseller/orders/${orderId}/seller-contact`)
  return res?.data ?? null
}
