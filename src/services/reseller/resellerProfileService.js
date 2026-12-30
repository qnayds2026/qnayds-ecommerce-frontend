/**
 * Lightweight reseller profile cache.
 *
 * The backend returns 404 for every reseller API if the user has no approved
 * reseller profile. This module checks the profile once and caches the result
 * in sessionStorage so components don't fire known-to-fail API calls on every
 * mount (which is especially noisy in React 18 Strict Mode dev builds).
 *
 * Cache key: 'resellerStatus'
 *   'unknown'    — not checked yet this session
 *   'approved'   — backend confirmed an approved profile
 *   'none'       — backend confirmed no profile (403 / 404)
 */

import { apiRequest } from '../api'

const KEY = 'resellerStatus'

export function getCachedResellerStatus() {
  return sessionStorage.getItem(KEY) || 'unknown'
}

export function setCachedResellerStatus(status) {
  sessionStorage.setItem(KEY, status)
}

export function clearResellerCache() {
  sessionStorage.removeItem(KEY)
}

/**
 * Returns true if the user has an approved reseller profile.
 * Result is cached for the session so the API is called at most once.
 */
export async function checkResellerStatus() {
  const cached = getCachedResellerStatus()
  if (cached === 'approved') return true
  if (cached === 'none') return false

  try {
    const res = await apiRequest('/reseller/profile')
    const profile = res?.data ?? res
    const isApproved = profile?.status === 'APPROVED'
    setCachedResellerStatus(isApproved ? 'approved' : 'none')
    return isApproved
  } catch (err) {
    if (err?.status === 403 || err?.status === 404) {
      setCachedResellerStatus('none')
      return false
    }
    // Network error or 5xx — don't cache, let the caller handle it
    throw err
  }
}
