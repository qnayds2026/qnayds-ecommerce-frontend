// Product page shown to customers arriving via a reseller share link (/r/:id?ref=code).
// Identical to ProductDetails but:
//   - No links back to home / products / categories
//   - Cart and checkout URLs always carry the ?ref= param
//   - Shows reseller-adjusted price (base + margin from share code)
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { apiRequest } from '../services/api'
import { resolveShareCode } from '../services/reseller/resellerService'
import { addToCart } from '../store/cartSlice'
import { optimizedImage } from '../utils/imageUrl'
import { ProductDetailsSkeleton } from '../components/Skeleton'

function ResellerProductPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const refCode = searchParams.get('ref')
  const navigate = useNavigate()
  const dispatch = useDispatch()

  const [product, setProduct] = useState(null)
  const [selectedVariantId, setSelectedVariantId] = useState(null)
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [adding, setAdding] = useState(false)
  const [resellerShare, setResellerShare] = useState(null)

  // Load product
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)
        setError('')
        const res = await apiRequest(`/products/${id}`)
        const data = res?.data
        setProduct(data)
        setSelectedImageIndex(0)
        const firstActive = data?.variants?.find((v) => v.isActive) || data?.variants?.[0]
        setSelectedVariantId(firstActive?.id || null)
      } catch (err) {
        setError(err.message || 'Unable to load product')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  // Resolve share code → get reseller margin
  useEffect(() => {
    if (!refCode) return
    resolveShareCode(refCode)
      .then((data) => setResellerShare(data))
      .catch(() => setResellerShare(null))
  }, [refCode])

  const variants = product?.variants || []
  const selectedVariant = variants.find((v) => v.id === selectedVariantId)

  const getStock = (variant) =>
    Math.max(
      0,
      (variant?.inventory?.quantityAvailable ?? 0) -
        (variant?.inventory?.quantityReserved ?? 0)
    )

  const stock = getStock(selectedVariant)
  const basePrice = Number(selectedVariant?.price || 0)
  const resellerMargin = parseFloat(resellerShare?.margin) || 0
  const price = basePrice + resellerMargin
  const comparePrice = Number(selectedVariant?.compareAtPrice || 0)
  const discount =
    comparePrice > price ? Math.round(((comparePrice - price) / comparePrice) * 100) : 0

  const images = (product?.images || [])
    .map((img) => (typeof img === 'string' ? img : img?.url || img?.imageUrl || ''))
    .filter(Boolean)

  const imageUrl = images[selectedImageIndex] || images[0] || ''

  // Go to login, preserving the reseller URL so they come back after login
  const goToLogin = () => {
    const returnUrl = encodeURIComponent(window.location.pathname + window.location.search)
    navigate(`/login?next=${returnUrl}`)
  }

  const handleAddToCart = async () => {
    if (!sessionStorage.getItem('accessToken')) {
      goToLogin()
      return false
    }
    if (!selectedVariantId) return false

    try {
      setAdding(true)
      setMessage('')
      await dispatch(addToCart({ variantId: selectedVariantId, quantity: 1 })).unwrap()

      // Always store ref code so checkout can use it
      if (refCode) {
        sessionStorage.setItem('resellerRefCode', refCode)
        if (resellerMargin > 0) sessionStorage.setItem('resellerMargin', String(resellerMargin))
        else sessionStorage.removeItem('resellerMargin')
      }

      setMessage('Added to cart!')
      return true
    } catch (err) {
      setMessage(typeof err === 'string' ? err : err?.message || 'Could not add to cart')
      return false
    } finally {
      setAdding(false)
    }
  }

  const handleBuyNow = async () => {
    const added = await handleAddToCart()
    if (added) {
      // Go to cart — ref is in sessionStorage, checkout will read it
      navigate('/cart')
    }
  }

  if (loading) return <ProductDetailsSkeleton />

  if (error || !product) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-red-500">{error || 'Product not found'}</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-5xl mx-auto">

        {/* Product card */}
        <div className="bg-white rounded-2xl p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">

          {/* Image gallery */}
          <div className="min-w-0">
            <div className="bg-[#F0F0F8] rounded-xl aspect-square flex items-center justify-center overflow-hidden">
              {imageUrl ? (
                <img
                  src={optimizedImage(imageUrl, 1000)}
                  alt={product.name}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-8xl">📦</span>
              )}
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 mt-4">
                {images.map((img, index) => (
                  <button
                    key={`${img}-${index}`}
                    type="button"
                    onClick={() => setSelectedImageIndex(index)}
                    className={`aspect-square rounded-lg overflow-hidden border-2 bg-white transition ${
                      selectedImageIndex === index
                        ? 'border-[#2864F0]'
                        : 'border-gray-200 hover:border-[#2864F0]'
                    }`}
                  >
                    <img
                      src={optimizedImage(img, 200)}
                      alt={`${product.name} - ${index + 1}`}
                      loading="lazy"
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product info */}
          <div>
            {product.brand && (
              <p className="text-sm font-semibold text-[#2864F0] uppercase">{product.brand}</p>
            )}

            <h1 className="text-2xl md:text-3xl font-bold text-[#101A30] mt-1">
              {product.name}
            </h1>

            {/* Price — always shows reseller-adjusted price, never base */}
            <div className="flex items-end gap-3 mt-4">
              <p className="text-3xl font-bold text-[#101A30]">
                ₹{price.toLocaleString('en-IN')}
              </p>
              {discount > 0 && (
                <>
                  <p className="text-lg text-[#52647D] line-through">
                    ₹{comparePrice.toLocaleString('en-IN')}
                  </p>
                  <p className="text-sm font-semibold text-green-600">{discount}% off</p>
                </>
              )}
            </div>

            {/* Variants */}
            {variants.length > 0 && (
              <div className="mt-6">
                <p className="text-sm font-semibold text-[#101A30] mb-2">Select Variant</p>
                <div className="flex flex-wrap gap-3">
                  {variants.map((v) => {
                    const active = v.id === selectedVariantId
                    const vStock = getStock(v)
                    return (
                      <button
                        key={v.id}
                        disabled={!v.isActive}
                        onClick={() => {
                          setSelectedVariantId(v.id)
                          setMessage('')
                        }}
                        className={`px-4 py-2 rounded-lg border text-sm text-left transition disabled:opacity-40 ${
                          active
                            ? 'border-[#2864F0] bg-[#2864F0]/10 text-[#2864F0]'
                            : 'border-gray-300 text-[#101A30] hover:border-[#2864F0]'
                        }`}
                      >
                        <span className="block font-medium">{v.name || v.sku}</span>
                        <span className="block text-xs">
                          ₹{(Number(v.price) + resellerMargin).toLocaleString('en-IN')}
                          {vStock === 0 ? ' · Out of stock' : ''}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Stock */}
            <p
              className={`mt-4 text-sm font-medium ${
                stock === 0 ? 'text-red-500' : stock <= 5 ? 'text-orange-500' : 'text-green-600'
              }`}
            >
              {stock === 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : 'In stock'}
            </p>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3 mt-6">
              <button
                onClick={handleAddToCart}
                disabled={adding || stock === 0}
                className="flex-1 min-w-[140px] bg-[#2864F0] hover:bg-[#2878C8] text-white py-3 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {adding ? 'Adding...' : 'Add to Cart'}
              </button>

              <button
                onClick={handleBuyNow}
                disabled={adding || stock === 0}
                className="flex-1 min-w-[140px] border border-[#2864F0] text-[#2864F0] hover:bg-[#2864F0] hover:text-white py-3 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                Buy Now
              </button>
            </div>

            {message && <p className="mt-3 text-sm text-[#52647D]">{message}</p>}

            {/* Description */}
            <div className="mt-8 border-t border-gray-100 pt-6">
              <h2 className="font-semibold text-[#101A30] mb-2">Product Description</h2>
              <p className="text-sm text-[#52647D]">
                {product.description || 'No description available.'}
              </p>
            </div>

            {/* Seller note / highlights */}
            {product.sellerNote && (
              <div className="mt-6 rounded-xl border border-blue-100 bg-[#F8FAFF] p-4">
                <h2 className="text-sm font-semibold text-[#101A30] mb-1">Product Highlights</h2>
                <p className="text-sm text-[#52647D] whitespace-pre-line">{product.sellerNote}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ResellerProductPage
