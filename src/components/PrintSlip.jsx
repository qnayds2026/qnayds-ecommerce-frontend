/**
 * PrintSlip — India Post Parcel Contractual label generator
 *
 * Usage:
 *   printSlips(orders, sellerProfile)
 *
 * Each order needs:
 *   { totalAmount, payments, items[], order: { deliveryName, deliveryAddressLine1,
 *     deliveryAddressLine2, deliveryCity, deliveryState, deliveryPostalCode, deliveryPhone } }
 *
 * sellerProfile needs:
 *   { shopName, addressLine1, addressLine2, city, state, postalCode, contactPhone }
 */

import { numberToWords } from '../utils/numberToWords'

// Orders that have been confirmed and can have a parcel label
const PRINTABLE_STATUSES = ['CONFIRMED', 'PROCESSING', 'SHIPPED']
export const isPrintable = (order) => PRINTABLE_STATUSES.includes(order.status)

// Names and addresses are typed by customers, so escape them before writing HTML
const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// ── Single slip HTML (pure string — rendered into a hidden iframe) ────────────
export function buildSlipHtml(order, sellerProfile) {
  const parent = order.order || order  // SellerOrder wraps inside .order; AdminOrder is flat

  const codAmount = Math.round(Number(order.totalAmount || parent.totalAmount || 0))
  const codWords  = numberToWords(codAmount)

  // Product names from items
  const productNames = (order.items || parent.orderItems || [])
    .map(i => i.productName || i.product?.name || '')
    .filter(Boolean)
    .join(', ') || 'PRODUCT'

  // FROM — seller
  const from = {
    name:    (sellerProfile?.shopName || 'QNAYDS').toUpperCase(),
    addr1:   sellerProfile?.addressLine1 || '',
    addr2:   sellerProfile?.addressLine2 || '',
    city:    sellerProfile?.city || '',
    state:   sellerProfile?.state || '',
    pin:     sellerProfile?.postalCode || '',
    phone:   sellerProfile?.contactPhone || '',
  }

  // TO — customer
  const to = {
    name:       (parent.deliveryName || '').toUpperCase(),
    customerId: parent.user?.id || order.user?.id || parent.userId || '',
    addr1:      parent.deliveryAddressLine1 || '',
    addr2:      parent.deliveryAddressLine2 || '',
    city:       parent.deliveryCity || '',
    state:      parent.deliveryState || '',
    pin:        parent.deliveryPostalCode || '',
    phone:      parent.deliveryPhone || '',
  }

  const fromLines = [from.addr1, from.addr2, `${from.city},${from.state}`, from.pin].filter(Boolean).join('\n')
  const toLines   = [to.addr1, to.addr2, `${to.city},${to.state}`, to.pin].filter(Boolean).join('\n')

  return `
    <div class="slip">
      <div class="slip-header">INDIA POST PARCEL CONTRACTUAL</div>
      <div class="slip-cod">COD Rs.-${codAmount} (${codWords})</div>
      <table class="addr-table">
        <tr>
          <td class="addr-cell">
            <span class="label">FROM:</span>
            <strong>${esc(from.name)}</strong><br>
            ADDRESS:${esc(fromLines).replace(/\n/g,'<br>')}<br>
            PHONE: <strong>${esc(from.phone)}</strong>
          </td>
          <td class="addr-cell">
            <span class="label">TO:</span>
            <strong>${esc(to.name)}</strong><br>
            ${to.customerId ? `CUSTOMER ID: <strong>${esc(to.customerId)}</strong><br>` : ''}
            ADDRESS:${esc(toLines).replace(/\n/g,'<br>')}<br>
            PHONE NO:<strong>${esc(to.phone)}</strong>
          </td>
        </tr>
      </table>
      <div class="product-row">PRODUCT: ${esc(productNames.toUpperCase())}</div>
    </div>
  `
}

// ── Open a hidden iframe, write the full page, and trigger browser print ─────
export function printRawHtml(slipsHtml) {
  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Print Slips</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: Arial, sans-serif;
    font-size: 11px;
    background: #fff;
    padding: 10mm;
  }
  .page {
    display: flex;
    flex-wrap: wrap;
    gap: 6mm;
  }
  .slip {
    width: calc(50% - 3mm);
    border: 1.5px solid #000;
    padding: 6px 8px;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .slip-header {
    font-weight: bold;
    font-size: 11px;
    text-align: center;
    text-decoration: underline;
    margin-bottom: 3px;
    letter-spacing: 0.3px;
  }
  .slip-cod {
    font-size: 10.5px;
    margin-bottom: 4px;
  }
  .addr-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 4px;
    table-layout: fixed;
  }
  .addr-cell {
    width: 50%;
    vertical-align: top;
    padding: 3px 4px;
    border: 1px solid #000;
    overflow-wrap: anywhere;
    font-size: 10px;
    line-height: 1.5;
  }
  .label {
    font-weight: bold;
    display: block;
  }
  .product-row {
    font-size: 10.5px;
    font-weight: bold;
    padding-top: 3px;
    border-top: 1px solid #000;
    margin-top: 3px;
  }
  @media print {
    body { padding: 5mm; }
    @page { margin: 10mm; size: A4; }
  }
</style>
</head>
<body>
  <div class="page">
    ${slipsHtml}
  </div>
  <script>
    window.onload = function() { window.print(); window.onafterprint = function() { window.close(); }; }
  </script>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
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

export function printSlips(orders, sellerProfile) {
  const slipsHtml = orders.map(o => buildSlipHtml(o, sellerProfile)).join('')
  printRawHtml(slipsHtml)
}
