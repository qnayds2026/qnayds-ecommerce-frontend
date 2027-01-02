// Cash to collect for one parcel, in whole rupees.
//
// sellerOrder.totalAmount covers only the product prices, while the customer
// owes order.totalAmount, which adds the reseller margin and shipping.
//
// - One seller: the whole order total.
// - Several sellers: each ships a separate parcel, so each collects its own
//   items, the margin on them, and shipping in proportion to item value.
//   The parcels add up to the order total (give or take rupee rounding).
export function getCodAmount(sellerOrder, order) {
  const total = Number(order?.totalAmount)
  // Never fall back to the seller's total: it would collect too little
  if (order?.totalAmount == null || !Number.isFinite(total)) {
    throw new Error('Customer total is missing for this order')
  }

  const shipping = Number(order.shippingCharge || 0)
  const itemsTotal = total - shipping - Number(order.resellerMarginTotal || 0)
  const sellerTotal = Number(sellerOrder.totalAmount)
  const hasOtherSellers = itemsTotal - sellerTotal > 0.01
  if (!hasOtherSellers) return Math.round(total)

  const margin = (sellerOrder.items || []).reduce(
    (sum, i) => sum + Number(i.resellerMargin || 0) * i.quantity,
    0
  )
  return Math.round(sellerTotal + margin + (shipping * sellerTotal) / itemsTotal)
}
