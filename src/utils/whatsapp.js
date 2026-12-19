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
