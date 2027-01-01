function normalizePhoneNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  if (digits.length >= 11 && digits.length <= 15) return digits
  return null
}

export function buildWhatsAppLink(phone, text = '') {
  const normalized = normalizePhoneNumber(phone)
  if (!normalized) return null
  return text
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${normalized}`
}

export function buildCallLink(phone) {
  const normalized = normalizePhoneNumber(phone)
  return normalized ? `tel:+${normalized}` : null
}

function formatINR(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatOrderItemLine(item) {
  const variant = item.variantName ? ` (${item.variantName})` : ''
  return `${item.productName}${variant} x${item.quantity}`
}

function getOrderItemPriceText(item) {
  const subtotal = item?.subtotal != null ? formatINR(item.subtotal) : null
  const unitPrice = item?.unitPrice != null ? formatINR(item.unitPrice) : null
  if (subtotal && unitPrice && Number(item.quantity) > 1) {
    return `${subtotal} (${item.quantity} × ${unitPrice})`
  }
  return subtotal || unitPrice
}

function formatAddressLines(address) {
  if (!address) return []
  const lines = []
  if (address.name) lines.push(address.name)
  if (address.line1) lines.push(address.line1)
  if (address.line2) lines.push(address.line2)
  const cityLine = [address.city, address.state, address.postalCode].filter(Boolean).join(', ')
  if (cityLine) lines.push(cityLine)
  if (address.country) lines.push(address.country)
  if (address.phone) lines.push(`Phone: ${address.phone}`)
  return lines
}

function getOrderItemImageUrl(item) {
  return item?.variant?.product?.images?.[0]?.url || null
}

export function buildOrderWhatsAppMessage({
  greeting = 'Hello,',
  orderNumber,
  customerName,
  items = [],
  address,
  payment,
  shippingCharge,
  totalAmount,
  askConfirmation = false,
} = {}) {
  const lines = [greeting]
  if (orderNumber) lines.push('', `Order ID: ${orderNumber}`)
  if (customerName) lines.push(`Customer: ${customerName}`)

  const list = Array.isArray(items) ? items.filter((i) => i?.productName) : []
  if (list.length === 1) {
    const item = list[0]
    lines.push(`Product: ${formatOrderItemLine(item)}`)
    if (item.sku) lines.push(`SKU: ${item.sku}`)
    const priceText = getOrderItemPriceText(item)
    if (priceText) lines.push(`Price: ${priceText}`)
  } else if (list.length > 1) {
    lines.push('Products:')
    for (const item of list) {
      const details = []
      const priceText = getOrderItemPriceText(item)
      if (priceText) details.push(priceText)
      if (item.sku) details.push(`SKU: ${item.sku}`)
      const suffix = details.length ? ` — ${details.join(' | ')}` : ''
      lines.push(`- ${formatOrderItemLine(item)}${suffix}`)
    }
  }

  const paymentLines = []
  if (shippingCharge != null && Number(shippingCharge) > 0) {
    const shippingText = formatINR(shippingCharge)
    if (shippingText) paymentLines.push(`Shipping Charge: ${shippingText}`)
  }

  const payableAmount = payment?.amount ?? totalAmount
  const payableText = payableAmount != null ? formatINR(payableAmount) : null
  const isCod = payment?.method === 'COD'

  if (payableText) {
    paymentLines.push(`${isCod ? 'COD Amount' : 'Total Amount'}: ${payableText}`)
  }
  if (payment?.method) {
    const methodLabel = isCod ? 'Cash on Delivery' : 'Online Payment'
    const statusLabel = payment.status ? ` (${payment.status})` : ''
    paymentLines.push(`Payment: ${methodLabel}${statusLabel}`)
  }
  if (paymentLines.length > 0) {
    lines.push('', ...paymentLines)
  }

  const addressLines = formatAddressLines(address)
  if (addressLines.length > 0) {
    lines.push('', 'Delivery Address:', ...addressLines)
  }

  const photoUrls = []
  for (const item of list) {
    const url = getOrderItemImageUrl(item)
    if (url && !photoUrls.includes(url)) {
      photoUrls.push(url)
      if (photoUrls.length >= 3) break
    }
  }
  if (photoUrls.length === 1) {
    lines.push('', `Photo: ${photoUrls[0]}`)
  } else if (photoUrls.length > 1) {
    lines.push('', 'Photos:')
    for (const url of photoUrls) {
      lines.push(url)
    }
  }

  if (askConfirmation) {
    lines.push('', 'Can I confirm your order?')
  }

  return lines.join('\n')
}
