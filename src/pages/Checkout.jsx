// src/pages/Checkout.jsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../services/api';

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

// Backend replies like { success, data }. This works whether apiRequest
// returns the full reply or only `data`.
const unwrap = (res) => (res && res.data !== undefined ? res.data : res);

// NOTE: if your apiRequest already does JSON.stringify(options.body)
// internally, change this to:  const toBody = (obj) => obj;
const toBody = (obj) => JSON.stringify(obj);

// Existing UI support only (not a backend rule). COD is live, online is
// "coming soon" exactly like the old checkout. When online payment is
// ready, set enabled: true here.
const PAYMENT_OPTIONS = [
  { value: 'COD', label: 'Cash on delivery', enabled: true },
  { value: 'ONLINE', label: 'Online payment', enabled: false, note: 'Coming soon' },
];

const PHONE_RE = /^[6-9]\d{9}$/;
const PIN_RE = /^\d{6}$/;
const MARGIN_RE = /^\d+(\.\d{1,2})?$/;

const EMPTY_ADDRESS = {
  recipientName: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
};

function money(value, currency = 'INR') {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(n);
  } catch {
    return n.toFixed(2);
  }
}

function humanize(text) {
  if (!text) return '';
  const s = String(text).replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Format-only check (blank / negative / not a number / too many decimals)
function marginFormatError(raw) {
  const v = raw.trim();
  if (v === '') return 'Enter your margin per unit.';
  if (v.startsWith('-')) return 'Margin cannot be negative.';
  if (!MARGIN_RE.test(v)) return 'Enter a number with up to 2 decimal places.';
  return '';
}

const normalizeMargin = (raw) => Number(raw.trim()).toFixed(2);

function validateAddress(f) {
  const e = {};
  if (!f.recipientName.trim()) e.recipientName = 'Enter the recipient name.';
  if (!PHONE_RE.test(f.phone.trim())) e.phone = 'Enter a valid 10-digit mobile number.';
  if (!f.addressLine1.trim()) e.addressLine1 = 'Enter the address.';
  if (!f.city.trim()) e.city = 'Enter the city.';
  if (!f.state.trim()) e.state = 'Enter the state.';
  if (!PIN_RE.test(f.postalCode.trim())) e.postalCode = 'Enter a valid 6-digit PIN code.';
  return e;
}

const inputCls =
  'w-full rounded-lg border border-[#C9D2E3] bg-white px-3 py-2.5 text-sm text-[#101A30] ' +
  'placeholder:text-[#8A98AE] focus:border-[#2864F0] focus:outline-none focus:ring-2 focus:ring-[#2864F0]/20';

/* ------------------------------------------------------------------ */
/* Presentational pieces                                               */
/* ------------------------------------------------------------------ */

function Section({ step, title, children }) {
  return (
    <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold text-[#101A30]">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2864F0] text-sm text-white">
          {step}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ErrorBox({ children, onRetry }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{children}</div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 font-medium underline"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

function Field({ label, error, children, id }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-[#101A30]">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function PriceRow({ label, value, hint, strong }) {
  return (
    <div
      className={`flex items-start justify-between gap-4 py-1.5 text-sm ${
        strong ? 'border-t border-[#E3E8F2] pt-3 text-base font-semibold text-[#101A30]' : 'text-[#52647D]'
      }`}
    >
      <span>
        {label}
        {hint && <span className="block text-xs text-[#8A98AE]">{hint}</span>}
      </span>
      <span className={strong ? '' : 'text-[#101A30]'}>{value}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Checkout() {
  const navigate = useNavigate();

  // data
  const [cart, setCart] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // address
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addrForm, setAddrForm] = useState(EMPTY_ADDRESS);
  const [addrErrors, setAddrErrors] = useState({});
  const [addrSaving, setAddrSaving] = useState(false);
  const [addrApiError, setAddrApiError] = useState('');

  // payment + reselling
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [isReselling, setIsReselling] = useState(false);
  const [marginInput, setMarginInput] = useState('');
  const [marginTouched, setMarginTouched] = useState(false);

  // backend quote
  const [quote, setQuote] = useState(null); // { key, data }
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [serverMarginError, setServerMarginError] = useState('');
  const [retryTick, setRetryTick] = useState(0);
  const quoteReq = useRef(0);

  // submit
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const keyRef = useRef(null); // { sig, key }
  const [submitError, setSubmitError] = useState('');
  const [result, setResult] = useState(null);

  /* ---------------- load cart + addresses ---------------- */

  const parseAddresses = (res) => {
    const d = unwrap(res);
    if (Array.isArray(d)) return d;
    return d?.addresses ?? d?.items ?? [];
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [cartRes, addrRes] = await Promise.all([
        apiRequest('/cart'),
        apiRequest('/addresses'),
      ]);
      const cartData = unwrap(cartRes);
      const c = cartData?.cart ?? cartData;
      const list = parseAddresses(addrRes);
      setCart(c);
      setAddresses(list);
      setSelectedAddressId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        const def = list.find((a) => a.isDefault) ?? list[0];
        return def ? def.id : '';
      });
      if (list.length === 0) setShowAddForm(true);
    } catch (err) {
      setLoadError(err.message || 'Could not load your checkout details.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  /* ---------------- derived values ---------------- */

  const items = cart?.items ?? [];
  const cartSig = cart
    ? `${items.map((i) => `${i.id ?? i.product?.id}:${i.quantity}`).join(',')}|${cart.subtotal}`
    : '';
  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || null;
  const paymentOption = PAYMENT_OPTIONS.find((p) => p.value === paymentMethod);

  const formatErr = isReselling ? marginFormatError(marginInput) : '';
  const maxPerUnit = quote?.data?.maxMarginPerUnit;
  const maxErr =
    isReselling && !formatErr && maxPerUnit != null && Number(marginInput) > Number(maxPerUnit)
      ? `Margin cannot be more than ${money(maxPerUnit, quote?.data?.currency)} per unit.`
      : '';
  const marginClientError = formatErr || maxErr;
  const marginShownError =
    (marginTouched || marginInput !== '' ? marginClientError : '') || serverMarginError;

  const quoteKey = isReselling
    ? `${formatErr ? '' : normalizeMargin(marginInput)}|${cartSig}`
    : null;
  const quoteFresh = !!quote && quote.key === quoteKey;
  const q = quoteFresh ? quote.data : null;

  /* ---------------- re-quote on margin / cart change ---------------- */

  useEffect(() => {
    if (!isReselling || !cart || items.length === 0) {
      quoteReq.current += 1;
      setQuote(null);
      setQuoteError('');
      setServerMarginError('');
      setQuoteLoading(false);
      return undefined;
    }

    const id = ++quoteReq.current;
    setQuoteLoading(true);
    setQuoteError('');
    setServerMarginError('');

    const timer = setTimeout(async () => {
      try {
        const body = formatErr ? {} : { resellerMargin: normalizeMargin(marginInput) };
        const res = await apiRequest('/checkout/quote', {
          method: 'POST',
          body: toBody(body),
        });
        if (id !== quoteReq.current) return;
        setQuote({ key: quoteKey, data: unwrap(res) });
      } catch (err) {
        if (id !== quoteReq.current) return;
        if (err.status === 400 && /margin/i.test(err.message || '')) {
          setServerMarginError(err.message);
        } else {
          setQuoteError(err.message || 'Could not get the price. Please try again.');
        }
      } finally {
        if (id === quoteReq.current) setQuoteLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReselling, marginInput, cartSig, retryTick]);

  /* ---------------- address actions ---------------- */

  const setAddrField = (name) => (e) => {
    setAddrForm((f) => ({ ...f, [name]: e.target.value }));
    setAddrErrors((er) => ({ ...er, [name]: undefined }));
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    if (addrSaving) return;
    const errs = validateAddress(addrForm);
    setAddrErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setAddrSaving(true);
    setAddrApiError('');
    try {
      const body = {
        recipientName: addrForm.recipientName.trim(),
        phone: addrForm.phone.trim(),
        addressLine1: addrForm.addressLine1.trim(),
        city: addrForm.city.trim(),
        state: addrForm.state.trim(),
        postalCode: addrForm.postalCode.trim(),
        country: 'India',
      };
      if (addrForm.addressLine2.trim()) body.addressLine2 = addrForm.addressLine2.trim();

      const res = await apiRequest('/addresses', { method: 'POST', body: toBody(body) });
      const created = unwrap(res);
      const newId = created?.id ?? created?.address?.id;

      const listRes = await apiRequest('/addresses');
      const list = parseAddresses(listRes);
      setAddresses(list);
      setSelectedAddressId(newId && list.some((a) => a.id === newId) ? newId : list[list.length - 1]?.id ?? '');
      setAddrForm(EMPTY_ADDRESS);
      setShowAddForm(false);
    } catch (err) {
      setAddrApiError(err.message || 'Could not save the address.');
    } finally {
      setAddrSaving(false);
    }
  };

  /* ---------------- reselling toggle ---------------- */

  const chooseReselling = (yes) => {
    setIsReselling(yes);
    setSubmitError('');
    if (!yes) {
      setMarginInput('');
      setMarginTouched(false);
    }
  };

  /* ---------------- place order ---------------- */

  const cartOk = items.length > 0 && !cart?.hasIssues;
  const resellingReady =
    !isReselling ||
    (!marginClientError && !serverMarginError && quoteFresh && !quoteLoading && !quoteError);
  const canSubmit =
    cartOk && !!selectedAddressId && !!paymentOption?.enabled && resellingReady && !submitting;

  const handlePlaceOrder = async () => {
    if (submittingRef.current) return;
    if (isReselling) setMarginTouched(true);
    if (!canSubmit) return;

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError('');

    const payload = { addressId: selectedAddressId, paymentMethod };
    if (isReselling) {
      payload.isReselling = true;
      payload.resellerMargin = normalizeMargin(marginInput);
    }

    // Same payload on a retry => same Idempotency-Key (safe after a network failure)
    const sig = JSON.stringify(payload);
    if (!keyRef.current || keyRef.current.sig !== sig) {
      keyRef.current = { sig, key: crypto.randomUUID() };
    }

    try {
      const res = await apiRequest('/checkout', {
        method: 'POST',
        headers: { 'Idempotency-Key': keyRef.current.key },
        body: toBody(payload),
      });
      const data = unwrap(res);
      if (!data?.order) {
        throw new Error('The server did not confirm the order. Please check My Orders before trying again.');
      }
      keyRef.current = null;
      setResult({ order: data.order, payment: data.payment ?? null, wasReselling: isReselling });
    } catch (err) {
      // 4xx = rejected, so next try gets a fresh key. Network/5xx keeps the key.
      if (err.status && err.status < 500) keyRef.current = null;
      if (err.status === 400 && /margin/i.test(err.message || '')) {
        setServerMarginError(err.message);
      }
      setSubmitError(err.message || 'Could not place the order. Please try again.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  /* ================================================================ */
  /* Render                                                           */
  /* ================================================================ */

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F0F0F8]">
        <Loader2 className="h-8 w-8 animate-spin text-[#2864F0]" aria-label="Loading checkout" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-[#F0F0F8] px-4 py-10">
        <div className="mx-auto max-w-xl">
          <ErrorBox onRetry={loadAll}>{loadError}</ErrorBox>
        </div>
      </div>
    );
  }

  /* ---------------- success (only after backend confirmation) ---------------- */
  if (result) {
    const { order, payment, wasReselling } = result;
    const cur = order.currency || 'INR';
    const paymentStatus = payment?.status ?? null;
    return (
      <div className="bg-[#F0F0F8] px-4 py-10">
        <div className="mx-auto max-w-xl rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <CheckCircle2 className="h-8 w-8 text-green-600" />
            <h1 className="text-xl font-semibold text-[#101A30]">Order placed</h1>
          </div>
          <dl className="divide-y divide-[#E3E8F2] text-sm">
            <div className="flex justify-between py-2">
              <dt className="text-[#52647D]">Order number</dt>
              <dd className="font-medium text-[#101A30]">{order.orderNumber ?? order.id}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#52647D]">Order status</dt>
              <dd className="font-medium text-[#101A30]">{humanize(order.status)}</dd>
            </div>
            {paymentStatus && (
              <div className="flex justify-between py-2">
                <dt className="text-[#52647D]">Payment status</dt>
                <dd className="font-medium text-[#101A30]">{humanize(paymentStatus)}</dd>
              </div>
            )}
            <div className="flex justify-between py-2">
              <dt className="text-[#52647D]">Payment method</dt>
              <dd className="font-medium text-[#101A30]">{paymentOption?.label ?? paymentMethod}</dd>
            </div>
            {wasReselling && (
              <>
                <div className="flex justify-between py-2">
                  <dt className="text-[#52647D]">Shipping</dt>
                  <dd className="font-medium text-[#101A30]">{money(order.shippingCharge, cur)}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-[#52647D]">Reseller margin</dt>
                  <dd className="font-medium text-[#101A30]">{money(order.resellerMarginTotal, cur)}</dd>
                </div>
              </>
            )}
            <div className="flex justify-between py-2 text-base">
              <dt className="font-semibold text-[#101A30]">Total</dt>
              <dd className="font-semibold text-[#101A30]">{money(order.totalAmount, cur)}</dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="mt-6 w-full rounded-lg bg-[#2864F0] py-3 text-sm font-semibold text-white hover:bg-[#1F52C8]"
          >
            View my orders
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- empty cart ---------------- */
  if (items.length === 0) {
    return (
      <div className="bg-[#F0F0F8] px-4 py-16 text-center">
        <p className="text-[#101A30]">Your cart is empty.</p>
        <Link to="/" className="mt-3 inline-block text-sm font-medium text-[#2864F0] underline">
          Continue shopping
        </Link>
      </div>
    );
  }

  const cur = q?.currency || 'INR';

  return (
    <div className="bg-[#F0F0F8] px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <h1 className="mb-6 text-2xl font-bold text-[#101A30]">Checkout</h1>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* ---------------- left column ---------------- */}
          <div className="space-y-6">
            {/* 1. Address */}
            <Section step={1} title="Delivery address">
              {addresses.length > 0 && (
                <div role="radiogroup" aria-label="Delivery address" className="space-y-3">
                  {addresses.map((a) => (
                    <label
                      key={a.id}
                      className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${
                        selectedAddressId === a.id
                          ? 'border-[#2864F0] bg-[#2864F0]/5'
                          : 'border-[#C9D2E3]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="address"
                        className="mt-1 accent-[#2864F0]"
                        checked={selectedAddressId === a.id}
                        onChange={() => setSelectedAddressId(a.id)}
                      />
                      <span className="text-[#52647D]">
                        <span className="block font-medium text-[#101A30]">
                          {a.recipientName} · {a.phone}
                        </span>
                        {a.addressLine1}
                        {a.addressLine2 ? `, ${a.addressLine2}` : ''}, {a.city}, {a.state} –{' '}
                        {a.postalCode}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {!showAddForm && (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-[#2864F0]"
                >
                  <Plus className="h-4 w-4" /> Add a new address
                </button>
              )}

              {showAddForm && (
                <form onSubmit={handleSaveAddress} noValidate className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field id="a-name" label="Recipient name" error={addrErrors.recipientName}>
                      <input id="a-name" className={inputCls} value={addrForm.recipientName} onChange={setAddrField('recipientName')} />
                    </Field>
                    <Field id="a-phone" label="Mobile number" error={addrErrors.phone}>
                      <input id="a-phone" inputMode="numeric" maxLength={10} className={inputCls} value={addrForm.phone} onChange={setAddrField('phone')} />
                    </Field>
                  </div>
                  <Field id="a-l1" label="Address line 1" error={addrErrors.addressLine1}>
                    <input id="a-l1" className={inputCls} value={addrForm.addressLine1} onChange={setAddrField('addressLine1')} />
                  </Field>
                  <Field id="a-l2" label="Address line 2 (optional)">
                    <input id="a-l2" className={inputCls} value={addrForm.addressLine2} onChange={setAddrField('addressLine2')} />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field id="a-city" label="City" error={addrErrors.city}>
                      <input id="a-city" className={inputCls} value={addrForm.city} onChange={setAddrField('city')} />
                    </Field>
                    <Field id="a-state" label="State" error={addrErrors.state}>
                      <input id="a-state" className={inputCls} value={addrForm.state} onChange={setAddrField('state')} />
                    </Field>
                    <Field id="a-pin" label="PIN code" error={addrErrors.postalCode}>
                      <input id="a-pin" inputMode="numeric" maxLength={6} className={inputCls} value={addrForm.postalCode} onChange={setAddrField('postalCode')} />
                    </Field>
                  </div>
                  {addrApiError && <ErrorBox>{addrApiError}</ErrorBox>}
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      disabled={addrSaving}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2864F0] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1F52C8] disabled:opacity-60"
                    >
                      {addrSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                      Save address
                    </button>
                    {addresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddForm(false);
                          setAddrErrors({});
                          setAddrApiError('');
                        }}
                        className="rounded-lg border border-[#C9D2E3] px-4 py-2.5 text-sm font-medium text-[#52647D]"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </Section>

            {/* 2. Payment + reselling */}
            <Section step={2} title="Payment">
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-[#101A30]">Payment method</legend>
                <div className="space-y-2">
                  {PAYMENT_OPTIONS.map((p) => (
                    <label
                      key={p.value}
                      className={`flex items-center gap-3 rounded-lg border p-3 text-sm ${
                        p.enabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                      } ${paymentMethod === p.value ? 'border-[#2864F0] bg-[#2864F0]/5' : 'border-[#C9D2E3]'}`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        className="accent-[#2864F0]"
                        disabled={!p.enabled}
                        checked={paymentMethod === p.value}
                        onChange={() => setPaymentMethod(p.value)}
                      />
                      <span className="text-[#101A30]">{p.label}</span>
                      {p.note && <span className="text-xs text-[#8A98AE]">{p.note}</span>}
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-6 border-t border-[#E3E8F2] pt-5">
                <legend className="mb-2 text-sm font-medium text-[#101A30]">
                  Reselling this order?
                </legend>
                <div className="flex gap-3">
                  {[
                    { label: 'Yes', value: true },
                    { label: 'No', value: false },
                  ].map((o) => (
                    <label
                      key={o.label}
                      className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium sm:flex-none sm:px-8 ${
                        isReselling === o.value
                          ? 'border-[#2864F0] bg-[#2864F0]/5 text-[#2864F0]'
                          : 'border-[#C9D2E3] text-[#52647D]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="reselling"
                        className="sr-only"
                        checked={isReselling === o.value}
                        onChange={() => chooseReselling(o.value)}
                      />
                      {o.label}
                    </label>
                  ))}
                </div>

                {isReselling && (
                  <div className="mt-4">
                    <label htmlFor="margin" className="mb-1 block text-sm font-medium text-[#101A30]">
                      Reselling margin (per unit)
                    </label>
                    <input
                      id="margin"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="e.g. 10.00"
                      value={marginInput}
                      onChange={(e) => setMarginInput(e.target.value)}
                      onBlur={() => setMarginTouched(true)}
                      aria-invalid={!!marginShownError}
                      aria-describedby="margin-help"
                      className={`${inputCls} ${marginShownError ? 'border-red-400' : ''}`}
                    />
                    <div id="margin-help" className="mt-1 text-xs">
                      {marginShownError ? (
                        <p role="alert" className="text-red-600">{marginShownError}</p>
                      ) : (
                        <p className="text-[#8A98AE]">
                          The margin is added to every unit in this order.
                          {maxPerUnit != null &&
                            ` Maximum ${money(maxPerUnit, quote?.data?.currency)} per unit.`}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </fieldset>
            </Section>

            {/* 3. Review */}
            <Section step={3} title="Review your order">
              {cart?.hasIssues && (
                <div className="mb-4">
                  <ErrorBox>
                    Some items in your cart have a problem.{' '}
                    <Link to="/cart" className="font-medium underline">Go to cart</Link> to fix them.
                  </ErrorBox>
                </div>
              )}

              <ul className="divide-y divide-[#E3E8F2] text-sm">
                {items.map((item, idx) => (
                  <li key={item.id ?? idx} className="flex justify-between gap-4 py-2.5">
                    <span className="text-[#101A30]">
                      {item.product?.name}
                      <span className="block text-xs text-[#52647D]">Qty: {item.quantity}</span>
                    </span>
                    <span className="text-[#101A30]">{money(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <h3 className="mb-1 flex items-center gap-1 font-medium text-[#101A30]">
                    <MapPin className="h-4 w-4" /> Delivering to
                  </h3>
                  {selectedAddress ? (
                    <p className="text-[#52647D]">
                      {selectedAddress.recipientName}, {selectedAddress.phone}
                      <br />
                      {selectedAddress.addressLine1}
                      {selectedAddress.addressLine2 ? `, ${selectedAddress.addressLine2}` : ''}
                      <br />
                      {selectedAddress.city}, {selectedAddress.state} – {selectedAddress.postalCode}
                    </p>
                  ) : (
                    <p className="text-red-600">Select or add an address.</p>
                  )}
                </div>
                <div>
                  <h3 className="mb-1 font-medium text-[#101A30]">Payment</h3>
                  <p className="text-[#52647D]">
                    {paymentOption?.label}
                    <br />
                    Reselling: {isReselling ? 'Yes' : 'No'}
                    {isReselling && !marginClientError && marginInput.trim() !== '' &&
                      ` (${money(normalizeMargin(marginInput), cur)} per unit)`}
                  </p>
                </div>
              </div>
            </Section>
          </div>

          {/* ---------------- right column: price + submit ---------------- */}
          <aside className="h-fit rounded-xl bg-white p-4 shadow-sm sm:p-6 lg:sticky lg:top-6">
            <h2 className="mb-3 text-lg font-semibold text-[#101A30]">Price details</h2>

            {!isReselling && (
              <>
                <PriceRow label="Product subtotal" value={money(cart.subtotal)} />
                <PriceRow label="Total" value={money(cart.subtotal)} strong />
              </>
            )}

            {isReselling && (
              <div aria-live="polite">
                {q ? (
                  <div className={quoteLoading ? 'opacity-60' : ''}>
                    <PriceRow label="Product subtotal" value={money(q.subtotal, cur)} />
                    <PriceRow label="Shipping" value={money(q.shippingCharge, cur)} />
                    <PriceRow
                      label="Reseller margin"
                      hint={`${money(q.marginPerUnit, cur)} per unit`}
                      value={money(q.marginTotal, cur)}
                    />
                    <PriceRow label="Final customer price" value={money(q.customerTotal, cur)} strong />
                  </div>
                ) : quoteLoading ? (
                  <p className="flex items-center gap-2 py-3 text-sm text-[#52647D]">
                    <Loader2 className="h-4 w-4 animate-spin" /> Calculating price…
                  </p>
                ) : quoteError ? (
                  <ErrorBox onRetry={() => setRetryTick((t) => t + 1)}>{quoteError}</ErrorBox>
                ) : (
                  <p className="py-3 text-sm text-[#52647D]">
                    Enter a valid margin to see the final customer price.
                  </p>
                )}
                {q && quoteLoading && (
                  <p className="mt-2 flex items-center gap-2 text-xs text-[#52647D]">
                    <Loader2 className="h-3 w-3 animate-spin" /> Updating…
                  </p>
                )}
                {q && quoteError && (
                  <div className="mt-3">
                    <ErrorBox onRetry={() => setRetryTick((t) => t + 1)}>{quoteError}</ErrorBox>
                  </div>
                )}
              </div>
            )}

            {submitError && (
              <div className="mt-4">
                <ErrorBox>{submitError}</ErrorBox>
              </div>
            )}

            <button
              type="button"
              onClick={handlePlaceOrder}
              disabled={!canSubmit}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#2864F0] py-3 text-sm font-semibold text-white hover:bg-[#1F52C8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Placing order…' : 'Place order'}
            </button>

            {!selectedAddressId && (
              <p className="mt-2 text-xs text-[#52647D]">Select a delivery address to continue.</p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}