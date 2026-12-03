/**
 * Pure display helpers for the reselling workflow.
 * Statuses come straight from the backend; nothing is inferred in the browser.
 */

// An order is a reselling order when the backend set resellerId on it.
export function isResellingOrder(order) {
  return Boolean(order && order.resellerId)
}

// Earning / profit lifecycle, exactly as the backend returns it.
export const EARNING_STATUS = {
  PENDING: {
    label: 'Pending',
    help: 'Profit is pending until the backend confirms delivery and settlement.',
    chip: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    dot: 'bg-yellow-500',
  },
  ELIGIBLE: {
    label: 'Available for settlement',
    help: 'Delivery confirmed by the backend. Not yet paid out.',
    chip: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
  },
  IN_SETTLEMENT: {
    label: 'Settlement in progress',
    help: 'A payout has been requested and is being processed.',
    chip: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-500',
  },
  SETTLED: {
    label: 'Settled',
    help: 'The backend confirmed this payout as paid.',
    chip: 'bg-green-50 text-green-700 border-green-200',
    dot: 'bg-green-500',
  },
  CANCELLED: {
    label: 'Cancelled',
    help: 'Removed after a cancellation or return, as decided by the backend.',
    chip: 'bg-gray-100 text-gray-600 border-gray-200',
    dot: 'bg-gray-500',
  },
}

// Settlement payout lifecycle, exactly as the backend returns it.
export const SETTLEMENT_STATUS = {
  REQUESTED: { label: 'Requested', chip: 'bg-yellow-50 text-yellow-800 border-yellow-200' },
  APPROVED: { label: 'Approved', chip: 'bg-blue-50 text-blue-700 border-blue-200' },
  PROCESSING: { label: 'Processing', chip: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  PAID: { label: 'Paid', chip: 'bg-green-50 text-green-700 border-green-200' },
  REJECTED: { label: 'Rejected', chip: 'bg-red-50 text-red-700 border-red-200' },
  FAILED: { label: 'Failed', chip: 'bg-red-50 text-red-700 border-red-200' },
}

// Order lifecycle steps for the tracking timeline (backend OrderStatus values).
export const ORDER_LIFECYCLE = [
  { key: 'PENDING_PAYMENT', label: 'Placed' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'PROCESSING', label: 'Processing' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'DELIVERED', label: 'Delivered' },
]

// Terminal order states that end the timeline instead of continuing it.
export const ORDER_TERMINAL = {
  CANCELLED: { label: 'Cancelled', color: 'text-red-600', dot: 'bg-red-500' },
  REFUNDED: { label: 'Returned / Refunded', color: 'text-gray-600', dot: 'bg-gray-500' },
}

export function formatPrice(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: Number(value || 0) % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`
}

export function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(value) {
  if (!value) return '-'
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatStatusText(status) {
  return (status || '').replaceAll('_', ' ').toLowerCase()
}
