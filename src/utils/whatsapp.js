export function buildWhatsAppLink(phone, text = '') {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return null
  let normalized = null
  if (digits.length === 10) normalized = `91${digits}`
  else if (digits.length === 11 && digits.startsWith('0')) normalized = `91${digits.slice(1)}`
  else if (digits.length >= 11 && digits.length <= 15) normalized = digits
  if (!normalized) return null
  return text
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${normalized}`
}
