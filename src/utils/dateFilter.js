export function toLocalDateString(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getPresetDateRange(preset) {
  const today = new Date()
  const start = new Date(today)

  if (preset === 'today') {
    const d = toLocalDateString(today)
    return { fromDate: d, toDate: d }
  }
  if (preset === 'yesterday') {
    start.setDate(today.getDate() - 1)
    const d = toLocalDateString(start)
    return { fromDate: d, toDate: d }
  }
  if (preset === 'last7') {
    start.setDate(today.getDate() - 6)
    return { fromDate: toLocalDateString(start), toDate: toLocalDateString(today) }
  }
  if (preset === 'last30') {
    start.setDate(today.getDate() - 29)
    return { fromDate: toLocalDateString(start), toDate: toLocalDateString(today) }
  }
  return { fromDate: '', toDate: '' }
}

/**
 * Checks if a date value falls within an IST (+05:30) YYYY-MM-DD date range.
 */
export function isInDateRange(dateValue, fromDate, toDate) {
  if (!fromDate && !toDate) return true
  if (!dateValue) return false
  if (fromDate && toDate && fromDate > toDate) return false

  const time = new Date(dateValue).getTime()
  if (Number.isNaN(time)) return false

  if (fromDate) {
    const start = new Date(`${fromDate}T00:00:00.000+05:30`).getTime()
    if (time < start) return false
  }
  if (toDate) {
    const end = new Date(`${toDate}T23:59:59.999+05:30`).getTime()
    if (time > end) return false
  }
  return true
}
