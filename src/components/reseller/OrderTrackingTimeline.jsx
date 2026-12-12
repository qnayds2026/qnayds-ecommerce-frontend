import { useEffect, useState } from 'react'
import { apiRequest } from '../../services/api'
import { InlineRowsSkeleton } from '../Skeleton'
import {
  formatDateTime,
  ORDER_LIFECYCLE,
  ORDER_TERMINAL,
} from '../../services/reseller/resellingStatus'

/**
 * Order tracking timeline.
 *
 * Data source: GET /orders/:orderId/tracking (falls back to the fields
 * already embedded in the order details response on API failure).
 * All statuses (placed / confirmed / processing / shipped /
 * out for delivery / delivered / cancelled / returned) come from the
 * backend - nothing is guessed in the browser.
 */

function historyDate(tracking, status) {
  const entries = (tracking.orderStatusHistories || []).filter(
    (h) => !h.sellerOrderId && h.newStatus === status
  )
  if (entries.length > 0) return entries[0].createdAt
  return null
}

// Latest shipment of the order (an order can have several sellers).
function latestShipment(tracking) {
  const shipments = (tracking.sellerOrders || [])
    .map((so) => so.shipment)
    .filter(Boolean)
  return shipments.length > 0 ? shipments[shipments.length - 1] : null
}

export default function OrderTrackingTimeline({ order }) {
  const [tracking, setTracking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    apiRequest(`/orders/${order.id}/tracking`)
      .then((res) => {
        if (!cancelled) setTracking(res?.data ?? null)
      })
      .catch(() => {
        // The order details payload carries the same shipment data,
        // so the timeline can still render from it.
        if (!cancelled) setTracking(order)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id])

  const retry = () => {
    setLoading(true)
    apiRequest(`/orders/${order.id}/tracking`)
      .then((res) => {
        setTracking(res?.data ?? null)
        setError('')
      })
      .catch((err) => {
        setTracking(order)
        setError(err?.message || 'Could not refresh tracking')
      })
      .finally(() => setLoading(false))
  }

  if (loading) {
    return <InlineRowsSkeleton count={2} />
  }

  const data = tracking || order
  const shipment = latestShipment(data)
  const orderStatus = data.status

  // Reached steps, based on backend statuses only.
  const orderIndex = ORDER_LIFECYCLE.findIndex((s) => s.key === orderStatus)
  const delivered = orderStatus === 'DELIVERED'
  const outForDelivery =
    shipment?.status === 'OUT_FOR_DELIVERY' ||
    (shipment?.events || []).some((e) => e.status === 'OUT_FOR_DELIVERY')
  const shipped =
    orderIndex >= ORDER_LIFECYCLE.findIndex((s) => s.key === 'SHIPPED') &&
    orderIndex !== -1
  const terminal = ORDER_TERMINAL[orderStatus]

  const stepDone = (key) => {
    switch (key) {
      case 'PENDING_PAYMENT':
        return true
      case 'CONFIRMED':
      case 'PROCESSING':
        return orderIndex >= ORDER_LIFECYCLE.findIndex((s) => s.key === key)
      case 'SHIPPED':
        return shipped || delivered
      case 'DELIVERED':
        return delivered
      default:
        return false
    }
  }

  const stepDate = (key) => {
    switch (key) {
      case 'PENDING_PAYMENT':
        return data.createdAt
      case 'SHIPPED':
        return shipment?.shippedAt || historyDate(data, 'SHIPPED')
      case 'DELIVERED':
        return historyDate(data, 'DELIVERED')
      default:
        return historyDate(data, key)
    }
  }

  const dot = (done, activeColor = 'bg-[#2864F0]') =>
    `absolute -left-[7px] top-1 w-3.5 h-3.5 rounded-full border-2 ${
      done ? `${activeColor} border-current` : 'bg-white border-gray-300'
    }`

  return (
    <div>
      {error && (
        <div className="mb-3 rounded-lg bg-yellow-50 border border-yellow-200 text-yellow-800 px-4 py-2.5 text-sm flex flex-wrap items-center justify-between gap-2">
          <span>Live tracking refresh failed. Showing the latest saved status.</span>
          <button onClick={retry} className="font-medium underline underline-offset-2">
            Retry
          </button>
        </div>
      )}

      {shipment && (
        <div className="mb-4 text-sm">
          <p className="text-[#101A30] font-medium">
            {shipment.carrierName} - {shipment.trackingNumber}
          </p>
          {shipment.estimatedDeliveryAt && !delivered && (
            <p className="text-[#52647D]">
              Expected delivery:{' '}
              {new Date(shipment.estimatedDeliveryAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          )}
          {shipment.trackingUrl && (
            <a
              href={shipment.trackingUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[#2864F0] text-sm hover:underline"
            >
              Track with carrier
            </a>
          )}
        </div>
      )}

      <ol className="border-l-2 border-gray-200 ml-2 space-y-6">
        {ORDER_LIFECYCLE.map((step) => {
          const done = stepDone(step.key)
          const date = stepDate(step.key)
          const isOutForDelivery = step.key === 'SHIPPED' && outForDelivery
          return (
            <li key={step.key} className="pl-6 relative">
              <span className={dot(done)} />
              <p
                className={`font-medium ${
                  done ? 'text-[#101A30]' : 'text-gray-400'
                }`}
              >
                {step.label}
                {isOutForDelivery && (
                  <span className="ml-2 text-xs text-[#2864F0]">
                    Out for delivery
                  </span>
                )}
              </p>
              {done && date && (
                <p className="text-xs text-[#52647D] mt-0.5">
                  {formatDateTime(date)}
                </p>
              )}
            </li>
          )
        })}

        {outForDelivery && !delivered && (
          <li className="pl-6 relative">
            <span className={dot(true, 'bg-[#2864F0]')} />
            <p className="font-medium text-[#101A30]">Out for delivery</p>
            <p className="text-xs text-[#52647D] mt-0.5">
              Your item is out for delivery
            </p>
          </li>
        )}

        {terminal && (
          <li className="pl-6 relative">
            <span className={dot(true, terminal.dot)} />
            <p className={`font-medium ${terminal.color}`}>{terminal.label}</p>
            <p className="text-xs text-[#52647D] mt-0.5">
              {formatDateTime(
                historyDate(data, orderStatus) || data.updatedAt
              )}
            </p>
          </li>
        )}
      </ol>

      {/* Raw carrier events when the backend provided them */}
      {shipment?.events?.length > 0 && (
        <details className="mt-5">
          <summary className="text-sm text-[#2864F0] cursor-pointer font-medium">
            Carrier events
          </summary>
          <ol className="mt-3 space-y-2 border-l-2 border-gray-100 ml-2">
            {shipment.events.map((e) => (
              <li key={e.id} className="pl-4 relative">
                <span className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-gray-300" />
                <p className="text-sm text-[#101A30]">
                  {(e.status || '').replaceAll('_', ' ')}
                  {e.description ? ` - ${e.description}` : ''}
                </p>
                <p className="text-xs text-[#52647D]">{formatDateTime(e.createdAt)}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )
}
