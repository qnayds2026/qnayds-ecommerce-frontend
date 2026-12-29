import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Package } from 'lucide-react'
import { apiRequest } from '../../services/api'
import ResellingBadge from '../../components/reseller/ResellingBadge'
import { InlineRowsSkeleton } from '../../components/Skeleton'
import {
  EARNING_STATUS,
  formatDateTime,
  formatPrice,
  formatStatusText,
} from '../../services/reseller/resellingStatus'
import {
  checkResellerStatus,
  setCachedResellerStatus,
} from '../../services/reseller/resellerProfileService'

/**
 * Reseller-specific order list.
 * Source: GET /reseller/orders   (src/modules/reseller/reseller.orders.service.js)
 * This page lives at /reseller/orders within the customer-protected routes.
 */

const STATUS_DOT = {
  PENDING_PAYMENT: 'bg-yellow-500',
  CONFIRMED: 'bg-[#2864F0]',
  PROCESSING: 'bg-[#2864F0]',
  SHIPPED: 'bg-[#2864F0]',
  DELIVERED: 'bg-green-500',
  CANCELLED: 'bg-red-500',
  REFUNDED: 'bg-gray-500',
}

function EarningStatusPill({ status }) {
  const meta = EARNING_STATUS[status] || {
    label: formatStatusText(status),
    chip: 'bg-gray-100 text-gray-600 border-gray-200',
  }
  return (
    <span
      className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${meta.chip}`}
    >
      {meta.label}
    </span>
  )
}

export default function ResellerOrders() {
  const navigate = useNavigate()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})
  // null = not checked yet | false = no reseller profile | true = approved
  const [isReseller, setIsReseller] = useState(null)

  const load = async (p = 1) => {
    setLoading(true)
    setError('')
    try {
      const isApproved = await checkResellerStatus()
      if (!isApproved) {
        setIsReseller(false)
        return
      }
      setIsReseller(true)
      const res = await apiRequest(`/reseller/orders?page=${p}&limit=20`)
      const data = res?.data || res
      setOrders(data?.items || [])
      setPagination({
        total: data?.total || 0,
        limit: data?.limit || 20,
        page: data?.page || 1,
      })
    } catch (err) {
      if (err?.status === 403 || err?.status === 404) {
        setCachedResellerStatus('none')
        setIsReseller(false)
      } else {
        setIsReseller(true)
        setError(err?.message || 'Could not load reselling orders')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!sessionStorage.getItem('accessToken')) {
      navigate('/login')
      return
    }
    load(page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  const totalPages = pagination.total
    ? Math.ceil(pagination.total / (pagination.limit || 20))
    : 1

  return (
    <div className="bg-[#F0F0F8] min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Breadcrumb */}
        <p className="text-xs text-[#52647D] mb-4">
          <Link to="/" className="hover:text-[#2864F0]">Home</Link>
          {' > '}
          <Link to="/customer" className="hover:text-[#2864F0]">My Account</Link>
          {' > '}
          <span>Reselling Orders</span>
        </p>

        <div className="flex items-center justify-between gap-3 mb-5">
          <h1 className="text-xl font-bold text-[#101A30]">Reselling Orders</h1>
          <ResellingBadge />
        </div>

        {loading && (
          <div className="bg-white rounded-xl p-6">
            <InlineRowsSkeleton count={3} />
          </div>
        )}

        {/* Not an approved reseller — friendly prompt, not an error */}
        {!loading && isReseller === false && (
          <div className="bg-white rounded-xl p-10 text-center">
            <div className="text-5xl mb-3">🏪</div>
            <h2 className="text-xl font-semibold text-[#101A30]">
              You don't have an approved reseller profile yet
            </h2>
            <p className="text-sm text-[#52647D] mt-2 max-w-sm mx-auto">
              Apply to become a reseller from the Reseller Hub. Once your
              profile is approved by QNAYDS, you can start placing reselling
              orders and tracking your earnings here.
            </p>
            <Link
              to="/reseller"
              className="inline-block mt-5 bg-purple-600 text-white px-6 py-3 rounded-lg text-sm font-semibold hover:bg-purple-700"
            >
              Go to Reseller Hub
            </Link>
          </div>
        )}

        {!loading && isReseller === true && error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-4">
            <p className="font-medium mb-1">Could not load reselling orders</p>
            <p className="text-sm">{error}</p>
            <button
              onClick={() => load(1)}
              className="mt-3 text-sm text-red-700 font-medium underline underline-offset-2"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && isReseller === true && !error && orders.length === 0 && (
          <div className="bg-white rounded-xl p-10 text-center">
            <div className="text-5xl mb-3">📦</div>
            <h2 className="text-xl font-semibold text-[#101A30]">No reselling orders yet</h2>
            <p className="text-sm text-[#52647D] mt-2">
              Orders you place as a reseller will appear here.
            </p>
            <Link
              to="/orders"
              className="inline-block mt-4 text-sm text-[#2864F0] font-medium hover:underline"
            >
              View all orders
            </Link>
          </div>
        )}

        {!loading && isReseller === true && !error && orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((order) => {
              const items = order.orderItems || []
              const marginTotal = Number(order.resellerMarginTotal || 0)

              return (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className="block bg-white rounded-lg border border-gray-200 p-4 md:p-5 hover:shadow-md transition"
                >
                  {/* Header row */}
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                    <div>
                      <p className="font-semibold text-[#101A30]">
                        {order.orderNumber}
                      </p>
                      <p className="text-xs text-[#52647D] mt-0.5">
                        {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          STATUS_DOT[order.status] || 'bg-[#2864F0]'
                        }`}
                      />
                      <span className="text-sm font-medium text-[#101A30]">
                        {formatStatusText(order.status).toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="space-y-1 mb-3">
                    {items.map((item, idx) => (
                      <div key={item.id || `${item.productName}-${item.variantName || 'default'}-${idx}`} className="flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <span className="text-[#101A30] font-medium truncate block">
                            {item.productName}
                          </span>
                          {item.variantName && (
                            <span className="text-xs text-[#52647D]">
                              {item.variantName}
                            </span>
                          )}
                        </div>
                        <span className="text-[#52647D] shrink-0">
                          Qty {item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Recipient */}
                  {order.deliveryName && (
                    <p className="text-xs text-purple-700 mb-3">
                      Ship to: {order.deliveryName},{' '}
                      {order.deliveryCity}
                      {order.deliveryState ? `, ${order.deliveryState}` : ''}
                    </p>
                  )}

                  {/* Financials */}
                  <div className="border-t border-gray-100 pt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <div>
                      <span className="text-[#52647D]">Customer price </span>
                      <span className="font-semibold text-[#101A30]">
                        {formatPrice(order.totalAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#52647D]">Your margin </span>
                      <span className="font-semibold text-purple-700">
                        + {formatPrice(marginTotal)}
                      </span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-6">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-[#52647D] disabled:opacity-40 hover:bg-[#F0F0F8]"
            >
              Previous
            </button>
            <span className="text-sm text-[#52647D]">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-[#52647D] disabled:opacity-40 hover:bg-[#F0F0F8]"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
