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

function formatOrderItemLine(item) {
  const variant = item.variantName ? ` (${item.variantName})` : ''
  return `${item.productName}${variant} x${item.quantity}`
}

function getOrderItemImageUrl(item) {
  return item?.variant?.product?.images?.[0]?.url || null
}

export function buildOrderWhatsAppMessage({
  greeting = 'Hello,',
  orderNumber,
  customerName,
  items = [],
} = {}) {
  const lines = [greeting]
  if (orderNumber) lines.push(`Order ID: ${orderNumber}`)
  if (customerName) lines.push(`Customer: ${customerName}`)

  const list = Array.isArray(items) ? items.filter((i) => i?.productName) : []
  if (list.length === 1) {
    lines.push(`Product: ${formatOrderItemLine(list[0])}`)
  } else if (list.length > 1) {
    const shown = list.slice(0, 3)
    lines.push('Products:')
    for (const item of shown) {
      lines.push(`- ${formatOrderItemLine(item)}`)
    }
    if (list.length > 3) {
      lines.push(`+${list.length - 3} more item(s)`)
    }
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
    lines.push(`Photo: ${photoUrls[0]}`)
  } else if (photoUrls.length > 1) {
    lines.push('Photos:')
    for (const url of photoUrls) {
      lines.push(url)
    }
  }

  return lines.join('\n')
}
