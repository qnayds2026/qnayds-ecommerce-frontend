import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../services/api'

// ─── helpers ────────────────────────────────────────────────────────────────

function formatPrice(value, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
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

// ─── print styles ────────────────────────────────────────────────────────────

const PRINT_STYLE = `
@media print {
  body * { visibility: hidden !important; }
  #henna-invoice, #henna-invoice * { visibility: visible !important; }
  #henna-invoice { position: absolute; inset: 0; }
  .no-print { display: none !important; }
  @page { size: A4; margin: 1.5cm; }
}
`

// ─── component ───────────────────────────────────────────────────────────────

export default function InvoiceView() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const styleRef = useRef(null)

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
    if (!token) { navigate('/login'); return }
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
        <Link to="/orders" className="text-[#2864F0] font-medium">← Back to Orders</Link>
      </div>
    )
  }

  // New invoices.service.js response shape:
  // invoiceNumber, invoiceDate, orderNumber, currency,
  // shippingAddress { name, phone, line1, line2, city, state, postalCode, country }
  // items[]  { name, variant, sku, quantity, unitPrice, lineTotal }
  // shipping (string), total (string)
  // payment { method, status }

  const addr = invoice.shippingAddress || {}
  const items = invoice.items || []
  const payment = invoice.payment || null

  const paymentLabel = payment?.method === 'COD'
    ? 'Cash on Delivery'
    : payment?.method === 'ONLINE'
    ? 'Online Payment'
    : '—'

  // payment.status tells us if it's paid
  const paymentStatus = payment?.status ?? null
  const isPaid = paymentStatus === 'CAPTURED' || paymentStatus === 'PAID'

  const subtotal = items.reduce((s, i) => s + Number(i.lineTotal || 0), 0)
  const shippingCharge = Number(invoice.shipping || 0)
  const total = Number(invoice.total || 0)

  return (
    <div className="min-h-screen bg-[#F8F9FB] py-8 px-4">

      {/* Action bar */}
      <div className="no-print max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link
          to={`/orders/${orderId}`}
          className="text-sm text-[#2864F0] font-medium hover:underline"
        >
          ← Back to Order
        </Link>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 bg-[#2864F0] text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          🖨 Print / Save PDF
        </button>
      </div>

      {/* Invoice document */}
      <div id="henna-invoice" className="max-w-4xl mx-auto bg-white rounded-2xl shadow-md overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-br from-[#1A1030] to-[#2864F0] px-8 py-8 text-white">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-xl">
                  🌿
                </div>
                <span className="text-2xl font-bold tracking-tight">Henna</span>
              </div>
              <p className="text-blue-200 text-sm">Your trusted marketplace</p>
            </div>
            <div className="text-right">
              <p className="text-blue-200 text-xs uppercase tracking-widest mb-1">Tax Invoice</p>
              <p className="text-2xl font-bold">{invoice.invoiceNumber}</p>
              <p className="text-blue-200 text-sm mt-1">{formatDate(invoice.invoiceDate)}</p>
              <span className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                DELIVERED
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-8 py-8">

          {/* Bill To / Deliver To */}
          <div className="grid sm:grid-cols-2 gap-6 mb-8">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#8898AA] font-semibold mb-2">
                Bill To
              </p>
              <p className="font-semibold text-[#101A30]">{addr.name || '—'}</p>
              {addr.phone && (
                <p className="text-sm text-[#52647D] mt-0.5">{addr.phone}</p>
              )}
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-[#8898AA] font-semibold mb-2">
                Deliver To
              </p>
              <p className="font-semibold text-[#101A30]">{addr.name || '—'}</p>
              <p className="text-sm text-[#52647D] mt-0.5">{addr.phone}</p>
              <p className="text-sm text-[#52647D] leading-relaxed mt-0.5">
                {addr.line1}
                {addr.line2 ? `, ${addr.line2}` : ''}
                {(addr.line1 || addr.line2) && <br />}
                {[addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ')}
                {addr.city && <br />}
                {addr.country}
              </p>
            </div>
          </div>

          {/* Order meta bar */}
          <div className="bg-[#F8F9FB] rounded-xl px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8 text-sm">
            <div>
              <p className="text-[#8898AA] text-xs uppercase tracking-wide mb-1">Order No.</p>
              <p className="font-semibold text-[#101A30]">{invoice.orderNumber}</p>
            </div>
            <div>
              <p className="text-[#8898AA] text-xs uppercase tracking-wide mb-1">Invoice Date</p>
              <p className="font-semibold text-[#101A30]">{formatDate(invoice.invoiceDate)}</p>
            </div>
            <div>
              <p className="text-[#8898AA] text-xs uppercase tracking-wide mb-1">Payment</p>
              <p className="font-semibold text-[#101A30]">{paymentLabel}</p>
            </div>
            <div>
              <p className="text-[#8898AA] text-xs uppercase tracking-wide mb-1">Status</p>
              <p className={`font-semibold ${isPaid ? 'text-green-600' : 'text-yellow-600'}`}>
                {isPaid ? 'Paid' : paymentStatus || '—'}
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
                    <th className="text-left px-4 py-3 text-[#52647D] font-semibold hidden sm:table-cell">SKU</th>
                    <th className="text-right px-4 py-3 text-[#52647D] font-semibold">Unit Price</th>
                    <th className="text-right px-4 py-3 text-[#52647D] font-semibold">Qty</th>
                    <th className="text-right px-4 py-3 text-[#52647D] font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {items.map((item, i) => (
                    <tr key={i} className="hover:bg-[#FAFAFA]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#101A30]">{item.name}</p>
                        {item.variant && (
                          <p className="text-xs text-[#52647D] mt-0.5">{item.variant}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#52647D] hidden sm:table-cell">{item.sku}</td>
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
                <span>{formatPrice(subtotal, invoice.currency)}</span>
              </div>
              <div className="flex justify-between text-[#52647D]">
                <span>Shipping</span>
                <span>{shippingCharge > 0 ? formatPrice(shippingCharge, invoice.currency) : 'Free'}</span>
              </div>
              <div className="flex justify-between font-bold text-[#101A30] border-t border-gray-100 pt-2 text-base">
                <span>Total</span>
                <span>{formatPrice(total, invoice.currency)}</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-gray-100 pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#8898AA]">
            <p>This is a computer-generated invoice and does not require a physical signature.</p>
            <p className="shrink-0">Generated on {formatDateTime(new Date())}</p>
          </div>

        </div>
      </div>
    </div>
  )
}
