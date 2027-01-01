/**
 * Seller Orders List
 *
 * GET /seller/orders?page=&limit=&status=
 *   → { success, data: { orders: SellerOrder[], pagination: { page, limit, total, totalPages } } }
 */
import sellerService from '../../api/service/sellerService'
import WhatsAppButton from '../../components/WhatsAppButton'
import CallButton from '../../components/CallButton'
import { buildWhatsAppLink, buildCallLink, buildOrderWhatsAppMessage } from '../../utils/whatsapp'
import OrderActions from '../../components/OrderActions'
import { isPrintable, printSlips } from '../../components/PrintSlip'
import PrintLabelsModal from '../../components/PrintLabelsModal'
import OrderSelectionBar from '../../components/OrderSelectionBar'
import { useOrderSelection } from '../../utils/useOrderSelection'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingBag, ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react'

const STATUS_COLOR = {
  PENDING_PAYMENT: 'bg-gray-100    text-gray-600',
  CONFIRMED:       'bg-blue-100    text-blue-700',
  PROCESSING:      'bg-purple-100  text-purple-700',
  SHIPPED:         'bg-indigo-100  text-indigo-700',
  DELIVERED:       'bg-green-100   text-green-700',
  CANCELLED:       'bg-red-100     text-red-700',
  REFUNDED:        'bg-gray-100    text-gray-600',
}

// NEW: payment status badge colors
const PAYMENT_COLOR = {
  PENDING:  'bg-yellow-100 text-yellow-700',
  CAPTURED: 'bg-green-100  text-green-700',
}

function fmt(amount) {
  return `₹${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
}

function exportToExcel(orders, filters) {
  const headers = ['Order ID', 'Date', 'Customer Name', 'Phone', 'Items', 'Amount (₹)', 'Payment Method', 'Payment Status', 'Order Status', 'Type']

  const rows = orders.map(o => {
    const payment = o.order?.payments?.[0]
    return [
      '#' + o.id.slice(-8).toUpperCase(),
      new Date(o.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      o.order?.deliveryName || '',
      o.order?.deliveryPhone || '',
      o.items?.length ?? 0,
      Number(o.totalAmount).toFixed(2),
      payment?.method || '—',
      payment?.status || '—',
      o.status,
      o.order?.resellerId ? 'Reseller' : 'Direct',
    ]
  })

  // Build CSV content (Excel opens CSV fine)
  const escape = val => {
    const str = String(val)
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const csvLines = [headers, ...rows].map(row => row.map(escape).join(','))
  const csvContent = '\uFEFF' + csvLines.join('\n') // BOM for Excel UTF-8

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const statusPart = filters.status || 'all-statuses'
  const datePart = filters.fromDate && filters.toDate
    ? `${filters.fromDate}_to_${filters.toDate}`
    : filters.fromDate || filters.toDate || 'all-dates'
  link.href = url
  link.download = `orders_${statusPart}_${datePart}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function toLocalDateString(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getPresetDateRange(preset) {
  const today = new Date()
  const start = new Date(today)

  if (preset === 'today') {
    const d = toLocalDateString(today)
    return { fromDate: d, toDate: d }
  }
  if (preset === 'yesterday') {
    start.setDate(today.getDate() - 1)
    const d = toLocalDateString(start)
    return { fromDate: d, toDate: d }
  }
  if (preset === 'last7') {
    start.setDate(today.getDate() - 6)
    return { fromDate: toLocalDateString(start), toDate: toLocalDateString(today) }
  }
  if (preset === 'last30') {
    start.setDate(today.getDate() - 29)
    return { fromDate: toLocalDateString(start), toDate: toLocalDateString(today) }
  }
  return { fromDate: '', toDate: '' }
}

function SellerOrders() {
  const [orders,     setOrders]     = useState([])
  const [pagination, setPagination] = useState({ page:1, limit:10, total:0, totalPages:1 })
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [datePreset,   setDatePreset]   = useState('all')
  const [fromDate,     setFromDate]     = useState('')
  const [toDate,       setToDate]       = useState('')
  const [exporting,    setExporting]    = useState(false)

  const { selected, toggle, setMany, refresh, clear } = useOrderSelection()
  const printableSelected = [...selected.values()].filter(isPrintable)
  const [confirmingPrint, setConfirmingPrint] = useState(false)
  const [printing, setPrinting] = useState(false)

  // Seller profile cache for print slips (loaded once on demand)
  const sellerProfileRef = useRef(null)

  const getSellerProfile = async () => {
    if (sellerProfileRef.current) return sellerProfileRef.current
    const res = await sellerService.getMyProfile()
    sellerProfileRef.current = res?.data || {}
    return sellerProfileRef.current
  }

  const handlePrintOne = async (order) => {
    try {
      const profile = await getSellerProfile()
      printSlips([order], profile)
    } catch (e) {
      console.error('Print failed', e)
      alert(e.message || 'Could not print the label.')
    }
  }

  const handlePrintAll = async () => {
    try {
      const profile = await getSellerProfile()
      const confirmed = orders.filter(isPrintable)
      if (confirmed.length === 0) {
        alert('No confirmed/processing/shipped orders on this page to print.')
        return
      }
      printSlips(confirmed, profile)
    } catch (e) {
      console.error('Print failed', e)
      alert(e.message || 'Could not print the label.')
    }
  }

  const handlePrintSelected = async () => {
    setPrinting(true)
    try {
      printSlips(printableSelected, await getSellerProfile())
      clear()
    } catch (e) {
      console.error('Print failed', e)
      alert(e.message || 'Could not print the labels.')
    } finally {
      setPrinting(false)
      setConfirmingPrint(false)
    }
  }

  useEffect(() => {
    clear()
    fetchOrders(1)
  }, [statusFilter, datePreset, fromDate, toDate])

  const handleDatePresetChange = (value) => {
    setDatePreset(value)
    if (value === 'custom') {
      return
    }
    const range = getPresetDateRange(value)
    setFromDate(range.fromDate)
    setToDate(range.toDate)
  }

  const handleClearDateFilter = () => {
    setDatePreset('all')
    setFromDate('')
    setToDate('')
  }

  const fetchOrders = page => {
    if (fromDate && toDate && fromDate > toDate) {
      setError('From date cannot be after To date.')
      setOrders([])
      setPagination({ page: 1, limit: 10, total: 0, totalPages: 1 })
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    sellerService.listOrders({
      page,
      limit: 10,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(fromDate ? { fromDate } : {}),
      ...(toDate ? { toDate } : {}),
    })
      .then(res => {
        setOrders(res?.data?.orders || [])
        refresh(res?.data?.orders || [])
        setPagination(res?.data?.pagination || { page:1, limit:10, total:0, totalPages:1 })
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }

  const hasDateFilter = datePreset !== 'all' || Boolean(fromDate || toDate)

  const handleExport = async () => {
    if (fromDate && toDate && fromDate > toDate) {
      setError('From date cannot be after To date.')
      return
    }
    setExporting(true)
    try {
      // Backend max limit is 100 — fetch all pages and combine
      let allOrders = []
      let page = 1
      const limit = 100
      while (true) {
        const res = await sellerService.listOrders({
          page,
          limit,
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(fromDate ? { fromDate } : {}),
          ...(toDate ? { toDate } : {}),
        })
        const batch = res?.data?.orders || []
        allOrders = [...allOrders, ...batch]
        const { totalPages } = res?.data?.pagination || {}
        if (page >= (totalPages || 1)) break
        page++
      }
      exportToExcel(allOrders, { status: statusFilter, fromDate, toDate })
    } catch (err) {
      setError(err.message || 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#101A30]">Orders</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]">
            <option value="">All Statuses</option>
            {Object.keys(STATUS_COLOR).map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <select
            value={datePreset}
            onChange={e => handleDatePresetChange(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="last7">Last 7 Days</option>
            <option value="last30">Last 30 Days</option>
            <option value="custom">Custom Range</option>
          </select>

          {datePreset === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={e => setFromDate(e.target.value)}
                aria-label="From date"
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]"
              />
              <span className="text-xs text-[#52647D]">to</span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={e => setToDate(e.target.value)}
                aria-label="To date"
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]"
              />
            </>
          )}

          {hasDateFilter && (
            <button
              type="button"
              onClick={handleClearDateFilter}
              className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-medium text-[#52647D] hover:text-[#101A30] hover:bg-gray-50"
            >
              Clear
            </button>
          )}

          {/* Export to Excel */}
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-green-300 bg-green-50 text-xs font-semibold text-green-700 hover:bg-green-100 disabled:opacity-50 transition"
          >
            <Download size={13} />
            {exporting ? 'Exporting…' : 'Export Excel'}
          </button>

          {/* Print confirmed slips */}
          <button
            type="button"
            onClick={handlePrintAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-300 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 transition"
          >
            <Printer size={13} />
            Print Slips
          </button>
        </div>
      </div>

      {error && <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-sm text-red-600">{error}</div>}

      <OrderSelectionBar
        count={selected.size}
        printableCount={printableSelected.length}
        onPrint={() => setConfirmingPrint(true)}
        onClear={clear}
      />

      {confirmingPrint && (
        <PrintLabelsModal
          rows={printableSelected.map((o) => ({ id: o.id, number: o.order?.orderNumber || `#${o.id.slice(-8).toUpperCase()}`, name: o.order?.deliveryName }))}
          skipped={selected.size - printableSelected.length}
          printing={printing}
          onCancel={() => setConfirmingPrint(false)}
          onConfirm={handlePrintSelected}
        />
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center">
            <div className="w-7 h-7 border-4 border-[#2864F0] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center">
            <ShoppingBag size={40} className="mx-auto text-gray-300 mb-3" />
            <p className="text-sm text-[#52647D]">
              {hasDateFilter ? 'No orders found for the selected date range.' : 'No orders found.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="pl-5 py-3 text-left">
                    <input
                    type="checkbox"
                    aria-label="Select all orders on this page"
                    checked={orders.every((o) => selected.has(o.id))}
                    onChange={(e) => setMany(orders, e.target.checked)}
                    className="h-4 w-4 accent-[#2864F0]"
                  />
                  </th>
                  {/* NEW: Customer & WhatsApp column added */}
                  {['Order ID','Date','Customer','Items','Amount','Payment','Status','Action'].map((h, i) => (
                    <th key={h} className={`px-5 py-3 text-xs font-semibold text-[#52647D] uppercase tracking-wide ${i===7?'text-right':'text-left'}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {orders.map(o => {
                  // NEW: payment of the parent order (undefined for old orders)
                  const payment = o.order?.payments?.[0]
                  const buyerName = o.order?.deliveryName
                  const buyerPhone = o.order?.deliveryPhone
                  const whatsappHref = buildWhatsAppLink(
                    buyerPhone,
                    buildOrderWhatsAppMessage({
                      greeting: buyerName ? `Hello ${buyerName},` : 'Hello,',
                      orderNumber: o.order?.orderNumber,
                      items: o.items,
                      address: o.order
                        ? {
                            name: o.order.deliveryName,
                            line1: o.order.deliveryAddressLine1,
                            line2: o.order.deliveryAddressLine2,
                            city: o.order.deliveryCity,
                            state: o.order.deliveryState,
                            postalCode: o.order.deliveryPostalCode,
                            country: o.order.deliveryCountry,
                            phone: o.order.deliveryPhone,
                          }
                        : undefined,
                      payment,
                      shippingCharge: o.order?.shippingCharge,
                      totalAmount: o.order?.totalAmount ?? o.totalAmount,
                      askConfirmation: true,
                    })
                  )
                  const callHref = buildCallLink(buyerPhone)
                  return (
                    <tr key={o.id} className="hover:bg-[#F0F0F8] transition-colors">
                      <td className="pl-5 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select order ${o.order?.orderNumber || o.id}`}
                        checked={selected.has(o.id)}
                        onChange={() => toggle(o)}
                        className="h-4 w-4 accent-[#2864F0]"
                      />
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-[#101A30]">
                        <div>#{o.id.slice(-8).toUpperCase()}</div>
                        {o.order?.resellerId && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-sans text-[10px] font-semibold">
                            Reseller
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#52647D] whitespace-nowrap">
                        {new Date(o.createdAt).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' })}
                      </td>
                      <td className="px-5 py-3">
                        {buyerName ? (
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-[#101A30]">{buyerName}</p>
                            {buyerPhone && <p className="text-[11px] text-[#52647D]">{buyerPhone}</p>}
                            {(whatsappHref || callHref) && (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {whatsappHref && (
                                  <WhatsAppButton
                                    href={whatsappHref}
                                    label="WhatsApp"
                                    size="sm"
                                  />
                                )}
                                {callHref && (
                                  <CallButton
                                    href={callHref}
                                    label="Call"
                                    size="sm"
                                    title={`Call ${buyerName}`}
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#52647D]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-[#52647D]">{o.items?.length ?? '—'}</td>
                      <td className="px-5 py-3 font-semibold text-[#101A30]">{fmt(o.totalAmount)}</td>
                      {/* NEW: Payment cell */}
                      <td className="px-5 py-3">
                        {payment ? (
                          <div>
                            <p className="text-xs font-medium text-[#101A30]">{payment.method}</p>
                            <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-semibold ${PAYMENT_COLOR[payment.status]||'bg-gray-100 text-gray-600'}`}>
                              {payment.status}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#52647D]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLOR[o.status]||'bg-gray-100 text-gray-600'}`}>
                          {o.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handlePrintOne(o)}
                            className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1"
                            title="Print slip"
                          >
                            <Printer size={12} /> Print
                          </button>
                          <Link to={`/seller/orders/${o.id}`} className="text-xs text-[#2864F0] font-semibold hover:underline">
                            View →
                          </Link>
                          <OrderActions
                            status={o.status}
                            orderLabel={o.order?.orderNumber}
                            onConfirm={
                              o.order?.payments?.some((p) => p.method === 'COD')
                                ? () => sellerService.updateOrderStatus(o.id, { status: 'CONFIRMED' })
                                : undefined
                            }
                            onReject={(reason) => sellerService.rejectOrder(o.id, { reason })}
                            onDelete={() => sellerService.deleteOrder(o.id)}
                            onDone={() => fetchOrders(1)}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-4 border-t border-gray-100">
            <p className="text-xs text-[#52647D]">{orders.length} of {pagination.total} orders</p>
            <div className="flex items-center gap-2">
              <button onClick={() => fetchOrders(pagination.page - 1)} disabled={pagination.page <= 1}
                className="p-1.5 rounded-lg border border-gray-200 text-[#52647D] hover:border-[#2864F0] hover:text-[#2864F0] disabled:opacity-40">
                <ChevronLeft size={15} />
              </button>
              <span className="text-xs text-[#52647D]">Page {pagination.page} of {pagination.totalPages}</span>
              <button onClick={() => fetchOrders(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages}
                className="p-1.5 rounded-lg border border-gray-200 text-[#52647D] hover:border-[#2864F0] hover:text-[#2864F0] disabled:opacity-40">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default SellerOrders