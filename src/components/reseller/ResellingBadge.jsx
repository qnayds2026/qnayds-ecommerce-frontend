/**
 * Small "Reselling order" tag. Shown only when the backend
 * marked the order with a resellerId.
 */
export default function ResellingBadge({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 bg-purple-50 text-purple-700 border border-purple-200 text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${className}`}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M16 3h5v5" />
        <path d="M8 3H3v5" />
        <path d="M21 3l-7.5 7.5" />
        <path d="M3 3l7.5 7.5" />
        <path d="M12 13v8" />
        <path d="M8 21h8" />
      </svg>
      Reselling order
    </span>
  )
}
