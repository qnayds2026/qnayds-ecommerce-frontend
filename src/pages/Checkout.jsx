import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../services/api'
import { formatPrice } from '../services/reseller/resellingStatus'
import { useDispatch, useSelector } from 'react-redux'
import { clearCart } from '../store/cartSlice'
import { CheckoutSkeleton } from '../components/Skeleton'
import { loadRazorpayScript, openRazorpayCheckout } from '../utils/razorpay'

// ─── helpers ────────────────────────────────────────────────────────────────

const emptyForm = {
  recipientName: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
}

const emptyRecipient = {
  name: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
}

function inputCls(err) {
  return `w-full bg-[#F0F0F8] px-4 py-3 rounded-lg outline-none text-sm text-[#101A30] border ${
    err ? 'border-red-400' : 'border-transparent focus:border-[#2864F0]'
  }`
}

const BASE = inputCls(false)

// Validate a 10-digit Indian mobile number
function isValidPhone(v) {
  return /^[6-9]\d{9}$/.test(v.trim())
}

// Validate a 6-digit PIN code
function isValidPin(v) {
  return /^\d{6}$/.test(v.trim())
}

// ─── Reselling price preview ─────────────────────────────────────────────────

function ResellingPreview({ items, margins, shippingCharge }) {
  const productTotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  )
  const marginTotal = items.reduce((sum, item) => {
    const m = parseFloat(margins[item.variant?.id] || '0') || 0
    return sum + m * item.quantity
  }, 0)
  const shipping = Number(shippingCharge || 0)
  const customerTotal = productTotal + shipping + marginTotal

  const row = 'flex justify-between text-sm py-1.5'
  return (
    <div className="mt-4 border border-purple-100 rounded-lg bg-purple-50/40 p-4 space-y-0.5">
      <p className="text-xs font-semibold text-purple-700 mb-2 uppercase tracking-wide">
        Reselling price preview
      </p>
      <div className={row}>
        <span className="text-[#52647D]">Product price</span>
        <span className="font-medium text-[#101A30]">{formatPrice(productTotal)}</span>
      </div>
      <div className={row}>
        <span className="text-[#52647D]">Shipping charge</span>
        <span className="font-medium text-[#101A30]">{formatPrice(shipping)}</span>
      </div>
      <div className={row}>
        <span className="text-[#52647D]">Your margin</span>
        <span className="font-medium text-purple-700">+ {formatPrice(marginTotal)}</span>
      </div>
      <div className="flex justify-between pt-2 border-t border-purple-200 mt-1">
        <span className="font-semibold text-[#101A30]">Customer pays</span>
        <span className="font-bold text-[#101A30] text-base">{formatPrice(customerTotal)}</span>
      </div>
      <p className="text-[11px] text-[#52647D] mt-1">
        You earn{' '}
        <span className="font-semibold text-purple-700">{formatPrice(marginTotal)}</span> after
        successful delivery and settlement by QNAYDS.
      </p>
    </div>
  )
}

// ─── Main checkout page ───────────────────────────────────────────────────────

function Checkout() {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const reduxCart = useSelector((state) => state.cart)

  // Cart + addresses
  const [cart, setCart] = useState(null)
  const [addresses, setAddresses] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)

  // Loading / error
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')

  // Payment
  const [paymentMethod, setPaymentMethod] = useState('COD')

  // ── Reselling state ──────────────────────────────────────────────────────
  const [isReselling, setIsReselling] = useState(false)
  // null = not yet checked, 'APPROVED' | 'PENDING' | 'SUSPENDED' | 'none'
  const [resellerStatus, setResellerStatus] = useState(null)
  const [resellerError, setResellerError] = useState('')
  // margins: { [variantId]: "50.00" }
  const [margins, setMargins] = useState({})
  // marginErrors: { [variantId]: "error message" }
  const [marginErrors, setMarginErrors] = useState({})
  // shipping charge from backend (fetched via /reseller/margin/quote or env default)
  const [shippingCharge, setShippingCharge] = useState(0)
  // recipient (end customer) delivery address
  const [recipient, setRecipient] = useState(emptyRecipient)
  const [recipientErrors, setRecipientErrors] = useState({})
  // share code (optional)
  const [shareCode, setShareCode] = useState('')

  // debounce quote calls
  const quoteTimer = useRef(null)

  // ── Load cart + addresses ────────────────────────────────────────────────
  useEffect(() => {
    if (!sessionStorage.getItem('accessToken')) {
      navigate('/login')
      return
    }

    async function load() {
      try {
        const hasFreshCart =
          reduxCart?.data &&
          reduxCart.lastFetchedAt &&
          Date.now() - reduxCart.lastFetchedAt < 3000

        const [cartRes, addrRes] = await Promise.all([
          hasFreshCart ? Promise.resolve({ data: reduxCart.data }) : apiRequest('/cart'),
          apiRequest('/addresses'),
        ])
        setCart(cartRes.data)
        const list = addrRes.data || []
        setAddresses(list)
        const def = list.find((a) => a.isDefault) || list[0]
        if (def) setSelectedId(def.id)
        else setShowForm(true)
      } catch (err) {
        setError(err.message || 'Could not load checkout')
      } finally {
        setLoading(false)
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate])

  // ── Quote: fetch shipping charge when first item margin is entered ────────
  useEffect(() => {
    if (!isReselling) return
    const items = cart?.items || []
    if (items.length === 0) return

    // Find the first item with a valid margin + variantId to quote with
    const first = items.find(
      (item) =>
        item.variant?.id &&
        parseFloat(margins[item.variant.id] || '0') > 0
    )
    if (!first) return

    clearTimeout(quoteTimer.current)
    quoteTimer.current = setTimeout(async () => {
      try {
        const res = await apiRequest('/reseller/margin/quote', {
          method: 'POST',
          body: JSON.stringify({
            variantId: first.variant.id,
            quantity: first.quantity,
            margin: (parseFloat(margins[first.variant.id]) || 0).toFixed(2),
          }),
        })
        // The quote response includes shippingCharge
        if (res?.data?.shippingCharge != null) {
          setShippingCharge(Number(res.data.shippingCharge))
        }
      } catch {
        // Quote failure is non-blocking; keep existing shippingCharge
      }
    }, 600)

    return () => clearTimeout(quoteTimer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [margins, isReselling])

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleToggleReselling = (value) => {
  setResellerError('')
  setIsReselling(value)
}
   
  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleRecipientChange = (e) => {
    const { name, value } = e.target
    setRecipient((prev) => ({ ...prev, [name]: value }))
    setRecipientErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const handleMarginChange = (variantId, value) => {
    // Allow only digits and up to 2 decimal places
    if (value !== '' && !/^\d*\.?\d{0,2}$/.test(value)) return
    setMargins((prev) => ({ ...prev, [variantId]: value }))
    setMarginErrors((prev) => ({ ...prev, [variantId]: '' }))
  }

  const handleSaveAddress = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const body = { ...form, country: 'India' }
      if (!body.addressLine2) delete body.addressLine2
      const res = await apiRequest('/addresses', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      const created = res.data
      setAddresses((prev) => [...prev, created])
      setSelectedId(created.id)
      setForm(emptyForm)
      setShowForm(false)
    } catch (err) {
      setError(err.message || 'Could not save address')
    } finally {
      setSaving(false)
    }
  }

  // ── Validate reselling fields before placing ──────────────────────────────
  function validateReselling(items) {
    let valid = true
    const newMarginErrors = {}
    const newRecipientErrors = {}

    // Margins
    for (const item of items) {
      const vid = item.variant?.id
      if (!vid) continue
      const raw = margins[vid] || ''
      const val = parseFloat(raw)
      if (!raw || isNaN(val) || val < 0) {
        newMarginErrors[vid] = 'Enter a margin (₹0 or more)'
        valid = false
      }
    }

    // Recipient
    if (!recipient.name.trim() || recipient.name.trim().length < 2) {
      newRecipientErrors.name = 'Full name is required (min 2 chars)'
      valid = false
    }
    if (!isValidPhone(recipient.phone)) {
      newRecipientErrors.phone = 'Enter a valid 10-digit mobile number'
      valid = false
    }
    if (!recipient.addressLine1.trim() || recipient.addressLine1.trim().length < 5) {
      newRecipientErrors.addressLine1 = 'Address line 1 is required (min 5 chars)'
      valid = false
    }
    if (!recipient.city.trim() || recipient.city.trim().length < 2) {
      newRecipientErrors.city = 'City is required'
      valid = false
    }
    if (!recipient.state.trim() || recipient.state.trim().length < 2) {
      newRecipientErrors.state = 'State is required'
      valid = false
    }
    if (!isValidPin(recipient.postalCode)) {
      newRecipientErrors.postalCode = 'Enter a valid 6-digit PIN code'
      valid = false
    }

    setMarginErrors(newMarginErrors)
    setRecipientErrors(newRecipientErrors)
    return valid
  }

  // ── Razorpay launch helper ─────────────────────────────────────────────────
  const launchOnlinePayment = (order, payment, prefill) => {
    if (!order?.id) {
      dispatch(clearCart())
      setPlacing(false)
      navigate('/orders')
      return
    }

    if (!payment?.gatewayOrderId || !payment?.keyId) {
      dispatch(clearCart())
      setPlacing(false)
      navigate(`/orders/${order.id}`, {
        state:
          order.status === 'PENDING_PAYMENT'
            ? { paymentError: 'Online payment could not be started. Please pay from your order page.' }
            : { paymentMessage: 'Order placed successfully.' },
      })
      return
    }

    // Order is already saved in DB (and cart emptied server-side for normal checkout)
    dispatch(clearCart())

    openRazorpayCheckout({
      payment,
      order,
      prefill,
      onSuccess: (verified) => {
        setPlacing(false)
        navigate(`/orders/${order.id}`, {
          state: {
            paymentMessage:
              verified?.status === 'CAPTURED' || verified?.status === 'AUTHORIZED'
                ? 'Payment successful! Your order is confirmed.'
                : 'Payment submitted. We are confirming your payment status.',
          },
        })
      },
      onFailure: (msg) => {
        setPlacing(false)
        navigate(`/orders/${order.id}`, {
          state: { paymentError: msg },
        })
      },
      onDismiss: () => {
        setPlacing(false)
        navigate(`/orders/${order.id}`, {
          state: {
            paymentError: 'Payment was not completed. You can pay now from your order page.',
          },
        })
      },
    })
  }

  // ── Place order ────────────────────────────────────────────────────────────
 const handlePlaceOrder = async () => {
  setError('')
  const items = cart?.items || []

  if (isReselling) {
    if (!validateReselling(items)) return
    setPlacing(true)
    try {
      if (paymentMethod === 'ONLINE') {
        const loaded = await loadRazorpayScript()
        if (!loaded) {
          setError('Could not load Razorpay payment gateway. Check your internet connection and try again.')
          setPlacing(false)
          return
        }
      }

      const orderItems = items.map((item) => ({
        variantId: item.variant.id,
        quantity: item.quantity,
        margin: (parseFloat(margins[item.variant.id]) || 0).toFixed(2),
      }))

      const customer = {
        name: recipient.name.trim(),
        phone: recipient.phone.trim(),
        addressLine1: recipient.addressLine1.trim(),
        ...(recipient.addressLine2.trim()
          ? { addressLine2: recipient.addressLine2.trim() }
          : {}),
        city: recipient.city.trim(),
        state: recipient.state.trim(),
        postalCode: recipient.postalCode.trim(),
      }

      const body = {
        items: orderItems,
        customer,
        paymentMethod,
        ...(shareCode.trim() ? { shareCode: shareCode.trim() } : {}),
      }

      const res = await apiRequest('/reseller/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify(body),
      })

      if (paymentMethod === 'ONLINE') {
        launchOnlinePayment(res?.data?.order, res?.data?.payment, {
          name: customer.name,
          contact: customer.phone,
        })
        return
      }

      dispatch(clearCart())
      setPlacing(false)
      navigate('/orders')
    } catch (err) {
      setError(err.message || 'Could not place reselling order')
      setPlacing(false)
    }
  } else {
    if (!selectedId) {
      setError('Please select a delivery address.')
      return
    }
    setPlacing(true)
    try {
      if (paymentMethod === 'ONLINE') {
        const loaded = await loadRazorpayScript()
        if (!loaded) {
          setError('Could not load Razorpay payment gateway. Check your internet connection and try again.')
          setPlacing(false)
          return
        }
      }

      const res = await apiRequest('/checkout', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ addressId: selectedId, paymentMethod }),
      })

      if (paymentMethod === 'ONLINE') {
        const addr = addresses.find((a) => a.id === selectedId)
        launchOnlinePayment(res?.data?.order, res?.data?.payment, {
          name: addr?.recipientName,
          contact: addr?.phone,
        })
        return
      }

      dispatch(clearCart())
      setPlacing(false)
      navigate('/orders')
    } catch (err) {
      setError(err.message || 'Could not place order')
      setPlacing(false)
    }
  }
}
  // ── Loading / empty states ─────────────────────────────────────────────────

  if (loading) {
    return <CheckoutSkeleton />
  }

  const items = cart?.items || []

  if (items.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 bg-[#F0F0F8] px-4 text-center">
        <div className="text-6xl">🛒</div>
        <h2 className="text-2xl font-bold text-[#101A30]">Your cart is empty</h2>
        <Link to="/" className="bg-[#2864F0] text-white px-6 py-3 rounded-lg">
          Continue Shopping
        </Link>
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="bg-[#F0F0F8] min-h-screen py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-[#101A30] mb-6">Checkout</h1>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── Left column ─────────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-5">

           

            {/* ── Reselling margin inputs ───────────────────────────────── */}
            {isReselling && (
              <div className="bg-white rounded-xl p-6">
                <h2 className="text-lg font-bold text-[#101A30] mb-1">
                  Set your reselling margin
                </h2>
                <p className="text-xs text-[#52647D] mb-4">
                  Enter the margin per unit you want to earn on each item.
                </p>

                <div className="space-y-4">
                  {items.map((item) => {
                    const vid = item.variant?.id
                    return (
                      <div
                        key={item.id}
                        className="border border-gray-100 rounded-lg p-4"
                      >
                        <div className="flex justify-between gap-3 mb-3">
                          <div className="min-w-0">
                            <p className="font-medium text-[#101A30] truncate">
                              {item.product?.name}
                            </p>
                            {item.variant?.name && (
                              <p className="text-xs text-[#52647D]">
                                {item.variant.name}
                              </p>
                            )}
                            <p className="text-sm text-[#52647D] mt-0.5">
                              {formatPrice(item.unitPrice)} × {item.quantity}
                            </p>
                          </div>
                          <p className="font-semibold text-[#101A30] shrink-0">
                            {formatPrice(item.lineTotal)}
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-[#101A30] mb-1">
                            Your margin per unit (₹)
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={margins[vid] ?? ''}
                            onChange={(e) =>
                              handleMarginChange(vid, e.target.value)
                            }
                            placeholder="e.g. 50"
                            className={`w-full max-w-xs px-4 py-2.5 rounded-lg border outline-none text-sm text-[#101A30] bg-[#F0F0F8] ${
                              marginErrors[vid]
                                ? 'border-red-400'
                                : 'border-transparent focus:border-[#2864F0]'
                            }`}
                          />
                          {marginErrors[vid] && (
                            <p className="text-xs text-red-600 mt-1">
                              {marginErrors[vid]}
                            </p>
                          )}
                          {margins[vid] &&
                            parseFloat(margins[vid]) > 0 && (
                              <p className="text-xs text-purple-700 mt-1">
                                You earn{' '}
                                <span className="font-semibold">
                                  {formatPrice(
                                    parseFloat(margins[vid]) * item.quantity
                                  )}
                                </span>{' '}
                                on this item ({item.quantity} × ₹
                                {margins[vid]})
                              </p>
                            )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Price preview */}
                <ResellingPreview
                  items={items}
                  margins={margins}
                  shippingCharge={shippingCharge}
                />

                {/* Optional share code */}
                <div className="mt-5">
                  <label className="block text-sm font-medium text-[#101A30] mb-1">
                    Share code{' '}
                    <span className="text-[#52647D] font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={shareCode}
                    onChange={(e) => setShareCode(e.target.value)}
                    maxLength={32}
                    placeholder="Enter your product share code if you have one"
                    className="w-full max-w-xs px-4 py-2.5 rounded-lg border border-transparent focus:border-[#2864F0] outline-none text-sm text-[#101A30] bg-[#F0F0F8]"
                  />
                </div>
              </div>
            )}

            {/* ── Delivery address (normal order) ──────────────────────── */}
            {!isReselling && (
              <div className="bg-white rounded-xl p-6">
                <h2 className="text-lg font-bold text-[#101A30] mb-4">
                  Delivery Address
                </h2>

                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`flex gap-3 border rounded-lg p-4 mb-3 cursor-pointer ${
                      selectedId === a.id
                        ? 'border-[#2864F0] bg-[#2864F0]/5'
                        : 'border-gray-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={selectedId === a.id}
                      onChange={() => setSelectedId(a.id)}
                    />
                    <div className="text-sm text-[#52647D]">
                      <p className="font-semibold text-[#101A30]">
                        {a.recipientName} · {a.phone}
                      </p>
                      <p>
                        {a.addressLine1}
                        {a.addressLine2 ? `, ${a.addressLine2}` : ''}
                      </p>
                      <p>
                        {a.city}, {a.state} - {a.postalCode}
                      </p>
                    </div>
                  </label>
                ))}

                {!showForm && (
                  <button
                    onClick={() => setShowForm(true)}
                    className="text-[#2864F0] font-semibold text-sm"
                  >
                    + Add new address
                  </button>
                )}

                {showForm && (
                  <form onSubmit={handleSaveAddress} className="mt-2 space-y-3">
                    <input name="recipientName" value={form.recipientName} onChange={handleChange} placeholder="Full name" required className={BASE} />
                    <input name="phone" value={form.phone} onChange={handleChange} placeholder="10-digit mobile number" required className={BASE} />
                    <input name="addressLine1" value={form.addressLine1} onChange={handleChange} placeholder="Address line 1" required className={BASE} />
                    <input name="addressLine2" value={form.addressLine2} onChange={handleChange} placeholder="Address line 2 (optional)" className={BASE} />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input name="city" value={form.city} onChange={handleChange} placeholder="City" required className={BASE} />
                      <input name="state" value={form.state} onChange={handleChange} placeholder="State" required className={BASE} />
                      <input name="postalCode" value={form.postalCode} onChange={handleChange} placeholder="PIN code" required className={BASE} />
                    </div>
                    <div className="flex gap-3">
                      <button type="submit" disabled={saving} className="bg-[#2864F0] text-white px-6 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50">
                        {saving ? 'Saving...' : 'Save Address'}
                      </button>
                      {addresses.length > 0 && (
                        <button type="button" onClick={() => setShowForm(false)} className="px-6 py-2.5 rounded-lg text-sm border border-gray-300 text-[#101A30]">
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* ── Recipient address (reselling order) ──────────────────── */}
            {isReselling && (
              <div className="bg-white rounded-xl p-6">
                <h2 className="text-lg font-bold text-[#101A30] mb-1">
                  Recipient / Customer Delivery Address
                </h2>
                <p className="text-xs text-[#52647D] mb-4">
                  Enter your customer's delivery address. This is where QNAYDS
                  will ship the order. This address is stored against the order
                  and shown in your order history.
                </p>

                <div className="space-y-3">
                  <div>
                    <input
                      name="name"
                      value={recipient.name}
                      onChange={handleRecipientChange}
                      placeholder="Recipient full name"
                      className={inputCls(recipientErrors.name)}
                    />
                    {recipientErrors.name && (
                      <p className="text-xs text-red-600 mt-1">{recipientErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <input
                      name="phone"
                      value={recipient.phone}
                      onChange={handleRecipientChange}
                      placeholder="Recipient 10-digit mobile number"
                      className={inputCls(recipientErrors.phone)}
                    />
                    {recipientErrors.phone && (
                      <p className="text-xs text-red-600 mt-1">{recipientErrors.phone}</p>
                    )}
                  </div>

                  <div>
                    <input
                      name="addressLine1"
                      value={recipient.addressLine1}
                      onChange={handleRecipientChange}
                      placeholder="Address line 1"
                      className={inputCls(recipientErrors.addressLine1)}
                    />
                    {recipientErrors.addressLine1 && (
                      <p className="text-xs text-red-600 mt-1">{recipientErrors.addressLine1}</p>
                    )}
                  </div>

                  <input
                    name="addressLine2"
                    value={recipient.addressLine2}
                    onChange={handleRecipientChange}
                    placeholder="Address line 2 (optional)"
                    className={inputCls(false)}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <input
                        name="city"
                        value={recipient.city}
                        onChange={handleRecipientChange}
                        placeholder="City"
                        className={inputCls(recipientErrors.city)}
                      />
                      {recipientErrors.city && (
                        <p className="text-xs text-red-600 mt-1">{recipientErrors.city}</p>
                      )}
                    </div>
                    <div>
                      <input
                        name="state"
                        value={recipient.state}
                        onChange={handleRecipientChange}
                        placeholder="State"
                        className={inputCls(recipientErrors.state)}
                      />
                      {recipientErrors.state && (
                        <p className="text-xs text-red-600 mt-1">{recipientErrors.state}</p>
                      )}
                    </div>
                    <div>
                      <input
                        name="postalCode"
                        value={recipient.postalCode}
                        onChange={handleRecipientChange}
                        placeholder="PIN code"
                        className={inputCls(recipientErrors.postalCode)}
                      />
                      {recipientErrors.postalCode && (
                        <p className="text-xs text-red-600 mt-1">{recipientErrors.postalCode}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* ── Right column: order summary + payment + place order ──────── */}
          <div className="bg-white rounded-xl p-6 h-fit">
            <h2 className="text-lg font-bold text-[#101A30] mb-4">
              Order Summary
            </h2>

            {items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm text-[#52647D] mb-2">
                <span className="truncate pr-2">
                  {item.product?.name} × {item.quantity}
                </span>
                <span>{formatPrice(item.lineTotal)}</span>
              </div>
            ))}

            <div className="border-t mt-3 pt-3 flex justify-between font-bold text-[#101A30]">
              <span>Subtotal</span>
              <span>{formatPrice(cart.subtotal)}</span>
            </div>

            {/* Reselling margin summary in sidebar */}
            {isReselling && (() => {
              const marginTotal = items.reduce((sum, item) => {
                const m = parseFloat(margins[item.variant?.id] || '0') || 0
                return sum + m * item.quantity
              }, 0)
              const customerTotal = cart.subtotal + Number(shippingCharge) + marginTotal
              return (
                <>
                  <div className="mt-2 flex justify-between text-sm">
                    <span className="text-[#52647D]">Shipping</span>
                    <span className="text-[#101A30]">{formatPrice(shippingCharge)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#52647D]">Your margin</span>
                    <span className="text-purple-700 font-medium">+{formatPrice(marginTotal)}</span>
                  </div>
                  <div className="border-t mt-2 pt-2 flex justify-between font-bold text-[#101A30]">
                    <span>Customer pays</span>
                    <span>{formatPrice(customerTotal)}</span>
                  </div>
                </>
              )
            })()}

            {/* Payment method */}
            <div className="mt-5">
              <h3 className="text-sm font-bold text-[#101A30] mb-2">Payment Method</h3>

              <label
                className={`flex items-center gap-3 border rounded-lg p-3 mb-2 cursor-pointer ${
                  paymentMethod === 'COD'
                    ? 'border-[#2864F0] bg-[#2864F0]/5'
                    : 'border-gray-200'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                />
                <span className="text-sm text-[#101A30]">Cash on Delivery</span>
              </label>

                            <label
                className={`flex items-center gap-3 border rounded-lg p-3 cursor-pointer ${
                  paymentMethod === 'ONLINE'
                    ? 'border-[#2864F0] bg-[#2864F0]/5'
                    : 'border-gray-200'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'ONLINE'}
                  onChange={() => setPaymentMethod('ONLINE')}
                />
                <span className="text-sm text-[#101A30]">
                  Online payment (UPI / Card / Netbanking)
                </span>
              </label>
            </div>

            {/* Reselling toggle */}
<div className="mt-5">
  <h3 className="text-sm font-bold text-[#101A30] mb-2">
    Reselling this order?
  </h3>
  <div className="flex gap-3">
    {[
      { value: true, label: 'Yes' },
      { value: false, label: 'No' },
    ].map(({ value, label }) => (
      <button
        key={String(value)}
        type="button"
        onClick={() => handleToggleReselling(value)}
        className={`px-6 py-2 rounded-lg border text-sm font-medium transition ${
          isReselling === value
            ? 'border-[#2864F0] bg-[#2864F0]/5 text-[#2864F0]'
            : 'border-gray-200 text-[#52647D] hover:bg-[#F0F0F8]'
        }`}
      >
        {label}
      </button>
    ))}
  </div>
</div>

            {isReselling && (
              <div className="mt-4 rounded-lg bg-purple-50 border border-purple-200 px-4 py-3">
                <p className="text-xs font-semibold text-purple-700 mb-1">
                  Reselling order
                </p>
                <p className="text-xs text-[#52647D]">
                  This order will be placed on behalf of your customer. Your
                  margin is released by QNAYDS after confirmed delivery.
                </p>
              </div>
            )}

            <button
              onClick={handlePlaceOrder}
              disabled={placing || cart.hasIssues}
              className={`w-full mt-5 text-white py-3 rounded-lg font-semibold disabled:opacity-50 transition ${
                isReselling
                  ? 'bg-purple-600 hover:bg-purple-700'
                  : 'bg-[#2864F0] hover:bg-[#2878C8]'
              }`}
            >
              {placing
                ? 'Placing order...'
                : isReselling
                ? 'Place Reselling Order'
                : 'Place Order'}
            </button>

            {cart.hasIssues && (
              <p className="text-xs text-red-500 mt-2">
                Some items are unavailable. Please update your cart.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Checkout
