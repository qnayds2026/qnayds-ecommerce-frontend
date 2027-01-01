import { useState } from 'react'
import { apiRequest } from '../services/api'

// Small batches keep each request short
const BATCH_SIZE = 10
const FINISHED = ['CANCELLED', 'DELIVERED', 'REFUNDED']

// Confirms and runs the permanent deletion of the selected orders, then lists any that were kept.
function BulkDeleteOrdersModal({ orders: selectedOrders, onDeleted, onClose }) {
  // Fixed at opening, because the page's selection shrinks as orders are deleted
  const [orders] = useState(selectedOrders)
  const [confirmText, setConfirmText] = useState('')
  const [progress, setProgress] = useState(null) // orders handled so far while deleting
  const [result, setResult] = useState(null)

  const busy = progress !== null
  const activeCount = orders.filter((o) => !FINISHED.includes(o.status)).length
  const deliveredCount = orders.filter((o) => o.status === 'DELIVERED').length
  const plural = (n) => `${n} order${n === 1 ? '' : 's'}`

  const handleDelete = async (e) => {
    e.preventDefault()
    if (confirmText !== 'DELETE' || busy) return

    const deleted = []
    const skipped = []
    let error = ''
    setProgress(0)

    for (let i = 0; i < orders.length; i += BATCH_SIZE) {
      const batch = orders.slice(i, i + BATCH_SIZE)
      try {
        const res = await apiRequest('/admin/orders/bulk-delete', {
          method: 'POST',
          body: JSON.stringify({ orderIds: batch.map((o) => o.id) }),
        })
        deleted.push(...(res.data?.deleted || []))
        skipped.push(...(res.data?.skipped || []))
        setProgress(i + batch.length)
      } catch (err) {
        error = err.message || 'Something went wrong'
        break
      }
    }

    setProgress(null)
    setResult({ deleted, skipped, error })
    onDeleted(deleted.map((o) => o.id))
  }

  const orderNumber = (id) => orders.find((o) => o.id === id)?.orderNumber || id

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-delete-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
      >
        {result ? (
          <>
            <h3 id="bulk-delete-title" className="text-lg font-bold text-[#101A30]">
              {plural(result.deleted.length)} deleted
            </h3>
            {result.error && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                Stopped early: {result.error}. The list has been refreshed, so check it before trying again.
              </p>
            )}
            {result.skipped.length > 0 && (
              <>
                <p className="mt-3 text-sm text-[#52647D]">{plural(result.skipped.length)} kept:</p>
                <ul className="mt-2 max-h-60 space-y-2 overflow-y-auto text-sm">
                  {result.skipped.map((item) => (
                    <li key={item.id}>
                      <span className="font-semibold text-[#101A30]">{orderNumber(item.id)}</span>
                      <span className="block text-[#52647D]">{item.reason}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-[#2864F0] text-white hover:bg-[#2878C8] transition"
              >
                Close
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleDelete}>
            <h3 id="bulk-delete-title" className="text-lg font-bold text-[#101A30]">
              Permanently delete {plural(orders.length)}?
            </h3>
            <p className="mt-2 text-sm text-[#52647D]">
              This also removes their invoices, payments, shipments, returns and reviews for the customer and the
              seller. It cannot be undone. Orders paid online are kept.
            </p>
            <ul className="mt-3 max-h-40 overflow-y-auto rounded-lg border border-gray-200 px-4 py-2 text-sm">
              {orders.map((order) => (
                <li key={order.id} className="flex justify-between gap-3 py-1">
                  <span className="font-semibold text-[#101A30]">{order.orderNumber}</span>
                  <span className="truncate text-[#52647D]">{order.user?.name || order.user?.email || '-'}</span>
                </li>
              ))}
            </ul>
            {(activeCount > 0 || deliveredCount > 0) && (
              <div className="mt-3 space-y-1 rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
                {activeCount > 0 && (
                  <p>{plural(activeCount)} still in progress. The customer will not be told.</p>
                )}
                {deliveredCount > 0 && (
                  <p>{plural(deliveredCount)} delivered. Keep real sales for your accounts.</p>
                )}
              </div>
            )}
            <label className="mt-4 block text-sm text-[#101A30]">
              Type DELETE to confirm
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                disabled={busy}
                autoFocus
                autoComplete="off"
                className="mt-1 w-full px-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-[#2864F0]"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-gray-200 text-[#101A30] hover:bg-[#E4E4F2] transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || confirmText !== 'DELETE'}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition disabled:opacity-50"
              >
                {busy ? `Deleting ${progress} of ${orders.length}...` : 'Delete permanently'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default BulkDeleteOrdersModal
