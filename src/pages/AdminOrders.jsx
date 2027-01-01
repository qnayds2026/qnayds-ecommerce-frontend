// File: src/pages/AdminOrders.jsx
import { useEffect, useRef, useState } from 'react'
import { apiRequest } from '../services/api'
import { Download, Printer, Trash2 } from 'lucide-react'
import DateFilter from '../components/seller/DateFilter'
import { Link } from 'react-router-dom'
import OrderActions from '../components/OrderActions'
import BulkDeleteOrdersModal from '../components/BulkDeleteOrdersModal'
import PrintLabelsModal from '../components/PrintLabelsModal'
import { buildSlipHtml, isPrintable, printRawHtml } from '../components/PrintSlip'

// Status filter tabs (value '' means all orders)
const tabs = [
  { value: '', label: 'All' },
  { value: 'PENDING_PAYMENT', label: 'Pending Payment' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REFUNDED', label: 'Refunded' },
]

const badgeColors = {
  PENDING_PAYMENT: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  CONFIRMED: 'bg-blue-50 text-blue-700 border-blue-200',
  PROCESSING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  SHIPPED: 'bg-purple-50 text-purple-700 border-purple-200',
  DELIVERED: 'bg-green-50 text-green-700 border-green-200',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
  REFUNDED: 'bg-gray-100 text-gray-700 border-gray-200',
}

// Payment status badge colors
const paymentBadgeColors = {
  PENDING: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  CAPTURED: 'bg-green-50 text-green-700 border-green-200',
}

const PAGE_SIZE = 10

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

// totalAmount comes as a string from the API
function formatAmount(value) {
  const n = Number(value)
  if (Number.isNaN(n)) return '-'
  return `₹${n.toLocaleString('en-IN')}`
}

function formatStatus(status) {
  return (status || '').replace(/_/g, ' ')
}

// Unique shop names from sellerOrders (one order can have many sellers)
function getSellerNames(order) {
  const names = (order.sellerOrders || [])
    .map((so) => so.seller?.shopName)
    .filter(Boolean)
  return [...new Set(names)].join(', ') || '-'
}

// Pending COD payment of an order (null if there is none)
function getPendingCodPayment(order) {
  return (
    (order.payments || []).find(
      (p) => p.method === 'COD' && p.status === 'PENDING'
    ) || null
  )
}

// Prefer captured payment; otherwise show the latest attempt
function getPrimaryPayment(order) {
  const list = order.payments || []
  if (!list.length) return null
  return list.find((p) => p.status === 'CAPTURED') || list[list.length - 1]
}

function exportOrdersToExcel(orders, filters) {
  const headers = [
    'Order #', 'Date', 'Customer Name', 'Customer Email',
    'Seller(s)', 'Items', 'Amount (₹)', 'Payment Method',
    'Payment Status', 'Order Status', 'Type'
  ]

  const rows = orders.map(order => {
    const payment = getPrimaryPayment(order)
    const itemCount = (order.orderItems || []).reduce((sum, i) => sum + (i.quantity || 0), 0)
    const sellers = (order.sellerOrders || [])
      .map(so => so.seller?.shopName).filter(Boolean)
    return [
      order.orderNumber || '',
      order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—',
      order.user?.name || '',
      order.user?.email || '',
      [...new Set(sellers)].join(' | ') || '—',
      itemCount,
      Number(order.totalAmount || 0).toFixed(2),
      payment?.method || '—',
      payment?.status || '—',
      order.status || '',
      order.resellerId ? 'Reseller' : 'Direct',
    ]
  })

  const escape = val => {
    const str = String(val)
    if (str.includes(',') || str.includes('"') || str.includes('\n')) return `"${str.replace(/"/g, '""')}"`
    return str
  }

  const csvLines = [headers, ...rows].map(row => row.map(escape).join(','))
  const csvContent = '\uFEFF' + csvLines.join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const statusPart = filters.status || 'all'
  const searchPart = filters.search ? `_${filters.search.replace(/\s+/g, '-')}` : ''
  link.href = url
  link.download = `admin_orders_${statusPart}${searchPart}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function AdminOrders() {
  const [activeTab, setActiveTab] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [orders, setOrders] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  // Payment id that is currently being marked as collected
  const [collectingId, setCollectingId] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [dateFilter, setDateFilter] = useState({ datePreset: 'all', fromDate: '', toDate: '' })
  const { fromDate, toDate } = dateFilter
  // Selected orders (order id -> order). Kept across pages, cleared when a filter changes.
  const [selected, setSelected] = useState(() => new Map())
  const [showBulkDelete, setShowBulkDelete] = useState(false)

  const [confirmingPrint, setConfirmingPrint] = useState(false)
  const [printing, setPrinting] = useState(false)
  const printableSelected = [...selected.values()].filter(isPrintable)

  const clearSelection = () => setSelected(new Map())
  const allOnPageSelected = orders.length > 0 && orders.every((o) => selected.has(o.id))
  const someOnPageSelected = orders.some((o) => selected.has(o.id))

  const toggleOrders = (list, checked) => {
    setSelected((prev) => {
      const next = new Map(prev)
      list.forEach((o) => (checked ? next.set(o.id, o) : next.delete(o.id)))
      return next
    })
  }

  const handleBulkDeleted = (deletedIds) => {
    setSelected((prev) => {
      const next = new Map(prev)
      deletedIds.forEach((id) => next.delete(id))
      return next
    })
    setReloadKey((k) => k + 1)
  }

  // Print slip: fetch order detail + seller profile on demand
  const sellerProfileCache = useRef({}) // keyed by sellerId

  const getSellerProfile = async (sellerId) => {
    if (sellerProfileCache.current[sellerId]) return sellerProfileCache.current[sellerId]
    const res = await apiRequest(`/admin/sellers/${sellerId}`)
    const profile = res?.data || {}
    sellerProfileCache.current[sellerId] = profile
    return profile
  }

  const handlePrintOne = async (order) => {
    try {
      const detailRes = await apiRequest(`/admin/orders/${order.id}`)
      const fullOrder = detailRes?.data || order
      const sellerId = fullOrder.sellerOrders?.[0]?.sellerId || order.sellerOrders?.[0]?.sellerId
      const sellerProfile = sellerId ? await getSellerProfile(sellerId) : {}
      printRawHtml(buildSlipHtml(fullOrder, sellerProfile))
    } catch (e) {
      alert('Could not load order details for printing.')
      console.error(e)
    }
  }

  // Returns true when the labels were sent to the printer
  const printOrders = async (list) => {
    try {
      const fullOrders = await Promise.all(
        list.map(o => apiRequest(`/admin/orders/${o.id}`).then(r => r?.data || o))
      )
      const slipsHtml = (await Promise.all(
        fullOrders.map(async (fo) => {
          const sellerId = fo.sellerOrders?.[0]?.sellerId
          const profile  = sellerId ? await getSellerProfile(sellerId) : {}
          return buildSlipHtml(fo, profile)
        })
      )).join('')
      printRawHtml(slipsHtml)
      return true
    } catch (e) {
      alert('Could not load order details for printing.')
      console.error(e)
      return false
    }
  }

  const handlePrintAll = async () => {
    const confirmed = orders.filter(isPrintable)
    if (confirmed.length === 0) {
      alert('No confirmed/processing/shipped orders on this page to print.')
      return
    }
    await printOrders(confirmed)
  }

  const handlePrintSelected = async () => {
    setPrinting(true)
    const printed = await printOrders(printableSelected)
    setPrinting(false)
    setConfirmingPrint(false)
    if (printed) clearSelection()
  }

  useEffect(() => {
    let cancelled = false

    async function loadOrders() {
      try {
        setLoading(true)
        setError('')

        const params = new URLSearchParams()
        params.set('page', String(page))
        params.set('limit', String(PAGE_SIZE))
        if (activeTab) params.set('status', activeTab)
        if (search) params.set('search', search)
        if (fromDate) params.set('startDate', fromDate)
        if (toDate) params.set('endDate', toDate)

        const res = await apiRequest(`/admin/orders?${params.toString()}`)
        if (!cancelled) {
          const loaded = res.data?.orders || []
          setOrders(loaded)
          // Keep the statuses of selected orders current (e.g. after confirming one)
          setSelected((prev) => {
            const next = new Map(prev)
            loaded.forEach((o) => next.has(o.id) && next.set(o.id, o))
            return next
          })
          const nextPagination = res.data?.pagination || { page: 1, totalPages: 1, total: 0 }
          setPagination(nextPagination)
          // Deleting can empty the last page, so step back to one that exists
          if (page > 1 && page > nextPagination.totalPages) {
            setPage(Math.max(1, nextPagination.totalPages))
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Something went wrong')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadOrders()
    return () => { cancelled = true }
  }, [activeTab, search, page, reloadKey, fromDate, toDate])

  const handleTabChange = (value) => {
    setActiveTab(value)
    setPage(1)
    clearSelection()
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
    clearSelection()
  }

  const handleClearSearch = () => {
    setSearchInput('')
    setSearch('')
    setPage(1)
    clearSelection()
  }

  // Mark a COD payment as collected (only for DELIVERED orders)
  const handleCollectCash = async (order, payment) => {
    const ok = window.confirm(
      `Mark cash collected for order ${order.orderNumber} (${formatAmount(
        payment.amount
      )})?`
    )
    if (!ok) return

    try {
      setCollectingId(payment.id)
      setError('')
      setSuccessMessage('')

      await apiRequest(`/payments/${payment.id}/cod/collect`, { method: 'POST' })

      setSuccessMessage(`Cash collected for order ${order.orderNumber}.`)
      // Reload the list to show the updated payment status
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(err.message || 'Could not mark cash as collected')
    } finally {
      setCollectingId('')
    }
  }

  const handleExport = async () => {
    setExporting(true)
    setError('')
    try {
      let allOrders = []
      let pg = 1
      while (true) {
        const params = new URLSearchParams()
        params.set('page', String(pg))
        params.set('limit', '50')
        if (activeTab) params.set('status', activeTab)
        if (search) params.set('search', search)
        if (fromDate) params.set('startDate', fromDate)
        if (toDate) params.set('endDate', toDate)
        const res = await apiRequest(`/admin/orders?${params.toString()}`)
        const batch = res.data?.orders || []
        allOrders = [...allOrders, ...batch]
        const totalPages = res.data?.pagination?.totalPages || 1
        if (pg >= totalPages) break
        pg++
      }
      exportOrdersToExcel(allOrders, { status: activeTab, search })
    } catch (err) {
      setError(err.message || 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#101A30]">Orders</h2>
          <p className="text-sm text-[#52647D] mt-1">
            View all customer orders. ({pagination.total} total)
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handlePrintAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50 transition"
          >
            <Printer size={15} />
            Print Slips
          </button>
          <button
            onClick={handleExport}
            disabled={exporting || loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold border border-green-300 bg-green-50 text-green-700 hover:bg-green-100 disabled:opacity-50 transition"
          >
            <Download size={15} />
            {exporting ? 'Exporting…' : 'Export Excel'}
          </button>
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2 mt-6">
        {tabs.map((tab) => (
          <button
            key={tab.label}
            onClick={() => handleTabChange(tab.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === tab.value
                ? 'bg-[#2864F0] text-white'
                : 'bg-white text-[#101A30] hover:bg-[#E4E4F2]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search box + Date filter */}
      <div className="flex flex-wrap items-end gap-2 mt-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search orders"
            className="w-full max-w-sm px-4 py-2 rounded-lg border border-gray-200 bg-white text-sm text-[#101A30] focus:outline-none focus:border-[#2864F0]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[#2864F0] text-white hover:bg-[#2878C8] transition"
          >
            Search
          </button>
          {search && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white text-[#101A30] hover:bg-[#E4E4F2] transition"
            >
              Clear
            </button>
          )}
        </form>

        {/* Date range */}
        <DateFilter
          datePreset={dateFilter.datePreset}
          fromDate={fromDate}
          toDate={toDate}
          onChange={(val) => { setDateFilter(val); setPage(1); clearSelection() }}
        />
      </div>

      {error && (
        <div className="mt-5 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="mt-5 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm">
          {successMessage}
        </div>
      )}

      {/* Actions for the selected orders */}
      {selected.size > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
          <p className="mr-auto text-sm font-semibold text-[#101A30]">{selected.size} selected</p>
          <button
            type="button"
            onClick={clearSelection}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-white text-[#101A30] hover:bg-[#E4E4F2] transition"
          >
            Clear selection
          </button>
          <button
            type="button"
            onClick={() => setConfirmingPrint(true)}
            disabled={printableSelected.length === 0}
            title={printableSelected.length === 0 ? 'Only confirmed, processing or shipped orders can be printed' : undefined}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[#2864F0] text-white hover:bg-[#2878C8] transition disabled:opacity-50"
          >
            <Printer size={15} />
            Print labels ({printableSelected.length})
          </button>
          <button
            type="button"
            onClick={() => setShowBulkDelete(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition"
          >
            <Trash2 size={15} />
            Delete permanently
          </button>
        </div>
      )}

      {confirmingPrint && (
        <PrintLabelsModal
          rows={printableSelected.map((o) => ({ id: o.id, number: o.orderNumber, name: o.user?.name }))}
          skipped={selected.size - printableSelected.length}
          printing={printing}
          onCancel={() => setConfirmingPrint(false)}
          onConfirm={handlePrintSelected}
        />
      )}

      {showBulkDelete && (
        <BulkDeleteOrdersModal
          orders={[...selected.values()]}
          onDeleted={handleBulkDeleted}
          onClose={() => setShowBulkDelete(false)}
        />
      )}

      <div className="mt-5 bg-white rounded-xl shadow-sm overflow-x-auto">
        {loading ? (
          <p className="p-6 text-[#52647D]">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="p-6 text-[#52647D]">No orders found.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[#52647D] border-b border-gray-100">
                <th className="pl-6 py-4">
                  <input
                    type="checkbox"
                    aria-label="Select all orders on this page"
                    checked={allOnPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someOnPageSelected && !allOnPageSelected
                    }}
                    onChange={(e) => toggleOrders(orders, e.target.checked)}
                    className="w-4 h-4 cursor-pointer accent-[#2864F0]"
                  />
                </th>
                <th className="px-6 py-4 font-medium">Order #</th>
                <th className="px-6 py-4 font-medium">Customer</th>
                <th className="px-6 py-4 font-medium">Seller</th>
                <th className="px-6 py-4 font-medium">Items</th>
                <th className="px-6 py-4 font-medium">Amount</th>
                <th className="px-6 py-4 font-medium">Payment</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Date</th>
                <th className="px-6 py-4 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const itemCount = (order.orderItems || []).reduce(
                  (sum, item) => sum + (item.quantity || 0),
                  0
                )
                const payment = getPrimaryPayment(order)
                const pendingCod = getPendingCodPayment(order)
                const canCollect = order.status === 'DELIVERED' && pendingCod

                return (
                  <tr
                    key={order.id}
                    className={`border-b border-gray-50 last:border-0 ${selected.has(order.id) ? 'bg-blue-50/60' : ''}`}
                  >
                    <td className="pl-6 py-4">
                      <input
                        type="checkbox"
                        aria-label={`Select order ${order.orderNumber}`}
                        checked={selected.has(order.id)}
                        onChange={(e) => toggleOrders([order], e.target.checked)}
                        className="w-4 h-4 cursor-pointer accent-[#2864F0]"
                      />
                    </td>
                    <td className="px-6 py-4 font-semibold text-[#101A30] whitespace-nowrap">
                      {order.orderNumber}
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-[#101A30]">{order.user?.name || '-'}</p>
                      <p className="text-xs text-[#52647D]">{order.user?.email}</p>
                    </td>
                    <td className="px-6 py-4 text-[#101A30]">{getSellerNames(order)}</td>
                    <td className="px-6 py-4 text-[#52647D]">{itemCount}</td>
                    <td className="px-6 py-4 text-[#101A30]">
                      {formatAmount(order.totalAmount)}
                    </td>
                    <td className="px-6 py-4">
                      {payment ? (
                        <div>
                          <p className="text-[#101A30] font-medium">{payment.method}</p>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${
                              paymentBadgeColors[payment.status] ||
                              'bg-gray-100 text-gray-700 border-gray-200'
                            }`}
                          >
                            {formatStatus(payment.status)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#52647D]">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${
                          badgeColors[order.status] || ''
                        }`}
                      >
                        {formatStatus(order.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-[#52647D]">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {canCollect ? (
                          <button
                            onClick={() => handleCollectCash(order, pendingCod)}
                            disabled={collectingId === pendingCod.id}
                            className="px-3 py-2 rounded-lg text-xs font-medium bg-[#2864F0] text-white hover:bg-[#2878C8] transition whitespace-nowrap disabled:opacity-50"
                          >
                            {collectingId === pendingCod.id
                              ? 'Saving...'
                              : 'Mark cash collected'}
                          </button>
                        ) : (
                          <span className="text-[#52647D]">-</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePrintOne(order)}
                          className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition whitespace-nowrap"
                          title="Print India Post slip"
                        >
                          <Printer size={12} /> Print
                        </button>
                        <Link to={`/admin/orders/${order.id}`} className="text-xs text-[#2864F0] font-semibold hover:underline whitespace-nowrap">
                          View →
                        </Link>
                        <OrderActions
                          status={order.status}
                          orderLabel={order.orderNumber}
                          onConfirm={
                            payment?.method === 'COD'
                              ? () => apiRequest(`/admin/orders/${order.id}/confirm`, { method: 'POST' })
                              : undefined
                          }
                          onReject={(reason) =>
                            apiRequest(`/admin/orders/${order.id}/reject`, {
                              method: 'POST',
                              body: JSON.stringify({ reason }),
                            })
                          }
                          onDelete={() =>
                            apiRequest(`/admin/orders/${order.id}`, { method: 'DELETE' })
                          }
                          onDone={() => setReloadKey((k) => k + 1)}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {!loading && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-[#52647D]">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white text-[#101A30] hover:bg-[#E4E4F2] transition disabled:opacity-50"
            >
              Previous
            </button>
            <button
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[#2864F0] text-white hover:bg-[#2878C8] transition disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminOrders