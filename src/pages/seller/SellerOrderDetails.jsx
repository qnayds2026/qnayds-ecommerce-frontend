/**
 * Seller Order Details
 *
 * GET  /seller/orders/:orderId
 *   → { success, data: SellerOrder with order, items[], shipment, statusHistory[] }
 *
 * PATCH /seller/orders/:orderId/status
 *   body: { status: string, note?: string }
 *
 * POST  /seller/orders/:orderId/shipment
 *   body: { carrierName, trackingNumber, trackingUrl? }
 */
import sellerService from '../../api/service/sellerService'
import WhatsAppButton from '../../components/WhatsAppButton'
import CallButton from '../../components/CallButton'
import { buildWhatsAppLink, buildCallLink, buildOrderWhatsAppMessage } from '../../utils/whatsapp'
import { isQCartShop, printSlips } from '../../components/PrintSlip'
import PrintLabelsModal from '../../components/PrintLabelsModal'
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
// NEW: CreditCard icon added
import { ArrowLeft, Truck, Package, MapPin, Clock, CreditCard, Phone, ShieldCheck, Store, Printer } from 'lucide-react'

const STATUS_COLOR = {
  PENDING_PAYMENT: 'bg-yellow-100 text-yellow-700',
  CONFIRMED:       'bg-blue-100   text-blue-700',
  PROCESSING: 'bg-purple-100 text-purple-700',
  SHIPPED:    'bg-indigo-100 text-indigo-700',
  DELIVERED:  'bg-green-100  text-green-700',
  CANCELLED:  'bg-red-100    text-red-700',
  REFUNDED:   'bg-gray-100   text-gray-600',
}

/* seller-allowed next statuses via the status endpoint
   NOTE: SHIPPED is NOT allowed here. The order becomes SHIPPED when its
   shipment is moved to SHIPPED on the Shipments page. Backend transition table from order-status.js:
   PENDING_PAYMENT → CONFIRMED | CANCELLED
   CONFIRMED       → PROCESSING | CANCELLED
   PROCESSING      → CANCELLED  (SHIPPED happens via the shipment)
   SHIPPED         → DELIVERED
   DELIVERED       → REFUNDED
*/
const NEXT_STATUS = {
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED:       ['PROCESSING', 'CANCELLED'],
  PROCESSING:      ['CANCELLED'],
  SHIPPED:         ['DELIVERED'],
  DELIVERED:       ['REFUNDED'],
  CANCELLED:       [],
  REFUNDED:        [],
}

function fmt(v) {
  return `₹${Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
}

// NEW: payment status badge colors
const PAYMENT_COLOR = {
  PENDING:  'bg-yellow-100 text-yellow-700',
  CAPTURED: 'bg-green-100  text-green-700',
}

const VERIFY_COLOR = {
  PENDING:      'bg-yellow-100 text-yellow-700',
  VERIFIED:     'bg-green-100  text-green-700',
  NOT_VERIFIED: 'bg-red-100    text-red-700',
}

const VERIFY_LABEL = {
  PENDING:      'Pending',
  VERIFIED:     'Verified',
  NOT_VERIFIED: 'Not Verified',
}

function SellerOrderDetails() {
  const { orderId } = useParams()
  const navigate    = useNavigate()

  const [order,       setOrder]       = useState(null)
  // Shop details, set while the print confirmation is open
  const [printProfile, setPrintProfile] = useState(null)
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState('')

  /* status update form */
  const [statusForm,    setStatusForm]    = useState({ status:'', note:'' })
  const [statusLoading, setStatusLoading] = useState(false)
  const [statusError,   setStatusError]   = useState('')
  const [statusSuccess, setStatusSuccess] = useState('')

  /* shipment form */
  const [shipForm,    setShipForm]    = useState({ carrierName:'', trackingNumber:'', trackingUrl:'' })
  const [shipLoading, setShipLoading] = useState(false)
  const [shipError,   setShipError]   = useState('')
  const [shipSuccess, setShipSuccess] = useState('')
  const [showShipForm,setShowShipForm]= useState(false)

  /* customer & reseller contact + customer verification */
  const [customerContact, setCustomerContact] = useState(null)
  const [resellerContact, setResellerContact] = useState(null)
  const [verifyStatus,    setVerifyStatus]    = useState('VERIFIED')
  const [verifyNote,      setVerifyNote]      = useState('')
  const [verifyLoading,   setVerifyLoading]   = useState(false)
  const [verifyError,     setVerifyError]     = useState('')
  const [verifySuccess,   setVerifySuccess]   = useState('')

  useEffect(() => { fetchOrder() }, [orderId])

  const fetchOrder = () => {
    setLoading(true)
    Promise.allSettled([
      sellerService.getOrder(orderId),
      sellerService.getCustomerContact(orderId),
      sellerService.getResellerContact(orderId),
    ])
      .then(([orderRes, custRes, resRes]) => {
        if (orderRes.status === 'fulfilled') {
          setOrder(orderRes.value?.data || null)
        } else {
          setError(orderRes.reason?.message || 'Could not load order')
        }
        if (custRes.status === 'fulfilled') {
          const contact = custRes.value?.data || null
          setCustomerContact(contact)
          if (contact?.verification?.status) {
            setVerifyStatus(contact.verification.status)
          }
          setVerifyNote(contact?.verification?.note || '')
        }
        if (resRes.status === 'fulfilled') {
          setResellerContact(resRes.value?.data || null)
        }
      })
      .finally(() => setLoading(false))
  }

  const handleVerificationUpdate = async e => {
    e.preventDefault()
    setVerifyLoading(true)
    setVerifyError('')
    setVerifySuccess('')
    try {
      const payload = { status: verifyStatus }
      if (verifyNote.trim()) payload.note = verifyNote.trim()
      const res = await sellerService.updateCustomerVerification(orderId, payload)
      const updatedVerification = res?.data?.verification
      if (updatedVerification) {
        setCustomerContact(prev => (prev ? { ...prev, verification: updatedVerification } : prev))
      }
      setVerifySuccess('Customer verification updated.')
    } catch (err) {
      setVerifyError(err.message || 'Could not update verification')
    } finally {
      setVerifyLoading(false)
    }
  }

  const handleStatusUpdate = async e => {
    e.preventDefault()
    setStatusLoading(true); setStatusError(''); setStatusSuccess('')
    try {
      const payload = { status: statusForm.status }
      if (statusForm.note) payload.note = statusForm.note
      await sellerService.updateOrderStatus(orderId, payload)
      // Reload: delivering an order also updates its shipment
      fetchOrder()
      setStatusForm({ status:'', note:'' })
      setStatusSuccess('Order status updated successfully.')
    } catch (err) {
      setStatusError(err.message)
    } finally {
      setStatusLoading(false)
    }
  }

  const handleCreateShipment = async e => {
    e.preventDefault()
    setShipLoading(true); setShipError(''); setShipSuccess('')
    try {
      const payload = { carrierName: shipForm.carrierName, trackingNumber: shipForm.trackingNumber }
      if (shipForm.trackingUrl) payload.trackingUrl = shipForm.trackingUrl
      const res = await sellerService.createOrderShipment(orderId, payload)
      setShipSuccess(`Shipment created! Tracking: ${res?.data?.trackingNumber}`)
      setShowShipForm(false)
      fetchOrder()
    } catch (err) {
      setShipError(err.message)
    } finally {
      setShipLoading(false)
    }
  }

  /* ── loading / error ── */
  if (loading) return (
    <div className="flex items-center justify-center min-h-[200px]">
      <div className="w-7 h-7 border-4 border-[#2864F0] border-t-transparent rounded-full animate-spin" />
    </div>
  )
  if (error)  return <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-600">{error}</div>
  if (!order) return null

  // The backend rejects DELIVERED for a shipment that was returned to origin
  const isReturnedToOrigin = order.shipment?.status === 'RETURN_TO_ORIGIN'
  const nextStatuses = (NEXT_STATUS[order.status] || [])
    .filter(s => !(s === 'DELIVERED' && isReturnedToOrigin))
  const canShip      = ['CONFIRMED', 'PROCESSING'].includes(order.status) && !order.shipment
  // NEW: address fields come directly on the parent order
  const parent       = order.order
  const hasAddr      = Boolean(parent?.deliveryAddressLine1)
  // NEW: payment of the parent order (undefined for old orders)
  const payment      = parent?.payments?.[0]

  const openPrint = async () => {
    try {
      const profileRes = await sellerService.getMyProfile()
      setPrintProfile(profileRes?.data || {})
    } catch (e) {
      console.error('Print failed', e)
      alert(e.message || 'Could not load your shop details for printing.')
    }
  }

  const handlePrint = (senderId) => {
    try {
      printSlips([order], printProfile, senderId)
    } catch (e) {
      console.error('Print failed', e)
      alert(e.message || 'Could not print the label.')
    } finally {
      setPrintProfile(null)
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      {printProfile && (
        <PrintLabelsModal
          rows={[{ id: order.id, number: parent?.orderNumber || `#${order.id.slice(-8).toUpperCase()}`, name: parent?.deliveryName }]}
          chooseSender={isQCartShop(printProfile)}
          onCancel={() => setPrintProfile(null)}
          onConfirm={handlePrint}
        />
      )}

      {/* Header */}
      <div className="flex items-start gap-3">
        <button onClick={() => navigate('/seller/orders')} className="text-[#52647D] hover:text-[#2864F0] p-1 rounded-lg hover:bg-blue-50 mt-0.5">
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-[#101A30]">Order #{order.id.slice(-8).toUpperCase()}</h2>
          <p className="text-xs text-[#52647D] mt-0.5">
            Placed {new Date(order.createdAt).toLocaleString('en-IN')}
          </p>
        </div>
        <button
          type="button"
          onClick={openPrint}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-300 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition"
          title="Print India Post slip"
        >
          <Printer size={14} /> Print Slip
        </button>
        <span className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 ${STATUS_COLOR[order.status]||'bg-gray-100 text-gray-600'}`}>
          {order.status}
        </span>
      </div>

      {statusSuccess && <div className="bg-green-50 border border-green-200 text-green-700 rounded-2xl p-3 text-sm">{statusSuccess}</div>}
      {shipSuccess   && <div className="bg-green-50 border border-green-200 text-green-700 rounded-2xl p-3 text-sm">{shipSuccess}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

        {/* Left: items + shipment */}
        <div className="md:col-span-2 space-y-5">

          {/* Order items */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
              <Package size={16} className="text-[#2864F0]" />
              <h3 className="font-semibold text-[#101A30]">Order Items</h3>
            </div>
            <div className="divide-y divide-gray-50">
              {(order.items || []).map(item => (
                <div key={item.id} className="px-5 py-4 flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#101A30] text-sm">{item.productName}</p>
                    {item.variantName && <p className="text-xs text-[#52647D] mt-0.5">{item.variantName}</p>}
                    <p className="text-xs text-[#52647D] mt-0.5 font-mono">SKU: {item.sku}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-[#101A30]">{fmt(item.subtotal)}</p>
                    <p className="text-xs text-[#52647D]">{item.quantity} × {fmt(item.unitPrice)}</p>
                  </div>
                </div>
              ))}
              <div className="px-5 py-4 flex items-center justify-between bg-gray-50">
                <span className="font-semibold text-[#101A30]">Order Total</span>
                <span className="text-lg font-bold text-[#2864F0]">{fmt(order.totalAmount)}</span>
              </div>
            </div>
          </div>

          {/* Shipment */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
              <Truck size={16} className="text-[#2864F0]" />
              <h3 className="font-semibold text-[#101A30]">Shipment</h3>
            </div>
            <div className="px-5 py-4">
              {order.shipment ? (
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><p className="text-xs text-[#52647D] font-semibold mb-1">Carrier</p><p className="text-[#101A30]">{order.shipment.carrierName}</p></div>
                  <div><p className="text-xs text-[#52647D] font-semibold mb-1">Tracking No.</p><p className="font-mono text-[#101A30]">{order.shipment.trackingNumber}</p></div>
                  <div>
                    <p className="text-xs text-[#52647D] font-semibold mb-1">Status</p>
                    <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-700">{order.shipment.status}</span>
                  </div>
                  {order.shipment.trackingUrl && (
                    <div>
                      <p className="text-xs text-[#52647D] font-semibold mb-1">Track Online</p>
                      <a href={order.shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-[#2864F0] hover:underline">
                        Track Package →
                      </a>
                    </div>
                  )}
                </div>
              ) : canShip ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#52647D]">Order is in {order.status}. Add tracking details to create a shipment (it starts as Ready to Ship; update it to Shipped from Shipments after packing).</p>
                  {!showShipForm ? (
                    <button onClick={() => setShowShipForm(true)}
                      className="flex items-center gap-2 bg-[#2864F0] text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[#2878C8]">
                      <Truck size={14} /> Create Shipment
                    </button>
                  ) : (
                    <form onSubmit={handleCreateShipment} className="space-y-3">
                      {shipError && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">{shipError}</p>}
                      <div>
                        <label className="block text-xs font-semibold text-[#101A30] mb-1">Carrier Name <span className="text-red-500">*</span></label>
                        <input type="text" value={shipForm.carrierName} onChange={e => setShipForm(f=>({...f,carrierName:e.target.value}))}
                          required minLength={2} maxLength={100} placeholder="e.g. Delhivery, Bluedart"
                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#2864F0]" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#101A30] mb-1">Tracking Number <span className="text-red-500">*</span></label>
                        <input type="text" value={shipForm.trackingNumber} onChange={e => setShipForm(f=>({...f,trackingNumber:e.target.value}))}
                          required minLength={2} maxLength={100} placeholder="e.g. DEL1234567890"
                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#2864F0]" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#101A30] mb-1">Tracking URL (optional)</label>
                        <input type="url" value={shipForm.trackingUrl} onChange={e => setShipForm(f=>({...f,trackingUrl:e.target.value}))}
                          placeholder="https://…"
                          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#2864F0]" />
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" disabled={shipLoading}
                          className="bg-[#2864F0] text-white px-4 py-2 rounded-xl text-xs font-semibold hover:bg-[#2878C8] disabled:opacity-60">
                          {shipLoading ? 'Creating…' : 'Create Shipment'}
                        </button>
                        <button type="button" onClick={() => setShowShipForm(false)}
                          className="border border-gray-200 text-[#101A30] px-4 py-2 rounded-xl text-xs font-semibold hover:bg-gray-50">
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[#52647D]">
                  {['DELIVERED','CANCELLED'].includes(order.status)
                    ? 'No shipment data.'
                    : 'Shipment can be created once the order is confirmed.'}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: address + payment + status update + history */}
        <div className="space-y-5">

          {/* Delivery address & Buyer details */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
              <MapPin size={16} className="text-[#2864F0]" />
              <h3 className="font-semibold text-[#101A30]">Customer &amp; Delivery Address</h3>
            </div>
            {/* NEW: reads the delivery* fields of the parent order + direct WhatsApp link */}
            <div className="px-5 py-4 text-sm space-y-1">
              {hasAddr ? (
                <>
                  <p className="font-semibold text-[#101A30]">{parent.deliveryName}</p>
                  <p className="text-[#52647D]">{parent.deliveryAddressLine1}</p>
                  {parent.deliveryAddressLine2 && <p className="text-[#52647D]">{parent.deliveryAddressLine2}</p>}
                  <p className="text-[#52647D]">
                    {[parent.deliveryCity, parent.deliveryState, parent.deliveryPostalCode].filter(Boolean).join(', ')}
                  </p>
                  {parent.deliveryCountry && <p className="text-[#52647D]">{parent.deliveryCountry}</p>}
                  {parent.deliveryPhone && (
                    <a href={`tel:${parent.deliveryPhone}`} className="inline-flex items-center gap-1.5 text-xs text-[#2864F0] hover:underline pt-1">
                      <Phone size={12} /> {parent.deliveryPhone}
                    </a>
                  )}
                  {(() => {
                    const custWaHref =
                      customerContact?.whatsappLink ||
                      buildWhatsAppLink(
                        parent.deliveryPhone,
                        buildOrderWhatsAppMessage({
                          greeting: parent.deliveryName ? `Hello ${parent.deliveryName},` : 'Hello,',
                          orderNumber: parent.orderNumber,
                          items: order.items,
                          address: {
                            name: parent.deliveryName,
                            line1: parent.deliveryAddressLine1,
                            line2: parent.deliveryAddressLine2,
                            city: parent.deliveryCity,
                            state: parent.deliveryState,
                            postalCode: parent.deliveryPostalCode,
                            country: parent.deliveryCountry,
                            phone: parent.deliveryPhone,
                          },
                          payment,
                          shippingCharge: parent.shippingCharge,
                          totalAmount: parent.totalAmount ?? order.totalAmount,
                          askConfirmation: true,
                        })
                      )
                    const custCallHref =
                      customerContact?.callLink ||
                      buildCallLink(customerContact?.phone || parent.deliveryPhone)
                    if (!custWaHref && !custCallHref) return null
                    return (
                      <div className="pt-3 flex items-center gap-2">
                        {custWaHref && (
                          <WhatsAppButton
                            href={custWaHref}
                            label="WhatsApp"
                            size="sm"
                            className="flex-1 whitespace-nowrap"
                          />
                        )}
                        {custCallHref && (
                          <CallButton
                            href={custCallHref}
                            label="Call"
                            size="sm"
                            title="Call Customer"
                            className="flex-1 whitespace-nowrap"
                          />
                        )}
                      </div>
                    )
                  })()}
                </>
              ) : (
                <p className="text-[#52647D]">No address info available.</p>
              )}
            </div>
          </div>

          {/* Customer Verification */}
          {customerContact && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
              <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={16} className="text-[#2864F0]" />
                  <h3 className="font-semibold text-[#101A30]">Customer Verification</h3>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${VERIFY_COLOR[customerContact.verification?.status] || 'bg-gray-100 text-gray-600'}`}>
                  {VERIFY_LABEL[customerContact.verification?.status] || customerContact.verification?.status || 'Pending'}
                </span>
              </div>
              <div className="px-5 py-4 space-y-3 text-sm">
                {customerContact.verification?.verifiedAt && (
                  <p className="text-[11px] text-[#52647D]">
                    Updated {new Date(customerContact.verification.verifiedAt).toLocaleString('en-IN')}
                  </p>
                )}

                <form onSubmit={handleVerificationUpdate} className="space-y-2.5">
                  {verifyError && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">{verifyError}</p>}
                  {verifySuccess && <p className="text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg p-2">{verifySuccess}</p>}
                  <div>
                    <label className="block text-xs font-semibold text-[#101A30] mb-1">Verification Status</label>
                    <select
                      value={verifyStatus}
                      onChange={e => setVerifyStatus(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs bg-white outline-none focus:border-[#2864F0]"
                    >
                      <option value="VERIFIED">Verified</option>
                      <option value="NOT_VERIFIED">Not Verified</option>
                      <option value="PENDING">Pending</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#101A30] mb-1">Note (optional)</label>
                    <textarea
                      value={verifyNote}
                      onChange={e => setVerifyNote(e.target.value)}
                      rows={2}
                      maxLength={500}
                      placeholder="e.g. Called and confirmed order"
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-[#2864F0] resize-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={verifyLoading}
                    className="w-full bg-[#2864F0] text-white py-2 rounded-xl text-xs font-semibold hover:bg-[#2878C8] disabled:opacity-60"
                  >
                    {verifyLoading ? 'Saving…' : 'Save Verification'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Reseller Contact (shown only if this order came from a reseller) */}
          {resellerContact?.hasReseller && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
                <Store size={16} className="text-purple-600" />
                <h3 className="font-semibold text-[#101A30]">Reseller Contact</h3>
              </div>
              <div className="px-5 py-4 space-y-3 text-sm">
                {resellerContact.phone ? (
                  <>
                    <a href={`tel:${resellerContact.phone}`} className="inline-flex items-center gap-1.5 text-xs text-[#2864F0] hover:underline">
                      <Phone size={12} /> {resellerContact.phone}
                    </a>
                    {(() => {
                      const resCallHref =
                        resellerContact.callLink || buildCallLink(resellerContact.phone)
                      if (!resellerContact.whatsappLink && !resCallHref) return null
                      return (
                        <div className="flex items-center gap-2">
                          {resellerContact.whatsappLink && (
                            <WhatsAppButton
                              href={resellerContact.whatsappLink}
                              label="WhatsApp"
                              size="sm"
                              className="flex-1 whitespace-nowrap"
                            />
                          )}
                          {resCallHref && (
                            <CallButton
                              href={resCallHref}
                              label="Call"
                              size="sm"
                              title="Call Reseller"
                              className="flex-1 whitespace-nowrap"
                            />
                          )}
                        </div>
                      )
                    })()}
                  </>
                ) : (
                  <p className="text-xs text-[#52647D]">Reseller has not added a phone number.</p>
                )}
              </div>
            </div>
          )}

          {/* NEW: Payment card (read-only, no COD collect for sellers) */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
              <CreditCard size={16} className="text-[#2864F0]" />
              <h3 className="font-semibold text-[#101A30]">Payment</h3>
            </div>
            <div className="px-5 py-4 text-sm">
              {payment ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#101A30]">
                      {payment.method === 'COD' ? 'Cash on Delivery' : payment.method === 'ONLINE' ? 'Online payment' : payment.method}
                    </p>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${PAYMENT_COLOR[payment.status]||'bg-gray-100 text-gray-600'}`}>
                      {payment.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#52647D] mt-1">Order amount: {fmt(payment.amount)}</p>
                </>
              ) : (
                <p className="text-[#52647D]">No payment info.</p>
              )}
            </div>
          </div>

          {/* Update status */}
          {nextStatuses.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
                <Clock size={16} className="text-[#2864F0]" />
                <h3 className="font-semibold text-[#101A30]">Update Status</h3>
              </div>
              <div className="px-5 py-4">
                {statusError && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2 mb-3">{statusError}</p>}
                <form onSubmit={handleStatusUpdate} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#101A30] mb-1">New Status</label>
                    <select value={statusForm.status} onChange={e => setStatusForm(f=>({...f,status:e.target.value}))} required
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]">
                      <option value="">Select status</option>
                      {nextStatuses.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#101A30] mb-1">Note (optional)</label>
                    <textarea value={statusForm.note} onChange={e => setStatusForm(f=>({...f,note:e.target.value}))}
                      rows={2} maxLength={500} placeholder="Add a note…"
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#2864F0] resize-none" />
                  </div>
                  <button type="submit" disabled={statusLoading || !statusForm.status}
                    className="w-full bg-[#2864F0] text-white py-2 rounded-xl text-sm font-semibold hover:bg-[#2878C8] disabled:opacity-60">
                    {statusLoading ? 'Updating…' : 'Update Status'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Status history */}
          {order.statusHistory?.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-semibold text-[#101A30]">Status History</h3>
              </div>
              <div className="px-5 py-4 space-y-3">
                {order.statusHistory.map((h, i) => (
                  <div key={h.id || i} className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#2864F0] mt-1.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-[#101A30]">
                        {h.fromStatus ? `${h.fromStatus} → ` : ''}{h.toStatus || h.newStatus}
                      </p>
                      {(h.note || h.reason) && <p className="text-xs text-[#52647D]">{h.note || h.reason}</p>}
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        {new Date(h.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default SellerOrderDetails