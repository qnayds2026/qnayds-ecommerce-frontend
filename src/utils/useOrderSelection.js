import { useCallback, useState } from 'react'

// Orders ticked in an order list. Keeps the order objects (not only the ids)
// so a selection survives moving between pages.
export function useOrderSelection() {
  const [selected, setSelected] = useState(() => new Map())

  const toggle = (order) =>
    setSelected((prev) => {
      const next = new Map(prev)
      if (!next.delete(order.id)) next.set(order.id, order)
      return next
    })

  // Tick or untick every given order (used by the header checkbox)
  const setMany = (orders, checked) =>
    setSelected((prev) => {
      const next = new Map(prev)
      orders.forEach((o) => (checked ? next.set(o.id, o) : next.delete(o.id)))
      return next
    })

  // Replace ticked orders with freshly loaded copies, so statuses stay current
  const refresh = useCallback((orders) =>
    setSelected((prev) => {
      if (!orders.some((o) => prev.has(o.id))) return prev
      const next = new Map(prev)
      orders.forEach((o) => next.has(o.id) && next.set(o.id, o))
      return next
    }), [])

  const clear = useCallback(() => setSelected(new Map()), [])

  return { selected, toggle, setMany, refresh, clear }
}
