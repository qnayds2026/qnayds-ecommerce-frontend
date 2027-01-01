import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { apiRequest } from '../services/api'
import WhatsAppButton from '../components/WhatsAppButton'
import CallButton from '../components/CallButton'
import { buildWhatsAppLink, buildCallLink, buildOrderWhatsAppMessage } from '../utils/whatsapp'
import { buildAdminSlips, isQCartShop, printRawHtml } from '../components/PrintSlip'
import PrintLabelsModal from '../components/PrintLabelsModal'

const NEXT_STATUS = {
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: ['REFUNDED'],
}

const input = 'w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]'
const primary = 'w-full bg-[#2864F0] text-white py-2 rounded-xl text-sm font-semibold hover:bg-[#2878C8] disabled:opacity-60'
const money = (v) => `₹${Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
const when = (v) => new Date(v).toLocaleString('en-IN')

function Card({ title, children }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
      <h3 className="px-5 py-4 border-b border-gray-100 font-semibold text-[#101A30]">{title}</h3>
      <div className="px-5 py-4 text-sm space-y-2">{children}</div>
    </div>
  )
}

// Everything about one seller's part of the order.
function SellerPart({ order, part, onSave }) {
  const [verify, setVerify] = useState({
    status: part.customerVerificationStatus || 'PENDING',
    note: part.customerVerificationNote || '',
  })
  const [update, setUpdate] = useState({ status: '', note: '' })
  const [ship, setShip] = useState({ carrierName: '', trackingNumber: '', trackingUrl: '' })

  const base = `/admin/seller-orders/${part.id}`
  const isCod = (order.payments || []).some((p) => p.method === 'COD')
  const isPaid = (order.payments || []).some((p) => p.status === 'CAPTURED')
  const unpaid = !isCod && !isPaid
  const options = NEXT_STATUS[part.status] || []
  const canShip = ['CONFIRMED', 'PROCESSING'].includes(part.status) && !part.shipment
  const note = (value) => (value.trim() ? { note: value.trim() } : {})

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <div className="md:col-span-2 space-y-5">
        <Card title={`Order Items (${part.seller?.shopName || 'Seller'})`}>
          {(part.items || []).map((item) => (
            <div key={item.id} className="flex justify-between gap-4">
              <div>
                <p className="font-medium text-[#101A30]">{item.productName}</p>
                {item.variantName && <p className="text-xs text-[#52647D]">{item.variantName}</p>}
                <p className="text-xs text-[#52647D] font-mono">SKU: {item.sku}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{money(item.subtotal)}</p>
                <p className="text-xs text-[#52647D]">{item.quantity} × {money(item.unitPrice)}</p>
              </div>
            </div>
          ))}
          <div className="flex justify-between border-t border-gray-100 pt-3 font-bold">
            <span>Total</span><span className="text-[#2864F0]">{money(part.totalAmount)}</span>
          </div>
        </Card>

        <Card title="Shipment">
          {part.shipment ? (
            <>
              <p>Carrier: {part.shipment.carrierName}</p>
              <p>Tracking No: <span className="font-mono">{part.shipment.trackingNumber}</span></p>
              <p>Status: {part.shipment.status}</p>
            </>
          ) : canShip ? (
            <form className="space-y-2" onSubmit={(e) => {
              e.preventDefault()
              const { trackingUrl, ...rest } = ship
              onSave(`${base}/shipment`, 'POST', trackingUrl ? ship : rest, 'Shipment created.')
            }}>
              <input className={input} required minLength={2} placeholder="Carrier name"
                value={ship.carrierName} onChange={(e) => setShip({ ...ship, carrierName: e.target.value })} />
              <input className={input} required minLength={2} placeholder="Tracking number"
                value={ship.trackingNumber} onChange={(e) => setShip({ ...ship, trackingNumber: e.target.value })} />
              <input className={input} type="url" placeholder="Tracking URL (optional)"
                value={ship.trackingUrl} onChange={(e) => setShip({ ...ship, trackingUrl: e.target.value })} />
              <button type="submit" className={primary}>Create Shipment</button>
            </form>
          ) : (
            <p className="text-[#52647D]">No shipment yet. It can be created after the order is confirmed.</p>
          )}
        </Card>
      </div>

      <div className="space-y-5">
        <Card title="Customer Verification">
          <form className="space-y-2" onSubmit={(e) => {
            e.preventDefault()
            onSave(`${base}/verification`, 'PATCH', { status: verify.status, ...note(verify.note) }, 'Verification saved.')
          }}>
            <select className={input} value={verify.status} onChange={(e) => setVerify({ ...verify, status: e.target.value })}>
              <option value="PENDING">Pending</option>
              <option value="VERIFIED">Verified</option>
              <option value="NOT_VERIFIED">Not Verified</option>
            </select>
            <textarea className={input} rows={2} maxLength={500} placeholder="e.g. Called and confirmed order"
              value={verify.note} onChange={(e) => setVerify({ ...verify, note: e.target.value })} />
            <button type="submit" className={primary}>Save Verification</button>
          </form>
        </Card>

        {options.length > 0 && (
          <Card title="Update Status">
            <form className="space-y-2" onSubmit={(e) => {
              e.preventDefault()
              if (update.status === 'CONFIRMED' && unpaid &&
                !window.confirm('Online payment is NOT received for this order. Confirm anyway?')) return
              onSave(`${base}/status`, 'PATCH', { status: update.status, ...note(update.note) }, 'Status updated.')
              setUpdate({ status: '', note: '' })
            }}>
              <select className={input} required value={update.status} onChange={(e) => setUpdate({ ...update, status: e.target.value })}>
                <option value="">Select status</option>
                {options.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <textarea className={input} rows={2} maxLength={500} placeholder="Add a note…"
                value={update.note} onChange={(e) => setUpdate({ ...update, note: e.target.value })} />
              <button type="submit" className={primary} disabled={!update.status}>Update Status</button>
            </form>
          </Card>
        )}

        <Card title="Status History">
          {[...(part.statusHistory || [])].reverse().map((h) => (
            <div key={h.id} className="border-l-2 border-[#2864F0] pl-3">
              <p className="text-xs font-semibold">{h.newStatus}</p>
              {h.note && <p className="text-xs text-[#52647D]">{h.note}</p>}
              <p className="text-[10px] text-gray-400">{when(h.createdAt)}</p>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}

function AdminOrderDetails() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [confirmingPrint, setConfirmingPrint] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = useCallback(() => {
    apiRequest(`/admin/orders/${orderId}`)
      .then((res) => setOrder(res.data))
      .catch((err) => setError(err.message))
  }, [orderId])

  useEffect(() => { load() }, [load])

  const save = async (path, method, body, message) => {
    setError('')
    setSuccess('')
    try {
      await apiRequest(path, { method, body: JSON.stringify(body) })
      setSuccess(message)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const print = async (senderId) => {
    try {
      printRawHtml(await buildAdminSlips(order, async (sellerId) =>
        (await apiRequest(`/admin/sellers/${sellerId}`))?.data || {}
      , senderId))
    } catch (err) {
      setError(err.message)
    } finally {
      setConfirmingPrint(false)
    }
  }

  if (!order) {
    return <p className="text-sm text-[#52647D]">{error || 'Loading order...'}</p>
  }

  const whatsapp = buildWhatsAppLink(order.deliveryPhone, buildOrderWhatsAppMessage({
    greeting: order.deliveryName ? `Hello ${order.deliveryName},` : 'Hello,',
    orderNumber: order.orderNumber,
    items: order.orderItems,
    address: {
      name: order.deliveryName,
      line1: order.deliveryAddressLine1,
      line2: order.deliveryAddressLine2,
      city: order.deliveryCity,
      state: order.deliveryState,
      postalCode: order.deliveryPostalCode,
      country: order.deliveryCountry,
      phone: order.deliveryPhone,
    },
    payment: order.payments?.[0],
    shippingCharge: order.shippingCharge,
    totalAmount: order.totalAmount,
    askConfirmation: true,
  }))
  const call = buildCallLink(order.deliveryPhone)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => navigate('/admin/orders')} className="text-[#52647D] hover:text-[#2864F0]">
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-[#101A30]">Order {order.orderNumber}</h2>
          <p className="text-xs text-[#52647D]">Placed {when(order.createdAt)}</p>
        </div>
        <button type="button" onClick={() => setConfirmingPrint(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-300 bg-blue-50 text-xs font-semibold text-blue-700">
          <Printer size={14} /> Print Slip
        </button>
        <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
          {order.status}
        </span>
      </div>

      {confirmingPrint && (
        <PrintLabelsModal
          rows={[{ id: order.id, number: order.orderNumber, name: order.user?.name }]}
          chooseSender={order.sellerOrders?.some((so) => isQCartShop(so.seller))}
          onCancel={() => setConfirmingPrint(false)}
          onConfirm={print}
        />
      )}

      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-3 text-sm">{error}</div>}
      {success && <div className="bg-green-50 border border-green-200 text-green-700 rounded-2xl p-3 text-sm">{success}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card title="Customer & Delivery Address">
          <p className="font-semibold">{order.deliveryName}</p>
          <p className="text-[#52647D]">{order.deliveryAddressLine1}</p>
          {order.deliveryAddressLine2 && <p className="text-[#52647D]">{order.deliveryAddressLine2}</p>}
          <p className="text-[#52647D]">
            {[order.deliveryCity, order.deliveryState, order.deliveryPostalCode].filter(Boolean).join(', ')}
          </p>
          <p className="text-[#2864F0]">{order.deliveryPhone}</p>
          <div className="flex gap-2">
            {whatsapp && <WhatsAppButton href={whatsapp} label="WhatsApp" size="sm" />}
            {call && <CallButton href={call} label="Call" size="sm" />}
          </div>
        </Card>
        <Card title="Payment">
          {(order.payments || []).length === 0 && <p className="text-[#52647D]">No payment info.</p>}
          {(order.payments || []).map((p) => (
            <div key={p.id} className="flex justify-between">
              <span>{p.method === 'COD' ? 'Cash on Delivery' : 'Online payment'} · {money(p.amount)}</span>
              <span className="text-xs font-semibold">{p.status}</span>
            </div>
          ))}
        </Card>
      </div>

      {(order.sellerOrders || []).map((part) => (
        <SellerPart key={`${part.id}-${part.status}`} order={order} part={part} onSave={save} />
      ))}
    </div>
  )
}

export default AdminOrderDetails
