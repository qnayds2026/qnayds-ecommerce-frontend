import { useState } from 'react'

// Reject / Delete buttons used by both admin and seller order lists.
const REJECTABLE = ['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING']
const DELETABLE = ['CANCELLED', 'DELIVERED', 'REFUNDED']

function OrderActions({ status, orderLabel, onReject, onDelete, onConfirm, onDone }) {
  const [busy, setBusy] = useState(false)

  const run = async (action) => {
    try {
      setBusy(true)
      await action()
      onDone()
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const handleReject = () => {
    const reason = window.prompt(`Reason for rejecting order ${orderLabel || ''}:`)
    if (reason === null) return
    if (reason.trim().length < 3) return alert('Please enter a reason (at least 3 letters).')
    run(() => onReject(reason.trim()))
  }

  const handleConfirm = () => {
    if (window.confirm(`Confirm order ${orderLabel || ''}?`)) run(onConfirm)
  }

  const handleDelete = () => {
    if (window.confirm(`Delete order ${orderLabel || ''} from this list?`)) run(onDelete)
  }

  const base = 'px-3 py-2 rounded-lg text-xs font-medium border whitespace-nowrap disabled:opacity-50'

  return (
    <>
      {onConfirm && status === 'PENDING_PAYMENT' && (
        <button type="button" disabled={busy} onClick={handleConfirm}
          className={`${base} border-green-200 bg-green-50 text-green-700 hover:bg-green-100`}>
          Confirm
        </button>
      )}
      {REJECTABLE.includes(status) && (
        <button type="button" disabled={busy} onClick={handleReject}
          className={`${base} border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100`}>
          Reject
        </button>
      )}
      {DELETABLE.includes(status) && (
        <button type="button" disabled={busy} onClick={handleDelete}
          className={`${base} border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}>
          Delete
        </button>
      )}
    </>
  )
}

export default OrderActions
