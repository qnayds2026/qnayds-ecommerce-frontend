import { getPresetDateRange } from '../../utils/dateFilter'

/**
 * Reusable Option B date range filter for Seller Dashboard pages.
 */
export default function DateFilter({
  datePreset,
  fromDate,
  toDate,
  onChange,
  className = '',
}) {
  const hasDateFilter = datePreset !== 'all' || Boolean(fromDate || toDate)

  const handlePresetChange = (value) => {
    if (value === 'custom') {
      onChange({ datePreset: value, fromDate, toDate })
      return
    }
    const range = getPresetDateRange(value)
    onChange({ datePreset: value, fromDate: range.fromDate, toDate: range.toDate })
  }

  const handleClear = () => {
    onChange({ datePreset: 'all', fromDate: '', toDate: '' })
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <select
        value={datePreset}
        onChange={(e) => handlePresetChange(e.target.value)}
        aria-label="Date filter"
        className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]"
      >
        <option value="all">All Dates</option>
        <option value="today">Today</option>
        <option value="yesterday">Yesterday</option>
        <option value="last7">Last 7 Days</option>
        <option value="last30">Last 30 Days</option>
        <option value="custom">Custom Range</option>
      </select>

      {datePreset === 'custom' && (
        <>
          <input
            type="date"
            value={fromDate}
            max={toDate || undefined}
            onChange={(e) => onChange({ datePreset, fromDate: e.target.value, toDate })}
            aria-label="From date"
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]"
          />
          <span className="text-xs text-[#52647D]">to</span>
          <input
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(e) => onChange({ datePreset, fromDate, toDate: e.target.value })}
            aria-label="To date"
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#2864F0]"
          />
        </>
      )}

      {hasDateFilter && (
        <button
          type="button"
          onClick={handleClear}
          className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-medium text-[#52647D] hover:text-[#101A30] hover:bg-gray-50"
        >
          Clear
        </button>
      )}
    </div>
  )
}
