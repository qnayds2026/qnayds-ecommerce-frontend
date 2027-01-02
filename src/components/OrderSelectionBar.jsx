import { Printer } from 'lucide-react'

// Bar above an order list while orders are ticked.
function OrderSelectionBar({ count, printableCount, onPrint, onClear }) {
  if (count === 0) return null
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
      <span className="text-sm font-semibold text-[#101A30]">{count} selected</span>
      <button type="button" onClick={onPrint} disabled={printableCount === 0}
        title={printableCount === 0 ? 'Only confirmed, processing or shipped orders can be printed' : undefined}
        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[#2864F0] text-white hover:bg-[#2878C8] disabled:opacity-50">
        <Printer size={15} /> Print labels ({printableCount})
      </button>
      <button type="button" onClick={onClear} className="text-sm font-medium text-[#52647D] hover:underline">
        Clear selection
      </button>
    </div>
  )
}

export default OrderSelectionBar
