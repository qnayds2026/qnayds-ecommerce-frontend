import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  findEarningsForOrder,
  getSettlement,
  notResellerError,
} from '../../services/reseller/resellerEarningsService'
import {
  EARNING_STATUS,
  formatDateTime,
  formatPrice,
  formatStatusText,
} from '../../services/reseller/resellingStatus'

/**
 * Reseller profit & settlement card for ONE reselling order.
 *
 * - Profit amounts and statuses come from GET /reseller/earnings.
 * - Settlement details come from GET /reseller/settlements/:id.
 * - Nothing is inferred: while the backend says PENDING, the UI
 *   shows "pending", even when the order is already DELIVERED.
 */

function SettlementDetails({ settlementId }) {
  const [settlement, setSettlement] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    getSettlement(settlementId)
      .then((data) => setSettlement(data))
      .catch((err) => setError(err?.message || 'Could not load settlement details'))
      .finally(() => setLoading(false))
  }, [settlementId])

  useEffect(() => {
    load()
  }, [load])

  if (loading) {
    return <p className="text-sm text-[#52647D] mt-2">Loading settlement details...</p>
  }

  if (error) {
    return (
      <div className="mt-2">
        <p className="text-sm text-red-600">{error}</p>
        <button
          onClick={load}
          className="mt-1 text-sm text-[#2864F0] font-medium hover:underline"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!settlement) return null

  const field = (label, value) =>
    value ? (
      <p className="text-sm text-[#52647D]">
        <span className="text-[#101A30] font-medium">{label}:</span> {value}
      </p>
    ) : null

  return (
    <div className="mt-2 border border-gray-100 rounded-lg bg-[#F0F0F8]/60 p-4 space-y-1">
      {field('Settlement amount', formatPrice(settlement.totalAmount))}
      {field('Settlement date', formatDateTime(settlement.processedAt || settlement.approvedAt || settlement.requestedAt))}
      {field('Method', formatStatusText(settlement.method))}
      {field('Transaction reference', settlement.paymentReference)}
      {settlement.bankAccount && (
        <p className="text-sm text-[#52647D]">
          <span className="text-[#101A30] font-medium">Paid to:</span>{' '}
          {settlement.bankAccount.bankName
            ? `${settlement.bankAccount.bankName} `
            : ''}
          account ****{settlement.bankAccount.accountLast4}
        </p>
      )}
      {settlement.failureReason && (
        <p className="text-sm text-red-600">Failure: {settlement.failureReason}</p>
      )}
      {settlement.rejectionReason && (
        <p className="text-sm text-red-600">Rejected: {settlement.rejectionReason}</p>
      )}
    </div>
  )
}

function EarningRow({ earning }) {
  const meta = EARNING_STATUS[earning.status] || {
    label: formatStatusText(earning.status),
    help: '',
    chip: 'bg-gray-100 text-gray-600 border-gray-200',
  }

  return (
    <div className="border border-gray-100 rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-[#101A30] text-sm truncate">
            {earning.orderItem?.productName || 'Item'}
            {earning.orderItem?.variantName ? ` - ${earning.orderItem.variantName}` : ''}
          </p>
          <p className="text-xs text-[#52647D] mt-0.5">
            Qty {earning.quantity} · Margin{' '}
            {formatPrice(earning.orderItem?.resellerMargin)} / unit
          </p>
        </div>
        <div className="text-right">
          <p className="font-semibold text-[#101A30]">
            {formatPrice(earning.amount)}
          </p>
          <span
            className={`inline-block mt-1 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${
              meta.chip
            }`}
          >
            {meta.label}
          </span>
        </div>
      </div>

      {meta.help && (
        <p className="text-xs text-[#52647D] mt-2">{meta.help}</p>
      )}

      {/* Settlement reference only when the backend attached one */}
      {earning.settlementId && earning.status !== 'SETTLED' && (
        <p className="text-xs text-[#52647D] mt-2">
          Linked to settlement {earning.settlementId}
        </p>
      )}
      {earning.settlementId && earning.status === 'SETTLED' && (
        <SettlementDetails settlementId={earning.settlementId} />
      )}
    </div>
  )
}

export default function ResellerProfitSection({ order }) {
  const [earnings, setEarnings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [unavailable, setUnavailable] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError('')
    setUnavailable(false)
    findEarningsForOrder(order.id)
      .then((rows) => setEarnings(rows))
      .catch((err) => {
        if (notResellerError(err)) {
          setUnavailable(true)
        } else {
          setError(err?.message || 'Could not load reseller profit')
        }
      })
      .finally(() => setLoading(false))
  }, [order.id])

  useEffect(() => {
    load()
  }, [load])

  const totalProfit = useMemo(
    () => earnings.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [earnings]
  )

  const hasSettled = earnings.some((e) => e.status === 'SETTLED')
  const hasCancelled = earnings.some((e) => e.status === 'CANCELLED')
  const hasAvailable = earnings.some((e) =>
    ['ELIGIBLE', 'IN_SETTLEMENT', 'SETTLED'].includes(e.status)
  )

  const summary = hasSettled
    ? 'Settled - confirmed by the backend'
    : hasCancelled && !hasAvailable && earnings.every((e) => e.status === 'CANCELLED')
    ? 'Cancelled - no profit is payable for this order'
    : hasAvailable
    ? 'Profit is available for settlement'
    : 'Pending - profit is confirmed only after successful delivery and settlement'

  return (
    <section className="bg-white rounded-lg shadow-sm p-5 md:p-6 mt-5">
      <h2 className="text-lg font-semibold text-[#101A30] mb-1">
        Reseller Profit
      </h2>
      <p className="text-xs text-[#52647D] mb-4">
        Status and amounts are provided by QNAYDS. Delivery alone does not
        mark a profit as settled.
      </p>

      {loading && (
        <p className="text-sm text-[#52647D]">Loading profit information...</p>
      )}

      {!loading && error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2">
          <span>{error}</span>
          <button
            onClick={load}
            className="text-sm font-medium underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && unavailable && (
        <p className="text-sm text-[#52647D]">
          Reseller profit information is not available for your account.
        </p>
      )}

      {!loading && !error && !unavailable && earnings.length === 0 && (
        <p className="text-sm text-[#52647D]">
          No profit records were returned for this order.
        </p>
      )}

      {!loading && !error && !unavailable && earnings.length > 0 && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3 border border-gray-100 rounded-lg px-4 py-3 mb-4">
            <div>
              <p className="text-xs text-[#52647D]">Your profit for this order</p>
              <p className="text-2xl font-bold text-[#101A30]">
                {formatPrice(totalProfit)}
              </p>
            </div>
            <p
              className={`text-sm font-medium ${
                hasSettled
                  ? 'text-green-700'
                  : earnings.every((e) => e.status === 'CANCELLED')
                  ? 'text-gray-600'
                  : hasAvailable
                  ? 'text-blue-700'
                  : 'text-yellow-700'
              }`}
            >
              {summary}
            </p>
          </div>

          <div className="space-y-3">
            {earnings.map((e) => (
              <EarningRow key={e.id} earning={e} />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
