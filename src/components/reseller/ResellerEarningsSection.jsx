import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  getEarningsSummary,
  listSettlements,
  notResellerError,
} from '../../services/reseller/resellerEarningsService'
import {
  formatDateTime,
  formatPrice,
  formatStatusText,
  SETTLEMENT_STATUS,
} from '../../services/reseller/resellingStatus'
import {
  checkResellerStatus,
  setCachedResellerStatus,
} from '../../services/reseller/resellerProfileService'

/**
 * Reseller earnings & settlement history.
 *
 * Rendered inside the existing customer account page - not a separate
 * reseller dashboard. Hidden entirely when the backend says the account
 * has no approved reseller profile (403/404).
 */

const STATUS_FILTERS = [
  { key: '', label: 'All' },
  { key: 'REQUESTED', label: 'Requested' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'PROCESSING', label: 'Processing' },
  { key: 'PAID', label: 'Paid' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'FAILED', label: 'Failed' },
]

export default function ResellerEarningsSection() {
  const [summary, setSummary] = useState(null)
  const [settlements, setSettlements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isReseller, setIsReseller] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const isApproved = await checkResellerStatus()
      if (!isApproved) {
        setIsReseller(false)
        return
      }
      const [sum, list] = await Promise.all([
        getEarningsSummary(),
        listSettlements({ page: 1, limit: 20 }),
      ])
      setSummary(sum)
      setSettlements(list?.items || [])
    } catch (err) {
      if (notResellerError(err)) {
        setCachedResellerStatus('none')
        setIsReseller(false)
      } else {
        setError(err?.message || 'Could not load your reseller earnings')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const applyFilter = (status) => {
    setStatusFilter(status)
    setError('')
    setLoading(true)
    listSettlements({ page: 1, limit: 20, status: status || undefined })
      .then((list) => setSettlements(list?.items || []))
      .catch((err) => setError(err?.message || 'Could not load settlements'))
      .finally(() => setLoading(false))
  }

  // Not an approved reseller -> do not show the section at all.
  if (!isReseller) return null

  const cards = summary
    ? [
        { label: 'Pending', value: summary.pending, hint: 'until delivery is confirmed' },
        { label: 'Available', value: summary.available, hint: 'ready for settlement' },
        { label: 'In settlement', value: summary.inSettlement, hint: 'payout in progress' },
        { label: 'Paid', value: summary.paid, hint: 'settled by QNAYDS' },
      ]
    : []

  return (
    <section className="bg-white rounded-lg shadow-sm p-5 md:p-6 mt-5">
      <h2 className="text-lg font-semibold text-[#101A30] mb-1">
        Reseller Earnings & Settlements
      </h2>
      <p className="text-xs text-[#52647D] mb-4">
        Amounts and statuses are maintained by QNAYDS. Delivery alone never
        marks a profit as settled.
      </p>

      {loading && (
        <p className="text-sm text-[#52647D]">Loading earnings...</p>
      )}

      {!loading && error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2">
          <span>{error}</span>
          <button
            onClick={() => {
              setStatusFilter('')
              load()
            }}
            className="font-medium underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && summary && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {cards.map((c) => (
              <div key={c.label} className="border border-gray-100 rounded-lg p-4">
                <p className="text-xs text-[#52647D]">{c.label}</p>
                <p className="text-xl font-bold text-[#101A30] mt-1">
                  {formatPrice(c.value)}
                </p>
                <p className="text-[11px] text-[#52647D] mt-1">{c.hint}</p>
              </div>
            ))}
          </div>

          {Number(summary.adjusted) !== 0 && (
            <p className="text-sm text-[#52647D] mb-4">
              Adjustments (returns / reversals):{' '}
              <span className="font-medium text-[#101A30]">
                {formatPrice(summary.adjusted)}
              </span>
            </p>
          )}

          {/* Settlement history */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="font-semibold text-[#101A30]">Settlement history</h3>
            <div className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.key || 'all'}
                  onClick={() => applyFilter(f.key)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border ${
                    statusFilter === f.key
                      ? 'bg-[#2864F0] text-white border-[#2864F0]'
                      : 'bg-white text-[#52647D] border-gray-200 hover:bg-[#F0F0F8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {settlements.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-gray-200 rounded-lg">
              <p className="text-sm text-[#52647D]">
                No settlements yet. Profits appear here once QNAYDS pays them out.
              </p>
              <Link
                to="/orders"
                className="inline-block mt-3 text-sm text-[#2864F0] font-medium hover:underline"
              >
                View your orders
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {settlements.map((s) => {
                const meta = SETTLEMENT_STATUS[s.status] || {
                  label: formatStatusText(s.status),
                  chip: 'bg-gray-100 text-gray-600 border-gray-200',
                }
                return (
                  <div key={s.id} className="border border-gray-100 rounded-lg p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#101A30]">
                          {formatPrice(s.totalAmount)}
                        </p>
                        <p className="text-xs text-[#52647D] mt-0.5">
                          Requested {formatDateTime(s.requestedAt)}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${
                          meta.chip
                        }`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="text-sm text-[#52647D] mt-2 space-y-0.5">
                      {s.processedAt && (
                        <p>Processed on {formatDateTime(s.processedAt)}</p>
                      )}
                      {s.paymentReference && (
                        <p>
                          <span className="text-[#101A30] font-medium">
                            Reference:
                          </span>{' '}
                          {s.paymentReference}
                        </p>
                      )}
                      {s.method && <p>Method: {formatStatusText(s.method)}</p>}
                      {s.bankAccount && (
                        <p>
                          {s.bankAccount.bankName
                            ? `${s.bankAccount.bankName}, `
                            : ''}
                          account ****{s.bankAccount.accountLast4}
                        </p>
                      )}
                      {s.rejectionReason && (
                        <p className="text-red-600">Rejected: {s.rejectionReason}</p>
                      )}
                      {s.failureReason && (
                        <p className="text-red-600">Failed: {s.failureReason}</p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </section>
  )
}
