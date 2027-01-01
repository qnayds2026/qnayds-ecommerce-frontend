/**
 * PrintSlip — India Post Parcel Contractual label generator
 *
 * Usage:
 *   printSlips(orders, sellerProfile, senderId)
 *
 * Each order needs:
 *   { totalAmount, items[], order: { totalAmount, shippingCharge, resellerMarginTotal, payments, deliveryName, deliveryAddressLine1,
 *     deliveryAddressLine2, deliveryCity, deliveryState, deliveryPostalCode, deliveryPhone } }
 *
 * sellerProfile needs:
 *   { shopName, addressLine1, addressLine2, city, state, postalCode, contactPhone }
 */

import { getCodAmount } from '../utils/codAmount'
import { numberToWords } from '../utils/numberToWords'

// QNAYDS' India Post contract customer ID, printed only on QCart shop labels
const INDIA_POST_CUSTOMER_ID = '1630430043'

// The QCart shop can send as either of these. Other sellers always use their own
// saved shop details. Shop names are unique, and sellers can't rename a shop.
const QCART_SHOP_NAME = 'QCart'
export const isQCartShop = (seller) => seller?.shopName === QCART_SHOP_NAME

export const QCART_SENDERS = [
  {
    id: 'QNAYDS_LLP',
    label: 'QNAYDS LLP',
    place: 'Iruvetty',
    details: {
      shopName: 'QNAYDS LLP',
      addressLine1: 'Room No. 11/124,',
      addressLine2: 'Thottilangadi P.O',
      city: 'Iruvetty',
      postalCode: '673639',
      contactPhone: '7907564898',
    },
  },
  // No details here: uses the address and phone saved for the QCart shop
  { id: 'QCART', label: 'QCART', place: 'Manjeri' },
]

// 2 columns x 5 rows on each A4 sheet
const LABELS_PER_PAGE = 10

// Orders that have been confirmed and can have a parcel label
const PRINTABLE_STATUSES = ['CONFIRMED', 'PROCESSING', 'SHIPPED']
export const isPrintable = (order) => PRINTABLE_STATUSES.includes(order.status)

// Names and addresses are typed by customers, so escape them before writing HTML
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// ── Single slip HTML (pure string — rendered into a hidden iframe) ────────────
// senderId: one of QCART_SENDERS, used only for the QCart shop's orders
export function buildSlipHtml(order, sellerProfile, senderId) {
  const parent = order.order || order  // SellerOrder wraps inside .order; AdminOrder is flat

  // Already paid online, so nothing is collected on delivery
  const isPrepaid = (parent.payments || order.payments || [])
    .some(p => p.method === 'ONLINE' && p.status === 'CAPTURED')
  let paymentLine = '<strong>PREPAID</strong>'
  if (!isPrepaid) {
    const codAmount = getCodAmount(order, parent)
    paymentLine = `COD Rs. -${codAmount}(${numberToWords(codAmount)})`
  }

  // Products in this parcel with the ordered quantity, e.g. "SOLAR WALL LAMP x 2"
  const products = (order.items || parent.orderItems || [])
    .map(i => ({ name: i.productName || i.product?.name, quantity: i.quantity }))
    .filter(i => i.name)
    .map(i => `${i.name.toUpperCase()} x ${i.quantity}`)
    .join(', ') || 'PRODUCT'

  // FROM — seller
  const isQCart = isQCartShop(sellerProfile)
  const chosen = isQCart && QCART_SENDERS.find((s) => s.id === senderId)
  // Never guess which of the two addresses to print
  if (isQCart && !chosen) throw new Error('Choose a sender for QCart orders')
  const sender = (chosen && chosen.details) || sellerProfile
  const from = {
    name:    (sender?.shopName || '').toUpperCase(),
    addr1:   sender?.addressLine1 || '',
    addr2:   sender?.addressLine2 || '',
    city:    sender?.city || '',
    pin:     sender?.postalCode || '',
    phone:   sender?.contactPhone || '',
  }

  // TO — customer
  const to = {
    name:       (parent.deliveryName || '').toUpperCase(),
    addr1:      parent.deliveryAddressLine1 || '',
    addr2:      parent.deliveryAddressLine2 || '',
    city:       parent.deliveryCity || '',
    state:      parent.deliveryState || '',
    pin:        parent.deliveryPostalCode || '',
    phone:      parent.deliveryPhone || '',
  }

  const join = (parts, sep) => parts.filter(Boolean).join(sep)
  const lines = (parts) => parts.filter(Boolean).map((l) => esc(l.toUpperCase())).join('<br>')
  const fromLines = lines([from.addr1, from.addr2, join([from.city, from.pin], ',')])
  const toLines   = lines([
    to.addr1,
    to.addr2,
    to.city,
    to.state && `STATE:${to.state}`,
    to.pin && `PIN CODE:${to.pin}`,
  ])

  return `
    <div class="slip">
      <div class="slip-head">
        <div class="slip-header">INDIA POST PARCEL CONTRACTUAL</div>
        ${isQCart ? `<div class="slip-customer">CUSTOMER ID- ${INDIA_POST_CUSTOMER_ID}</div>` : ''}
        <div>${paymentLine}</div>
      </div>
      <div class="slip-addresses">
        <div class="addr">
          FROM:<br>
          <strong>${esc(from.name)}</strong><br>
          ${fromLines}<br>
          PHONE: <strong>${esc(from.phone)}</strong>
        </div>
        <div class="addr">
          TO:<br>
          <strong>${esc(to.name)}</strong><br>
          ADDRESS:${toLines}<br>
          PHONE NO:<strong>${esc(to.phone)}</strong>
        </div>
      </div>
      <div class="slip-product">PRODUCT : <strong>${esc(products)}</strong></div>
    </div>
  `
}

// Labels for a full admin order: one parcel per seller, leaving out sellers
// whose part of a split order was cancelled or refunded.
export async function buildAdminSlips(order, getSellerProfile, senderId) {
  const all = order.sellerOrders || []
  const active = all.filter((so) => !['CANCELLED', 'REFUNDED'].includes(so.status))
  const sellerOrders = active.length ? active : all
  if (sellerOrders.length === 0) return [buildSlipHtml(order, {})]
  return Promise.all(
    sellerOrders.map(async (so) =>
      buildSlipHtml({ ...so, order }, await getSellerProfile(so.sellerId), senderId)
    )
  )
}

// ── Open a hidden iframe, write the full page, and trigger browser print ─────
// slips: one label's HTML, or an array of them
export function printRawHtml(slips) {
  const list = [].concat(slips)
  const pages = []
  for (let i = 0; i < list.length; i += LABELS_PER_PAGE) {
    pages.push(`<div class="page">${list.slice(i, i + LABELS_PER_PAGE).join('')}</div>`)
  }

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Print Slips</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  @page { size: A4; margin: 8mm; }
  body { font-family: Calibri, Carlito, Arial, sans-serif; color: #000; background: #fff; }
  .page {
    width: 194mm;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-auto-rows: 53mm;
    gap: 2.5mm 4mm;
    break-after: page;
  }
  .page:last-of-type { break-after: auto; }
  .slip {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
    border: 1px solid #000;
    font-size: 12px;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .slip-head, .addr, .slip-product { padding: 0.15em 0.6em; }
  .slip-header { font-weight: bold; text-align: center; text-decoration: underline; }
  .slip-customer { text-align: center; }
  .slip-addresses {
    flex: 1 0 auto;
    display: grid;
    grid-template-columns: 47% 53%;
    border-top: 1px solid #000;
    border-bottom: 1px solid #000;
  }
  .addr { min-width: 0; }
  .addr + .addr { border-left: 1px solid #000; }
</style>
</head>
<body>
  ${pages.join('')}
  <script>
    // Shrink the text of a label whose address or products are too long for it
    document.querySelectorAll('.slip').forEach(function (slip) {
      for (var size = 12; size > 5 && slip.scrollHeight > slip.clientHeight; size -= 0.5) {
        slip.style.fontSize = size - 0.5 + 'px';
      }
    });
    window.onload = function() { window.print(); window.onafterprint = function() { window.close(); }; }
  </script>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  // Off screen but A4 sized, so the label text can be measured before printing
  iframe.style.left = '-10000px'
  iframe.style.top = '0'
  iframe.style.width = '210mm'
  iframe.style.height = '297mm'
  iframe.style.border = 'none'
  document.body.appendChild(iframe)
  const doc = iframe.contentWindow.document
  doc.open()
  doc.write(html)
  doc.close()

  iframe.contentWindow.onafterprint = () => {
    document.body.removeChild(iframe)
  }
}

export function printSlips(orders, sellerProfile, senderId) {
  printRawHtml(orders.map(o => buildSlipHtml(o, sellerProfile, senderId)))
}
