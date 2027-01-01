import { apiRequest } from '../services/api'

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js'

/**
 * Loads the official Razorpay Checkout script once.
 * Resolves true if window.Razorpay is ready, false otherwise.
 */
export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true })
      existing.addEventListener('error', () => {
        existing.remove()
        resolve(false)
      }, { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = RAZORPAY_SCRIPT_URL
    script.async = true
    script.onload = () => resolve(Boolean(window.Razorpay))
    script.onerror = () => {
      script.remove()
      resolve(false)
    }
    document.body.appendChild(script)
  })
}

/**
 * Verifies a completed Razorpay payment with our backend.
 * The backend checks the HMAC signature AND fetches payment status from Razorpay.
 */
export async function verifyRazorpayPayment(response) {
  const res = await apiRequest('/payments/razorpay/verify', {
    method: 'POST',
    body: JSON.stringify({
      razorpay_order_id: response.razorpay_order_id,
      razorpay_payment_id: response.razorpay_payment_id,
      razorpay_signature: response.razorpay_signature,
    }),
  })
  return res?.data ?? null
}

/**
 * Opens the Razorpay popup using server-issued payment details (never uses Key Secret).
 */
export function openRazorpayCheckout({
  payment,
  order,
  prefill,
  onSuccess,
  onFailure,
  onDismiss,
}) {
  if (!window.Razorpay) {
    onFailure?.('Payment gateway could not be loaded. Please try again.')
    return
  }

  let finished = false
  let lastFailureMessage = ''

  const options = {
    key: payment.keyId,
    amount: payment.amount,
    currency: payment.currency || 'INR',
    name: 'QNAYDS',
    description: order?.orderNumber ? `Order ${order.orderNumber}` : 'Order Payment',
    order_id: payment.gatewayOrderId,
    prefill: {
      ...(prefill?.name ? { name: prefill.name } : {}),
      ...(prefill?.contact ? { contact: prefill.contact } : {}),
      ...(prefill?.email ? { email: prefill.email } : {}),
    },
    theme: {
      color: '#2864F0',
    },
    handler: async (response) => {
      finished = true
      try {
        const verified = await verifyRazorpayPayment(response)
        if (verified?.status === 'FAILED') {
          onFailure?.(verified.failureReason || 'Payment failed. Please retry from your order page.')
          return
        }
        onSuccess?.(verified)
      } catch (err) {
        onFailure?.(
          err?.message ||
            'Payment received, but verification is pending. Please check your order status shortly.'
        )
      }
    },
    modal: {
      ondismiss: () => {
        if (finished) return
        finished = true
        if (lastFailureMessage) {
          onFailure?.(lastFailureMessage)
        } else {
          onDismiss?.()
        }
      },
    },
  }

  try {
    const rzp = new window.Razorpay(options)
    rzp.on('payment.failed', (resp) => {
      lastFailureMessage =
        resp?.error?.description ||
        resp?.error?.reason ||
        'Payment failed. You can retry payment from your order page.'
    })
    rzp.open()
  } catch (err) {
    if (!finished) {
      finished = true
      onFailure?.(err?.message || 'Could not open payment window.')
    }
  }
}
