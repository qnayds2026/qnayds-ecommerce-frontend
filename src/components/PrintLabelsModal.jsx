import { useState } from 'react'
import { Printer } from 'lucide-react'
import { QCART_SENDERS } from './PrintSlip'

// Confirmation step before printing parcel labels.
// rows: [{ id, number, name }]
// chooseSender: some orders are from the QCart shop, which has two sender addresses.
// onConfirm gets the chosen sender id.
function PrintLabelsModal({ rows, skipped = 0, chooseSender = false, printing = false, onCancel, onConfirm }) {
  const [senderId, setSenderId] = useState(QCART_SENDERS[0].id)
  const count = `parcel labels for ${rows.length} ${rows.length === 1 ? 'order' : 'orders'}`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-modal="true" aria-label={`Print ${count}`}
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <h3 className="text-lg font-bold text-[#101A30]">Print {count}?</h3>
        {skipped > 0 && (
          <p className="mt-1 text-xs text-orange-700">
            {skipped} selected {skipped === 1 ? 'order is' : 'orders are'} not confirmed, processing or shipped and will be skipped.
          </p>
        )}
        <ul className="mt-3 max-h-64 overflow-y-auto divide-y divide-gray-100 rounded-lg border border-gray-100 text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 px-3 py-2">
              <span className="font-medium text-[#101A30]">{r.number}</span>
              <span className="text-[#52647D]">{r.name || '-'}</span>
            </li>
          ))}
        </ul>
        {chooseSender && (
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold text-[#101A30]">Sender for QCart orders</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {QCART_SENDERS.map((s) => (
                <label key={s.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                    senderId === s.id ? 'border-[#2864F0] bg-blue-50' : 'border-gray-200'
                  }`}>
                  <input type="radio" name="sender" value={s.id} checked={senderId === s.id}
                    onChange={() => setSenderId(s.id)} className="accent-[#2864F0]" />
                  <span>
                    <span className="block font-semibold text-[#101A30]">{s.label}</span>
                    <span className="block text-xs text-[#52647D]">{s.place}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-[#52647D]">Other sellers' labels use their own address.</p>
          </fieldset>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={printing}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-gray-200 text-[#101A30] hover:bg-gray-50 disabled:opacity-50">
            Cancel
          </button>
          <button type="button" onClick={() => onConfirm(senderId)} disabled={printing || rows.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[#2864F0] text-white hover:bg-[#2878C8] disabled:opacity-50">
            <Printer size={15} /> {printing ? 'Preparing…' : 'Print'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default PrintLabelsModal
