import { Phone } from 'lucide-react'

/**
 * Reusable direct phone call button opening a tel: link.
 */
export default function CallButton({
  href,
  label = 'Call',
  className = '',
  size = 'md',
  title = 'Call',
}) {
  if (!href) return null

  const sizeCls =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs gap-1.5'
      : 'px-4 py-2 text-sm gap-2'

  return (
    <a
      href={href}
      title={title}
      aria-label={title}
      className={`inline-flex items-center justify-center rounded-xl bg-[#2864F0] hover:bg-[#1D4ED8] text-white font-semibold transition-colors ${sizeCls} ${className}`}
    >
      <Phone size={size === 'sm' ? 14 : 16} aria-hidden="true" />
      {label && <span>{label}</span>}
    </a>
  )
}
