import { formatPrice } from '../../services/reseller/resellingStatus'

/**
 * Price breakdown for a reselling order.
 * Every number comes from the order response of the backend:
 *   item.subtotal / item.resellerMargin / order.shippingCharge /
 *   order.resellerMarginTotal / order.totalAmount
 * The final customer price is the backend total, never recalculated here.
 */
export default function ResellingPriceBreakdown({ order }) {
  const items = order.orderItems || []

  const itemsTotal = items.reduce(
    (sum, item) => sum + Number(item.subtotal || 0),
    0
  )
  const marginTotal = Number(order.resellerMarginTotal || 0)
  const shipping = Number(order.shippingCharge || 0)
  const finalCustomerPrice = Number(order.totalAmount || 0)

  const row = 'flex items-center justify-between text-sm py-2'

  return (
    <section className="bg-white rounded-lg shadow-sm p-5 md:p-6 mt-5">
      <h2 className="text-lg font-semibold text-[#101A30] mb-1">
        Reselling Price Breakdown
      </h2>
      <p className="text-xs text-[#52647D] mb-4">
        Amounts below are the prices recorded by QNAYDS when the order was placed.
      </p>

      <div className="divide-y divide-gray-100">
        <div className={row}>
          <span className="text-[#52647D]">Product price</span>
          <span className="font-medium text-[#101A30]">
            {formatPrice(itemsTotal)}
          </span>
        </div>
        <div className={row}>
          <span className="text-[#52647D]">Shipping charge</span>
          <span className="font-medium text-[#101A30]">
            {formatPrice(shipping)}
          </span>
        </div>
        <div className={row}>
          <span className="text-[#52647D]">Reseller margin</span>
          <span className="font-medium text-[#101A30]">
            + {formatPrice(marginTotal)}
          </span>
        </div>
        <div className="flex items-center justify-between pt-3 mt-1 border-t-2 border-gray-200">
          <span className="font-semibold text-[#101A30]">
            Final customer price
          </span>
          <span className="text-lg font-bold text-[#101A30]">
            {formatPrice(finalCustomerPrice)}
          </span>
        </div>
      </div>

      {/* Per-item margins when the backend sent them */}
      {items.some((i) => i.resellerMargin != null) && (
        <div className="mt-5 border border-gray-100 rounded-lg divide-y divide-gray-50">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium text-[#101A30] truncate">
                  {item.productName}
                </p>
                {item.variantName && (
                  <p className="text-xs text-[#52647D]">{item.variantName}</p>
                )}
                <p className="text-xs text-[#52647D]">Qty: {item.quantity}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[#101A30]">
                  {formatPrice(item.unitPrice)}{' '}
                  <span className="text-xs text-[#52647D]">each</span>
                </p>
                {item.resellerMargin != null && (
                  <p className="text-xs text-[#52647D]">
                    Margin {formatPrice(item.resellerMargin)} / unit
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
