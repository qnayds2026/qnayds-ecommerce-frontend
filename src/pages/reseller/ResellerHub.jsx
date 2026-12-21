import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, Plus, Trash2, Star, ArrowRight } from 'lucide-react'
import {
  applyResellerProfile,
  getResellerProfile,
  updateResellerProfile,
  listResellerProducts,
  createShare,
  listShares,
  listBankAccounts,
  createBankAccount,
  updateBankAccount,
  deleteBankAccount,
  setPrimaryBankAccount,
  listSettlements,
  requestSettlement,
  getEarningsSummary,
} from '../../services/reseller/resellerService'
import {
  checkResellerStatus,
  setCachedResellerStatus,
  clearResellerCache,
} from '../../services/reseller/resellerProfileService'
import { formatPrice, formatDateTime, SETTLEMENT_STATUS, formatStatusText } from '../../services/reseller/resellingStatus'
import ResellingBadge from '../../components/reseller/ResellingBadge'

// ── small helpers ──────────────────────────────────────────────────────────

function cls(...parts) { return parts.filter(Boolean).join(' ') }

const inputCls = (err) =>
  `w-full bg-[#F0F0F8] px-4 py-3 rounded-lg outline-none text-sm text-[#101A30] border ${
    err ? 'border-red-400' : 'border-transparent focus:border-[#2864F0]'
  }`

function FieldError({ msg }) {
  return msg ? <p className="text-xs text-red-600 mt-1">{msg}</p> : null
}

function SectionCard({ title, children, action }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 className="text-lg font-semibold text-[#101A30]">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}

const VERIFY_BADGE = {
  PENDING:  { cls: 'bg-yellow-50 text-yellow-800 border-yellow-200', label: 'Pending verification' },
  VERIFIED: { cls: 'bg-green-50  text-green-700  border-green-200',  label: 'Verified' },
  REJECTED: { cls: 'bg-red-50    text-red-700    border-red-200',    label: 'Rejected' },
}

const PROFILE_STATUS = {
  PENDING:   { cls: 'bg-yellow-50 text-yellow-800', label: 'Pending approval' },
  APPROVED:  { cls: 'bg-green-50  text-green-700',  label: 'Approved' },
  REJECTED:  { cls: 'bg-red-50    text-red-700',    label: 'Rejected' },
  SUSPENDED: { cls: 'bg-gray-100  text-gray-600',   label: 'Suspended' },
}

// ── Tab navigation ─────────────────────────────────────────────────────────

const TABS = [
  { key: 'profile',      label: 'Profile' },
  { key: 'products',     label: 'Products' },
  { key: 'shares',       label: 'Shares' },
  { key: 'earnings',     label: 'Earnings' },
  { key: 'settlements',  label: 'Settlements' },
  { key: 'bank',         label: 'Bank Accounts' },
]

// ── Apply form (shown when user has no reseller profile) ──────────────────

function ApplyForm({ onSuccess }) {
  const [displayName, setDisplayName] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [apiError, setApiError] = useState('')

  const validate = () => {
    const e = {}
    if (!displayName.trim() || displayName.trim().length < 2) e.displayName = 'Min 2 characters'
    if (phone.trim() && !/^[6-9]\d{9}$/.test(phone.trim())) e.phone = 'Enter a valid 10-digit number'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (ev) => {
    ev.preventDefault()
    if (!validate()) return
    setSubmitting(true)
    setApiError('')
    try {
      const body = { displayName: displayName.trim() }
      if (phone.trim()) body.phone = phone.trim()
      const profile = await applyResellerProfile(body)
      setCachedResellerStatus(profile.status === 'APPROVED' ? 'approved' : 'none')
      onSuccess(profile)
    } catch (err) {
      setApiError(err?.message || 'Could not submit application')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-lg mx-auto text-center py-6">
      <div className="text-5xl mb-3">🏪</div>
      <h2 className="text-xl font-semibold text-[#101A30] mb-1">Become a Reseller</h2>
      <p className="text-sm text-[#52647D] mb-6">
        Create your QNAYDS reseller profile to start sharing products and earning margins right away.
      </p>
      <form onSubmit={submit} className="text-left space-y-4">
        <div>
          <label className="block text-sm font-medium text-[#101A30] mb-1">
            Display name <span className="text-red-500">*</span>
          </label>
          <input
            value={displayName}
            onChange={e => setDisplayName(e.target.value)}
            placeholder="Your reseller store name"
            className={inputCls(errors.displayName)}
          />
          <FieldError msg={errors.displayName} />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#101A30] mb-1">
            Phone <span className="text-[#52647D] font-normal">(optional)</span>
          </label>
          <input
            value={phone}
            onChange={e => setPhone(e.target.value)}
            placeholder="10-digit mobile number"
            className={inputCls(errors.phone)}
          />
          <FieldError msg={errors.phone} />
        </div>
        {apiError && <p className="text-sm text-red-600">{apiError}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:opacity-50"
        >
          {submitting ? 'Creating profile…' : 'Become a Reseller'}
        </button>
      </form>
    </div>
  )
}

// ── Profile tab ────────────────────────────────────────────────────────────

function ProfileTab({ profile, onUpdated }) {
  const [editing, setEditing] = useState(false)
  const [displayName, setDisplayName] = useState(profile.displayName || '')
  const [phone, setPhone] = useState(profile.phone || '')
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState('')

  const statusMeta = PROFILE_STATUS[profile.status] || { cls: 'bg-gray-100 text-gray-600', label: profile.status }

  const validate = () => {
    const e = {}
    if (!displayName.trim() || displayName.trim().length < 2) e.displayName = 'Min 2 characters'
    if (phone.trim() && !/^[6-9]\d{9}$/.test(phone.trim())) e.phone = 'Enter a valid 10-digit number'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const save = async (ev) => {
    ev.preventDefault()
    if (!validate()) return
    setSaving(true)
    setApiError('')
    try {
      const body = {}
      if (displayName.trim() !== profile.displayName) body.displayName = displayName.trim()
      const pPhone = phone.trim() || null
      if (pPhone !== (profile.phone || null)) body.phone = pPhone
      if (Object.keys(body).length === 0) { setEditing(false); return }
      const updated = await updateResellerProfile(body)
      onUpdated(updated)
      setEditing(false)
    } catch (err) {
      setApiError(err?.message || 'Could not update profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SectionCard
      title="Reseller Profile"
      action={
        !editing && profile.status !== 'SUSPENDED' && (
          <button
            onClick={() => { setEditing(true); setApiError('') }}
            className="text-sm text-[#2864F0] font-medium hover:underline"
          >
            Edit
          </button>
        )
      }
    >
      {!editing ? (
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-3">
            <span className="text-[#52647D] w-32">Status</span>
            <span className={cls('px-3 py-1 rounded-full text-xs font-semibold', statusMeta.cls)}>
              {statusMeta.label}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[#52647D] w-32">Display name</span>
            <span className="font-medium text-[#101A30]">{profile.displayName}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[#52647D] w-32">Phone</span>
            <span className="text-[#101A30]">{profile.phone || '—'}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[#52647D] w-32">Applied on</span>
            <span className="text-[#101A30]">{formatDateTime(profile.createdAt)}</span>
          </div>
          {profile.status === 'PENDING' && (
            <p className="text-xs text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 mt-2">
              Your application is under review. You'll be able to place reselling orders once approved.
            </p>
          )}
          {profile.status === 'REJECTED' && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mt-2">
              Your application was not approved. Please contact support for more information.
            </p>
          )}
          {profile.status === 'SUSPENDED' && (
            <p className="text-xs text-gray-700 bg-gray-100 rounded-lg px-4 py-3 mt-2">
              Your reseller account is suspended. Please contact support.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={save} className="max-w-md space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#101A30] mb-1">Display name</label>
            <input value={displayName} onChange={e => setDisplayName(e.target.value)} className={inputCls(errors.displayName)} />
            <FieldError msg={errors.displayName} />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#101A30] mb-1">
              Phone <span className="text-[#52647D] font-normal">(optional)</span>
            </label>
            <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit mobile" className={inputCls(errors.phone)} />
            <FieldError msg={errors.phone} />
          </div>
          {apiError && <p className="text-sm text-red-600">{apiError}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="bg-[#2864F0] text-white px-6 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="px-6 py-2.5 rounded-lg text-sm border border-gray-200 text-[#52647D]">
              Cancel
            </button>
          </div>
        </form>
      )}
    </SectionCard>
  )
}

// ── Products tab ───────────────────────────────────────────────────────────

function ProductsTab() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})
  const [sharingId, setSharingId] = useState(null)
  const [shareMsg, setShareMsg] = useState({}) // { [productId]: string }

  const load = useCallback(async (p, q) => {
    setLoading(true)
    setError('')
    try {
      const data = await listResellerProducts({ page: p, limit: 12, search: q || undefined })
      setProducts(data.items || [])
      setPagination({ total: data.total, limit: data.limit || 12, page: data.page })
    } catch (err) {
      setError(err?.message || 'Could not load products')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(page, query) }, [page, query, load])

  const handleSearch = (e) => { e.preventDefault(); setPage(1); setQuery(search) }

  const handleShare = async (productId) => {
    setSharingId(productId)
    setShareMsg(prev => ({ ...prev, [productId]: '' }))
    try {
      const res = await createShare(productId)
      setShareMsg(prev => ({ ...prev, [productId]: `Share code: ${res?.share?.code || res?.code}` }))
    } catch (err) {
      setShareMsg(prev => ({ ...prev, [productId]: err?.message || 'Could not create share' }))
    } finally {
      setSharingId(null)
    }
  }

  const totalPages = pagination.total ? Math.ceil(pagination.total / (pagination.limit || 12)) : 1

  return (
    <SectionCard title="Products Available for Reselling">
      <form onSubmit={handleSearch} className="flex mb-5">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search products…"
          className="flex-1 min-w-0 px-4 py-2.5 bg-[#F0F0F8] border border-transparent focus:border-[#2864F0] rounded-l-lg outline-none text-sm"
        />
        <button type="submit" className="bg-[#2864F0] text-white px-4 rounded-r-lg hover:bg-[#2878C8]">
          <Search size={16} />
        </button>
      </form>

      {loading && <p className="text-sm text-[#52647D]">Loading products…</p>}
      {!loading && error && (
        <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error} <button onClick={() => load(page, query)} className="ml-2 underline font-medium">Retry</button>
        </div>
      )}
      {!loading && !error && products.length === 0 && (
        <p className="text-sm text-[#52647D] text-center py-8">No products found.</p>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {products.map(p => (
          <div key={p.id} className="border border-gray-100 rounded-xl overflow-hidden">
            {p.image?.url ? (
              <img src={p.image.url} alt={p.image.altText || p.name} className="w-full h-48 object-contain bg-white p-2" />
            ) : (
              <div className="w-full h-48 bg-[#F0F0F8] flex items-center justify-center text-[#52647D] text-xs">No image</div>
            )}
            <div className="p-3">
              <p className="font-medium text-[#101A30] text-sm truncate">{p.name}</p>
              {p.brand && <p className="text-xs text-[#52647D]">{p.brand}</p>}
              <p className="text-sm font-semibold text-[#101A30] mt-1">
                from {formatPrice(p.minPrice)}
              </p>
              <p className="text-xs text-[#52647D] mt-0.5">{p.variants?.length} variant{p.variants?.length !== 1 ? 's' : ''}</p>

              <div className="mt-3 flex flex-col gap-2">
                <Link
                  to={`/product/${p.id}`}
                  className="text-xs text-[#2864F0] font-medium hover:underline flex items-center gap-1"
                >
                  View product <ArrowRight size={12} />
                </Link>
                <button
                  disabled={sharingId === p.id}
                  onClick={() => handleShare(p.id)}
                  className="text-xs text-purple-600 font-medium border border-purple-200 rounded-lg px-3 py-1.5 hover:bg-purple-50 disabled:opacity-50"
                >
                  {sharingId === p.id ? 'Creating share…' : '+ Create share link'}
                </button>
                {shareMsg[p.id] && (
                  <p className={`text-xs mt-0.5 ${shareMsg[p.id].startsWith('Share code') ? 'text-green-700' : 'text-red-600'}`}>
                    {shareMsg[p.id]}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-[#52647D] disabled:opacity-40 hover:bg-[#F0F0F8]">Previous</button>
          <span className="text-sm text-[#52647D]">Page {page} of {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-[#52647D] disabled:opacity-40 hover:bg-[#F0F0F8]">Next</button>
        </div>
      )}
    </SectionCard>
  )
}

// ── Shares tab ─────────────────────────────────────────────────────────────

function SharesTab() {
  const [shares, setShares] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})
  const [copied, setCopied] = useState(null)

  const load = useCallback(async (p) => {
    setLoading(true)
    setError('')
    try {
      const data = await listShares({ page: p })
      setShares(data.items || [])
      setPagination({ total: data.total, limit: data.limit || 20, page: data.page })
    } catch (err) {
      setError(err?.message || 'Could not load shares')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(page) }, [page, load])

  const copy = (code) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(code)
      setTimeout(() => setCopied(null), 2000)
    })
  }

  const totalPages = pagination.total ? Math.ceil(pagination.total / (pagination.limit || 20)) : 1

  return (
    <SectionCard
      title="My Shares"
      action={
        <Link to="/reseller/products" className="text-sm text-[#2864F0] font-medium hover:underline">
          Browse products
        </Link>
      }
    >
      <p className="text-xs text-[#52647D] mb-4">Share codes link customers directly to your reselling price for a product.</p>

      {loading && <p className="text-sm text-[#52647D]">Loading shares…</p>}
      {!loading && error && (
        <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error} <button onClick={() => load(page)} className="ml-2 underline font-medium">Retry</button>
        </div>
      )}
      {!loading && !error && shares.length === 0 && (
        <div className="text-center py-8 border border-dashed border-gray-200 rounded-lg">
          <p className="text-sm text-[#52647D]">No share links yet.</p>
          <p className="text-xs text-[#52647D] mt-1">Go to the Products tab to create your first share.</p>
        </div>
      )}

      <div className="space-y-3">
        {shares.map(s => (
          <div key={s.id} className="border border-gray-100 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium text-[#101A30] text-sm">{s.product?.name}</p>
              <p className="text-xs text-[#52647D] mt-0.5">Code: <span className="font-mono font-semibold">{s.code}</span></p>
              <p className="text-xs text-[#52647D]">Created {formatDateTime(s.createdAt)}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs px-2 py-0.5 rounded-full border font-semibold ${s.isActive ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                {s.isActive ? 'Active' : 'Inactive'}
              </span>
              <button
                onClick={() => copy(s.code)}
                className="text-xs text-[#2864F0] border border-[#2864F0]/30 px-3 py-1.5 rounded-lg font-medium hover:bg-[#F0F0F8]"
              >
                {copied === s.code ? 'Copied!' : 'Copy code'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-[#52647D] disabled:opacity-40 hover:bg-[#F0F0F8]">Previous</button>
          <span className="text-sm text-[#52647D]">Page {page} of {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-[#52647D] disabled:opacity-40 hover:bg-[#F0F0F8]">Next</button>
        </div>
      )}
    </SectionCard>
  )
}

// ── Earnings tab ───────────────────────────────────────────────────────────

function EarningsTab() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getEarningsSummary()
      setSummary(data)
    } catch (err) {
      setError(err?.message || 'Could not load earnings')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const cards = summary ? [
    { label: 'Pending', value: summary.pending, hint: 'Awaiting delivery confirmation', color: 'text-yellow-700' },
    { label: 'Available', value: summary.available, hint: 'Ready for settlement', color: 'text-blue-700' },
    { label: 'In Settlement', value: summary.inSettlement, hint: 'Payout in progress', color: 'text-indigo-700' },
    { label: 'Paid', value: summary.paid, hint: 'Settled by QNAYDS', color: 'text-green-700' },
    { label: 'Cancelled', value: summary.cancelled, hint: 'From returns/cancellations', color: 'text-gray-600' },
  ] : []

  return (
    <SectionCard title="Earnings Summary">
      <p className="text-xs text-[#52647D] mb-5">
        Earnings are created when you place a reselling order. They become available for settlement
        only after QNAYDS confirms delivery. Backend is the single source of truth — delivery alone
        does not mark an earning as settled.
      </p>

      {loading && <p className="text-sm text-[#52647D]">Loading earnings…</p>}
      {!loading && error && (
        <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error} <button onClick={load} className="ml-2 underline font-medium">Retry</button>
        </div>
      )}

      {!loading && !error && summary && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-5">
            {cards.map(c => (
              <div key={c.label} className="border border-gray-100 rounded-lg p-4">
                <p className="text-xs text-[#52647D]">{c.label}</p>
                <p className={`text-xl font-bold mt-1 ${c.color}`}>{formatPrice(c.value)}</p>
                <p className="text-[11px] text-[#52647D] mt-1">{c.hint}</p>
              </div>
            ))}
          </div>

          {Number(summary.adjusted) !== 0 && (
            <p className="text-sm text-[#52647D] mb-4">
              Adjustments (returns / reversals):{' '}
              <span className="font-medium text-[#101A30]">{formatPrice(summary.adjusted)}</span>
            </p>
          )}

          <div className="flex gap-3 mt-4">
            <Link
              to="/orders"
              className="text-sm text-[#2864F0] font-medium border border-[#2864F0]/30 px-4 py-2.5 rounded-lg hover:bg-[#F0F0F8]"
            >
              View all orders
            </Link>
            <Link
              to="/reseller/orders"
              className="text-sm text-purple-600 font-medium border border-purple-200 px-4 py-2.5 rounded-lg hover:bg-purple-50"
            >
              View reselling orders
            </Link>
          </div>
        </>
      )}
    </SectionCard>
  )
}

// ── Settlements tab ────────────────────────────────────────────────────────

function SettlementsTab() {
  const [settlements, setSettlements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})
  const [statusFilter, setStatusFilter] = useState('')
  const [requesting, setRequesting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [requestSuccess, setRequestSuccess] = useState('')

  const load = useCallback(async (p, status) => {
    setLoading(true)
    setError('')
    try {
      const data = await listSettlements({ page: p, status: status || undefined })
      setSettlements(data.items || [])
      setPagination(data.pagination || {})
    } catch (err) {
      setError(err?.message || 'Could not load settlements')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(page, statusFilter) }, [page, statusFilter, load])

  const handleRequest = async () => {
    setRequesting(true)
    setRequestError('')
    setRequestSuccess('')
    try {
      await requestSettlement()
      setRequestSuccess('Settlement requested successfully. We will process it shortly.')
      load(1, statusFilter)
    } catch (err) {
      setRequestError(err?.message || 'Could not request settlement')
    } finally {
      setRequesting(false)
    }
  }

  const STATUS_FILTERS = [
    { key: '', label: 'All' },
    { key: 'REQUESTED', label: 'Requested' },
    { key: 'APPROVED', label: 'Approved' },
    { key: 'PROCESSING', label: 'Processing' },
    { key: 'PAID', label: 'Paid' },
    { key: 'REJECTED', label: 'Rejected' },
    { key: 'FAILED', label: 'Failed' },
  ]

  const totalPages = pagination.totalPages || 1

  return (
    <SectionCard
      title="Settlements"
      action={
        <button
          onClick={handleRequest}
          disabled={requesting}
          className="text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-lg disabled:opacity-50"
        >
          {requesting ? 'Requesting…' : 'Request Payout'}
        </button>
      }
    >
      <p className="text-xs text-[#52647D] mb-4">
        Request a payout of your available earnings. A verified primary bank account is required.
        Payouts are processed by QNAYDS.
      </p>

      {requestSuccess && (
        <div className="mb-4 bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm">
          {requestSuccess}
        </div>
      )}
      {requestError && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
          {requestError}
        </div>
      )}

      {/* Status filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        {STATUS_FILTERS.map(f => (
          <button
            key={f.key || 'all'}
            onClick={() => { setStatusFilter(f.key); setPage(1) }}
            className={`px-3 py-1 rounded-full text-xs font-medium border ${
              statusFilter === f.key
                ? 'bg-[#2864F0] text-white border-[#2864F0]'
                : 'bg-white text-[#52647D] border-gray-200 hover:bg-[#F0F0F8]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <p className="text-sm text-[#52647D]">Loading settlements…</p>}
      {!loading && error && (
        <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error} <button onClick={() => load(page, statusFilter)} className="ml-2 underline font-medium">Retry</button>
        </div>
      )}
      {!loading && !error && settlements.length === 0 && (
        <div className="text-center py-8 border border-dashed border-gray-200 rounded-lg">
          <p className="text-sm text-[#52647D]">No settlements yet.</p>
        </div>
      )}

      <div className="space-y-3">
        {settlements.map(s => {
          const meta = SETTLEMENT_STATUS[s.status] || { label: formatStatusText(s.status), chip: 'bg-gray-100 text-gray-600 border-gray-200' }
          return (
            <div key={s.id} className="border border-gray-100 rounded-lg p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#101A30]">{formatPrice(s.totalAmount)}</p>
                  <p className="text-xs text-[#52647D] mt-0.5">Requested {formatDateTime(s.requestedAt)}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${meta.chip}`}>{meta.label}</span>
              </div>
              <div className="mt-2 text-sm text-[#52647D] space-y-0.5">
                {s.processedAt && <p>Processed {formatDateTime(s.processedAt)}</p>}
                {s.paymentReference && <p>Ref: <span className="font-medium text-[#101A30]">{s.paymentReference}</span></p>}
                {s.method && <p>Method: {formatStatusText(s.method)}</p>}
                {s.bankAccount && (
                  <p>
                    {s.bankAccount.bankName ? `${s.bankAccount.bankName}, ` : ''}
                    ****{s.bankAccount.accountLast4}
                  </p>
                )}
                {s.rejectionReason && <p className="text-red-600">Rejected: {s.rejectionReason}</p>}
                {s.failureReason && <p className="text-red-600">Failed: {s.failureReason}</p>}
              </div>
            </div>
          )
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-[#52647D] disabled:opacity-40 hover:bg-[#F0F0F8]">Previous</button>
          <span className="text-sm text-[#52647D]">Page {page} of {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-[#52647D] disabled:opacity-40 hover:bg-[#F0F0F8]">Next</button>
        </div>
      )}
    </SectionCard>
  )
}

// ── Bank Accounts tab ──────────────────────────────────────────────────────

const emptyBankForm = { accountHolderName: '', accountNumber: '', ifsc: '', bankName: '', upiId: '' }

function BankAccountsTab() {
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyBankForm)
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [editId, setEditId] = useState(null)
  const [actionLoading, setActionLoading] = useState(null)
  const [actionError, setActionError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listBankAccounts()
      setAccounts(data || [])
    } catch (err) {
      setError(err?.message || 'Could not load bank accounts')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const validateForm = () => {
    const e = {}
    if (!form.accountHolderName.trim() || form.accountHolderName.trim().length < 2) e.accountHolderName = 'Min 2 characters'
    if (editId === null && !/^\d{9,18}$/.test(form.accountNumber.trim())) e.accountNumber = 'Enter a valid account number (9–18 digits)'
    if (!/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(form.ifsc.trim())) e.ifsc = 'Enter a valid IFSC code'
    if (form.upiId.trim() && !/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(form.upiId.trim())) {
      e.upiId = 'Enter a valid UPI ID (e.g. name@upi)'
    }
    setFormErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (ev) => {
    ev.preventDefault()
    if (!validateForm()) return
    setSaving(true)
    setSaveError('')
    try {
      if (editId) {
        const body = {}
        if (form.accountHolderName.trim()) body.accountHolderName = form.accountHolderName.trim()
        if (form.accountNumber.trim()) body.accountNumber = form.accountNumber.trim()
        if (form.ifsc.trim()) body.ifsc = form.ifsc.trim().toUpperCase()
        if (form.bankName.trim() !== undefined) body.bankName = form.bankName.trim() || null
        body.upiId = form.upiId.trim() || null
        await updateBankAccount(editId, body)
      } else {
        const body = {
          accountHolderName: form.accountHolderName.trim(),
          accountNumber: form.accountNumber.trim(),
          ifsc: form.ifsc.trim().toUpperCase(),
        }
        if (form.bankName.trim()) body.bankName = form.bankName.trim()
        if (form.upiId.trim()) body.upiId = form.upiId.trim()
        await createBankAccount(body)
      }
      setForm(emptyBankForm)
      setShowForm(false)
      setEditId(null)
      await load()
    } catch (err) {
      setSaveError(err?.message || 'Could not save bank account')
    } finally {
      setSaving(false)
    }
  }

  const handleSetPrimary = async (id) => {
    setActionLoading(id + '_primary')
    setActionError('')
    try {
      await setPrimaryBankAccount(id)
      await load()
    } catch (err) {
      setActionError(err?.message || 'Could not set as primary')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this bank account?')) return
    setActionLoading(id + '_delete')
    setActionError('')
    try {
      await deleteBankAccount(id)
      await load()
    } catch (err) {
      setActionError(err?.message || 'Could not delete bank account')
    } finally {
      setActionLoading(null)
    }
  }

  const startEdit = (acc) => {
    setEditId(acc.id)
    setForm({ accountHolderName: acc.accountHolderName, accountNumber: '', ifsc: acc.ifsc, bankName: acc.bankName || '', upiId: acc.upiId || '' })
    setFormErrors({})
    setSaveError('')
    setShowForm(true)
  }

  return (
    <SectionCard
      title="Bank Accounts"
      action={
        !showForm && (
          <button
            onClick={() => { setShowForm(true); setEditId(null); setForm(emptyBankForm); setFormErrors({}); setSaveError('') }}
            className="flex items-center gap-1.5 text-sm text-white bg-[#2864F0] hover:bg-[#2878C8] px-4 py-2 rounded-lg font-medium"
          >
            <Plus size={14} /> Add account
          </button>
        )
      }
    >
      <p className="text-xs text-[#52647D] mb-5">
        A verified primary bank account is required to request a settlement payout. Accounts
        are verified by QNAYDS.
      </p>

      {actionError && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {actionError}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="border border-gray-100 rounded-xl p-5 mb-5 max-w-md space-y-4">
          <h3 className="font-semibold text-[#101A30] text-sm">{editId ? 'Edit Bank Account' : 'Add Bank Account'}</h3>
          <div>
            <label className="block text-sm font-medium text-[#101A30] mb-1">Account holder name</label>
            <input value={form.accountHolderName} onChange={e => setForm(f => ({...f, accountHolderName: e.target.value}))} className={inputCls(formErrors.accountHolderName)} placeholder="As per bank records" />
            <FieldError msg={formErrors.accountHolderName} />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#101A30] mb-1">
              Account number {editId && <span className="text-[#52647D] font-normal">(leave blank to keep existing)</span>}
            </label>
            <input value={form.accountNumber} onChange={e => setForm(f => ({...f, accountNumber: e.target.value}))} className={inputCls(formErrors.accountNumber)} placeholder="9–18 digit account number" />
            <FieldError msg={formErrors.accountNumber} />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#101A30] mb-1">IFSC code</label>
            <input value={form.ifsc} onChange={e => setForm(f => ({...f, ifsc: e.target.value.toUpperCase()}))} className={inputCls(formErrors.ifsc)} placeholder="e.g. SBIN0001234" />
            <FieldError msg={formErrors.ifsc} />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#101A30] mb-1">
              Bank name <span className="text-[#52647D] font-normal">(optional)</span>
            </label>
            <input value={form.bankName} onChange={e => setForm(f => ({...f, bankName: e.target.value}))} className={inputCls(false)} placeholder="e.g. State Bank of India" />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#101A30] mb-1">
              UPI ID <span className="text-[#52647D] font-normal">(optional)</span>
            </label>
            <input value={form.upiId} onChange={e => setForm(f => ({...f, upiId: e.target.value}))} className={inputCls(formErrors.upiId)} placeholder="e.g. name@upi" />
            <FieldError msg={formErrors.upiId} />
          </div>
          {saveError && <p className="text-sm text-red-600">{saveError}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className="bg-[#2864F0] text-white px-6 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50">
              {saving ? 'Saving…' : editId ? 'Update' : 'Add Account'}
            </button>
            <button type="button" onClick={() => { setShowForm(false); setEditId(null) }} className="px-6 py-2.5 rounded-lg text-sm border border-gray-200 text-[#52647D]">
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <p className="text-sm text-[#52647D]">Loading bank accounts…</p>}
      {!loading && error && (
        <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error} <button onClick={load} className="ml-2 underline font-medium">Retry</button>
        </div>
      )}
      {!loading && !error && accounts.length === 0 && (
        <div className="text-center py-8 border border-dashed border-gray-200 rounded-lg">
          <p className="text-sm text-[#52647D]">No bank accounts added yet.</p>
        </div>
      )}

      <div className="space-y-3">
        {accounts.map(acc => {
          const vMeta = VERIFY_BADGE[acc.verificationStatus] || { cls: 'bg-gray-100 text-gray-600 border-gray-200', label: acc.verificationStatus }
          return (
            <div key={acc.id} className="border border-gray-100 rounded-xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-[#101A30] text-sm">{acc.accountHolderName}</p>
                    {acc.isPrimary && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-yellow-700 bg-yellow-50 border border-yellow-200 px-2 py-0.5 rounded-full">
                        <Star size={10} /> Primary
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#52647D] mt-0.5">
                    {acc.bankName ? `${acc.bankName} · ` : ''}****{acc.accountLast4} · {acc.ifsc}
                  </p>
                  {acc.upiId && (
                    <p className="text-xs text-[#52647D] mt-0.5">UPI: {acc.upiId}</p>
                  )}
                </div>
                <span className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${vMeta.cls}`}>{vMeta.label}</span>
              </div>
              {acc.rejectionReason && (
                <p className="text-xs text-red-600 mb-2">Rejected: {acc.rejectionReason}</p>
              )}
              <div className="flex flex-wrap gap-2 mt-2">
                <button onClick={() => startEdit(acc)} className="text-xs text-[#2864F0] border border-[#2864F0]/30 px-3 py-1.5 rounded-lg font-medium hover:bg-[#F0F0F8]">
                  Edit
                </button>
                {!acc.isPrimary && acc.verificationStatus === 'VERIFIED' && (
                  <button
                    disabled={actionLoading === acc.id + '_primary'}
                    onClick={() => handleSetPrimary(acc.id)}
                    className="text-xs text-purple-600 border border-purple-200 px-3 py-1.5 rounded-lg font-medium hover:bg-purple-50 disabled:opacity-50"
                  >
                    {actionLoading === acc.id + '_primary' ? 'Setting…' : 'Set as primary'}
                  </button>
                )}
                <button
                  disabled={actionLoading === acc.id + '_delete'}
                  onClick={() => handleDelete(acc.id)}
                  className="text-xs text-red-600 border border-red-200 px-3 py-1.5 rounded-lg font-medium hover:bg-red-50 disabled:opacity-50 flex items-center gap-1"
                >
                  <Trash2 size={11} />
                  {actionLoading === acc.id + '_delete' ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </SectionCard>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function ResellerHub() {
  const navigate = useNavigate()
  const [phase, setPhase] = useState('loading') // loading | no-profile | pending | approved
  const [profile, setProfile] = useState(null)
  const [activeTab, setActiveTab] = useState('profile')

  useEffect(() => {
    const token = sessionStorage.getItem('accessToken')
    if (!token) { navigate('/login'); return }

    getResellerProfile()
      .then(p => {
        setProfile(p)
        setPhase(p.status === 'APPROVED' ? 'approved' : 'pending')
        // Update the cache based on actual profile status
        if (p.status === 'APPROVED') setCachedResellerStatus('approved')
        else setCachedResellerStatus('none')
      })
      .catch(err => {
        if (err?.status === 404) setPhase('no-profile')
        else setPhase('error')
      })
  }, [navigate])

  const handleApplied = (p) => {
    setProfile(p)
    if (p.status === 'APPROVED') {
      setCachedResellerStatus('approved')
      setPhase('approved')
    } else {
      setCachedResellerStatus('none')
      setPhase('pending')
    }
  }

  const handleUpdated = (p) => {
    setProfile(p)
    if (p.status === 'APPROVED') setCachedResellerStatus('approved')
  }

  if (phase === 'loading') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F0F0F8]">
        <p className="text-[#52647D]">Loading reseller hub…</p>
      </div>
    )
  }

  return (
    <div className="bg-[#F0F0F8] min-h-screen py-6 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Breadcrumb */}
        <p className="text-xs text-[#52647D] mb-4">
          <Link to="/" className="hover:text-[#2864F0]">Home</Link>
          {' > '}
          <Link to="/customer" className="hover:text-[#2864F0]">My Account</Link>
          {' > '}
          <span>Reseller Hub</span>
        </p>

        <div className="flex flex-wrap items-center gap-3 mb-6">
          <h1 className="text-2xl font-bold text-[#101A30]">Reseller Hub</h1>
          {phase !== 'no-profile' && <ResellingBadge />}
        </div>

        {/* Not applied yet */}
        {phase === 'no-profile' && (
          <div className="bg-white rounded-xl shadow-sm p-6">
            <ApplyForm onSuccess={handleApplied} />
          </div>
        )}

        {/* Applied but not approved — show profile only */}
        {phase === 'pending' && profile && (
          <div className="space-y-5">
            <ProfileTab profile={profile} onUpdated={handleUpdated} />
            <div className="bg-white rounded-xl shadow-sm p-6 text-center">
              <p className="text-sm text-[#52647D]">
                Full reseller features (products, shares, orders, earnings, settlements) will be
                available once your profile is approved by QNAYDS.
              </p>
              <Link to="/orders" className="inline-block mt-3 text-sm text-[#2864F0] font-medium hover:underline">
                View your orders
              </Link>
            </div>
          </div>
        )}

        {/* Approved — full hub with tabs */}
        {phase === 'approved' && profile && (
          <>
            {/* Tab bar */}
            <div className="flex overflow-x-auto gap-1 bg-white rounded-xl shadow-sm p-1.5 mb-5">
              {TABS.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition ${
                    activeTab === tab.key
                      ? 'bg-purple-600 text-white'
                      : 'text-[#52647D] hover:bg-[#F0F0F8]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'profile'     && <ProfileTab profile={profile} onUpdated={handleUpdated} />}
            {activeTab === 'products'    && <ProductsTab />}
            {activeTab === 'shares'      && <SharesTab />}
            {activeTab === 'earnings'    && <EarningsTab />}
            {activeTab === 'settlements' && <SettlementsTab />}
            {activeTab === 'bank'        && <BankAccountsTab />}
          </>
        )}
      </div>
    </div>
  )
}
