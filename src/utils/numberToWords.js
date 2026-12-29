// Converts a positive integer (rupee amount) into Indian-English words
// e.g. 350 → "THREE HUNDRED AND FIFTY"

const ones = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE',
  'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN',
  'SEVENTEEN', 'EIGHTEEN', 'NINETEEN']
const tens = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY']

function twoDigits(n) {
  if (n < 20) return ones[n]
  return (tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '')).trim()
}

function threeDigits(n) {
  if (n >= 100) {
    const h = ones[Math.floor(n / 100)]
    const rest = n % 100
    return h + ' HUNDRED' + (rest ? ' AND ' + twoDigits(rest) : '')
  }
  return twoDigits(n)
}

export function numberToWords(n) {
  const amount = Math.round(Number(n) || 0)
  if (amount === 0) return 'ZERO'

  // Indian number system: crore, lakh, thousand, rest
  const crore = Math.floor(amount / 10000000)
  const lakh  = Math.floor((amount % 10000000) / 100000)
  const thou  = Math.floor((amount % 100000) / 1000)
  const rest  = amount % 1000

  const parts = []
  if (crore) parts.push(threeDigits(crore) + ' CRORE')
  if (lakh)  parts.push(threeDigits(lakh)  + ' LAKH')
  if (thou)  parts.push(threeDigits(thou)  + ' THOUSAND')
  if (rest)  parts.push(threeDigits(rest))

  return parts.join(' ')
}
