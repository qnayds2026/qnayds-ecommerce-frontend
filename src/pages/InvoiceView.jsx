import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../services/api'

// ─── helpers ────────────────────────────────────────────────────────────────

function formatPrice(value, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(value || 0))
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatStatus(status) {
  return (status || '').replaceAll('_', ' ')
}

function statusColor(status) {
  const map = {
    DELIVERED: 'bg-green-100 text-green-800',
    SHIPPED: 'bg-blue-100 text-blue-800',
    CONFIRMED: 'bg-indigo-100 text-indigo-800',
    PROCESSING: 'bg-yellow-100 text-yellow-800',
    CANCELLED: 'bg-red-100 text-red-800',
    REFUNDED: 'bg-gray-100 text-gray-700',
  }
  return map[status] || 'bg-gray-100 text-gray-700'
}

// ─── print styles injected once ─────────────────────────────────────────────

const PRINT_STYLE = `
@media print {
  body * { visibility: hidden !important; }
  #henna-invoice, #henna-invoice * { visibility: visible !important; }
  #henna-invoice { position: absolute; inset: 0; }
  .no-print { display: none !important; }
  @page { size: A4; margin: 1.5cm; }
}
`

// ─── component ──────────────────────────────────────────────────────────────

export default function InvoiceView() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const styleRef = useRef(null)

  // Inject print styles once
  useEffect(() => {
    if (!styleRef.current) {
      const el = document.createElement('style')
      el.innerHTML = PRINT_STYLE
      document.head.appendChild(el)
      styleRef.current = el
    }
    return () => {
      if (styleRef.current) {
        document.head.removeChild(styleRef.current)
        styleRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const token = sessionStorage.getItem('accessToken')
    if (!token) {
      navigate('/login')
      return
    }
    setLoading(true)
    apiRequest(`/orders/${orderId}/invoice`)
      .then((res) => setInvoice(res?.data ?? null))
      .catch((err) => setError(err?.message || 'Could not load invoice'))
      .finally(() => setLoading(false))
  }, [orderId, navigate])

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-[#52647D]">
        Loading invoice…
      </div>
    )
  }

  if (error || !invoice) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <p className="text-red-600 mb-4">{error || 'Invoice not found'}</p>
        <Link to="/orders" className="text-[#2864F0] font-medium">
          ← Back to Orders
        </Link>
      </div>
    )
  }

const {
  shippingAddress = {},
  items = [],
  payment = null,
} = invoice
const deliveryAddress = shippingAddress
const customer = { name: shippingAddress.name }
const sellers = []
const summary = {
  subtotal: items.reduce((s, i) => s + Number(i.lineTotal || 0), 0),
  shippingCharge: Number(invoice.shipping || 0),
  total: invoice.total,
}
  return (
    <div className="min-h-screen bg-[#F8F9FB] py-8 px-4">

      {/* Action bar — hidden when printing */}
      <div className="no-print max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link
          to={`/orders/${orderId}`}
          className="text-sm text-[#2864F0] font-medium hover:underline"
        >
          ← Back to Order
        </Link>
        <div className="flex gap-3">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-[#2864F0] text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700"
          >
            🖨 Print / Save PDF
          </button>
        </div>
      </div>

      {/* ── Invoice document ── */}
      <div
        id="henna-invoice"
        className="max-w-4xl mx-auto bg-white rounded-2xl shadow-md overflow-hidden"
      >

        {/* Header */}
        <div className="bg-gradient-to-br from-[#1A1030] to-[#2864F0] px-8 py-8 text-white">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-3 mb-2">
                {/* Henna logo mark */}
                <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-xl">
                  🌿
                </div>
                <span className="text-2xl font-bold tracking-tight">Henna</span>
              </div>
              <p className="text-blue-200 text-sm">Your trusted marketplace</p>
            </div>

            {/* Invoice meta */}
            <div className="text-right">
              <p className="text-blue-200 text-xs uppercase tracking-widest mb-1">Tax Invoice</p>
              <p className="text-2xl font-bold">{invoice.invoiceNumber}</p>
              <p className="text-blue-200 text-sm mt-1">
                {formatDate(invoice.invoiceDate)}
              </p>
              <span
                className={`inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold ${statusColor(
                  invoice.status
                )}`}
              >
                {formatStatus(invoice.status)}
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-8 py-8">

          {/* Bill To / Ship To */}
          <div className="grid sm:grid-cols-2 gap-6 mb-8">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#8898AA] font-semibold mb-2">
                Bill To
              </p>
              <p className="font-semibold text-[#101A30]">{customer.name || '—'}</p>
              {customer.email && (
                <p className="text-sm text-[#52647D] mt-0.5">{customer.email}</p>
              )}
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-[#8898AA] font-semibold mb-2">
                Deliver To
              </p>
              <p className="font-semibold text-[#101A30]">{deliveryAddress.name}</p>
              <p className="text-sm text-[#52647D] mt-0.5">{deliveryAddress.phone}</p>
              <p className="text-sm text-[#52647D] leading-relaxed mt-0.5">
                {deliveryAddress.line1}
                {deliveryAddress.line2 ? `, ${deliveryAddress.line2}` : ''}
                <br />
                {deliveryAddress.city}, {deliveryAddress.state} {deliveryAddress.postalCode}
                <br />
                {deliveryAddress.country}
              </p>
            </div>
          </div>

          {/* Order / payment details bar */}
          <div className="bg-[#F8F9FB] rounded-xl px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8 text-sm">
            <div>
              <p className="text-[#8898AA] text-xs uppercase tracking-wide mb-1">Order No.</p>
              <p className="font-semibold text-[#101A30]">{invoice.orderNumber}</p>
            </div>
            <div>
              <p className="text-[#8898AA] text-xs uppercase tracking-wide mb-1">Order Date</p>
              <p className="font-semibold text-[#101A30]">{formatDate(invoice.invoiceDate)}</p>
            </div>
            <div>
              <p className="text-[#8898AA] text-xs uppercase tracking-wide mb-1">Payment</p>
              <p className="font-semibold text-[#101A30]">
                {payment
                  ? payment.method === 'COD'
                    ? 'Cash on Delivery'
                    : 'Online Payment'
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-[#8898AA] text-xs uppercase tracking-wide mb-1">Paid On</p>
              <p className="font-semibold text-[#101A30]">
                {payment?.capturedAt ? formatDate(payment.capturedAt) : '—'}
              </p>
            </div>
          </div>

          {/* Items table */}
          <div className="mb-8">
            <p className="text-xs uppercase tracking-widest text-[#8898AA] font-semibold mb-3">
              Items Ordered
            </p>
            <div className="border border-gray-100 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8F9FB] border-b border-gray-100">
                    <th className="text-left px-4 py-3 text-[#52647D] font-semibold">Item</th>
                    <th className="text-left px-4 py-3 text-[#52647D] font-semibold hidden sm:table-cell">
                      SKU
                    </th>
                    <th className="text-right px-4 py-3 text-[#52647D] font-semibold">
                      Unit Price
                    </th>
                    <th className="text-right px-4 py-3 text-[#52647D] font-semibold">Qty</th>
                    <th className="text-right px-4 py-3 text-[#52647D] font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {items.map((item, i) => (
                    <tr key={item.id || i} className="hover:bg-[#FAFAFA]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#101A30]">{item.name}</p>
                        {item.variant && (
                          <p className="text-xs text-[#52647D] mt-0.5">{item.variant}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#52647D] hidden sm:table-cell">
                        {item.sku}
                      </td>
                      <td className="px-4 py-3 text-right text-[#101A30]">
                        {formatPrice(item.unitPrice, invoice.currency)}
                      </td>
                      <td className="px-4 py-3 text-right text-[#101A30]">{item.quantity}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#101A30]">
                        {formatPrice(item.lineTotal, invoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary */}
          <div className="flex justify-end mb-8">
            <div className="w-full sm:w-72 space-y-2 text-sm">
              <div className="flex justify-between text-[#52647D]">
                <span>Subtotal</span>
                <span>{formatPrice(summary.subtotal, invoice.currency)}</span>
              </div>
              <div className="flex justify-between text-[#52647D]">
                <span>Shipping</span>
                <span>
                  {summary.shippingCharge > 0
                    ? formatPrice(summary.shippingCharge, invoice.currency)
                    : 'Free'}
                </span>
              </div>
              <div className="flex justify-between font-bold text-[#101A30] border-t border-gray-100 pt-2 text-base">
                <span>Total</span>
                <span>{formatPrice(summary.total, invoice.currency)}</span>
              </div>
              {payment?.gatewayPaymentId && (
                <p className="text-xs text-[#8898AA] pt-1">
                  Txn ID: {payment.gatewayPaymentId}
                </p>
              )}
            </div>
          </div>

          {/* Seller / shipment info */}
          {sellers.length > 0 && (
            <div className="mb-8">
              <p className="text-xs uppercase tracking-widest text-[#8898AA] font-semibold mb-3">
                Seller Details
              </p>
              <div className="space-y-3">
                {sellers.map((s) => (
                  <div
                    key={s.sellerOrderId}
                    className="border border-gray-100 rounded-xl px-5 py-4 text-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#101A30]">{s.shopName}</p>
                        {s.gstNumber && (
                          <p className="text-xs text-[#52647D] mt-0.5">GST: {s.gstNumber}</p>
                        )}
                        {s.address && (
                          <p className="text-xs text-[#52647D] mt-0.5">{s.address}</p>
                        )}
                      </div>
                      <span
                        className={`text-xs font-semibold px-2 py-1 rounded-full ${statusColor(
                          s.status
                        )}`}
                      >
                        {formatStatus(s.status)}
                      </span>
                    </div>
                    {s.shipment && (
                      <div className="mt-3 pt-3 border-t border-gray-50 text-xs text-[#52647D] space-y-1">
                        <p>
                          Carrier:{' '}
                          <span className="text-[#101A30] font-medium">{s.shipment.carrier}</span>
                          {' · '}Tracking:{' '}
                          {s.shipment.trackingUrl ? (
                            <a
                              href={s.shipment.trackingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#2864F0] hover:underline"
                            >
                              {s.shipment.trackingNumber}
                            </a>
                          ) : (
                            <span className="text-[#101A30] font-medium">
                              {s.shipment.trackingNumber}
                            </span>
                          )}
                        </p>
                        {s.shipment.shippedAt && (
                          <p>Shipped: {formatDateTime(s.shipment.shippedAt)}</p>
                        )}
                        {s.shipment.estimatedDeliveryAt && (
                          <p>
                            Est. delivery:{' '}
                            {formatDate(s.shipment.estimatedDeliveryAt)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="border-t border-gray-100 pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#8898AA]">
            <p>
              This is a computer-generated invoice and does not require a physical signature.
            </p>
            <p className="shrink-0">
              Generated on {formatDateTime(new Date())}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
