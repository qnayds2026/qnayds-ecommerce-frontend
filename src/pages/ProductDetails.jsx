
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { apiRequest } from '../services/api'
import { resolveShareCode } from '../services/reseller/resellerService'
import { addToCart } from '../store/cartSlice'
import { Share2 } from 'lucide-react'
import ReviewSection from '../components/ReviewSection'
import { optimizedImage } from '../utils/imageUrl'
import { ProductDetailsSkeleton } from '../components/Skeleton'

function ProductDetails() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const refCode = searchParams.get('ref')
  const urlMargin = parseFloat(searchParams.get('margin') || '0') || 0
  const navigate = useNavigate()
  const dispatch = useDispatch()

  const [product, setProduct] = useState(null)
  const [selectedVariantId, setSelectedVariantId] = useState(null)
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [adding, setAdding] = useState(false)
  const [wishlisted, setWishlisted] = useState(false)
  const [resellerShare, setResellerShare] = useState(null) // { code, reseller: { displayName } }

  // Load the product
  useEffect(() => {
    const loadProduct = async () => {
      try {
        setLoading(true)
        setError('')

        const res = await apiRequest(`/products/${id}`)
        const data = res?.data

        setProduct(data)
        setSelectedImageIndex(0)

        // Select the first active variant by default
        const firstActive =
          data?.variants?.find((v) => v.isActive) || data?.variants?.[0]

        setSelectedVariantId(firstActive?.id || null)
      } catch (err) {
        setError(err.message || 'Unable to load product')
      } finally {
        setLoading(false)
      }
    }

    loadProduct()
  }, [id])

  // Load reseller share info if ?ref=CODE is in the URL
  useEffect(() => {
    if (!refCode) return
    resolveShareCode(refCode)
      .then(data => setResellerShare(data))
      .catch(() => setResellerShare(null)) // invalid/expired code — silently ignore
  }, [refCode])

  // Check whether this product is already in the wishlist
  useEffect(() => {
    if (!sessionStorage.getItem('accessToken')) return

    apiRequest('/wishlist')
      .then((res) => {
        const list = res?.data?.items || res?.data || []

        const found = Array.isArray(list)
          ? list.some(
              (w) => (w.productId || w.product?.id || w.id) === id
            )
          : false

        setWishlisted(found)
      })
      .catch(() => {})
  }, [id])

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
  const isResellerLink = !!resellerShare
  const resellerMargin = isResellerLink ? (parseFloat(resellerShare?.margin) || 0) : 0
  const price = basePrice + resellerMargin
  const comparePrice = Number(selectedVariant?.compareAtPrice || 0)

  // If opened via a reseller share link, find the margin for the selected variant
  const resellerVariant = resellerShare?.product?.variants?.find(v => v.id === selectedVariantId)
  // Backend doesn't store margin per-variant in the share; the margin is set at checkout.
  // We show a "reseller link" badge so the customer knows they arrived via a reseller.

  const discount =
    comparePrice > price
      ? Math.round(((comparePrice - price) / comparePrice) * 100)
      : 0

  // Get all product images
  const images = (product?.images || [])
    .map((image) => {
      if (typeof image === 'string') return image
      return image?.url || image?.imageUrl || ''
    })
    .filter(Boolean)

  // Currently selected main image
  const imageUrl = images[selectedImageIndex] || images[0] || ''

  const requireLogin = () => {
    if (!sessionStorage.getItem('accessToken')) {
      navigate('/login')
      return true
    }

    return false
  }

  // Add to Cart
  const handleAddToCart = async () => {
    if (requireLogin()) return false
    if (!selectedVariantId) return false

    try {
      setAdding(true)
      setMessage('')

      await dispatch(
        addToCart({ variantId: selectedVariantId, quantity: 1 })
      ).unwrap()

      // Store the reseller share code and margin so the checkout page can use it
      if (refCode) {
        sessionStorage.setItem('resellerRefCode', refCode)
        if (resellerMargin > 0) sessionStorage.setItem('resellerMargin', String(resellerMargin))
        else sessionStorage.removeItem('resellerMargin')
      }

      setMessage('Added to cart')
      return true
    } catch (err) {
      setMessage(
        typeof err === 'string'
          ? err
          : err?.message || 'Could not add to cart'
      )
      return false
    } finally {
      setAdding(false)
    }
  }

  // Buy Now
  const handleBuyNow = async () => {
    const added = await handleAddToCart()
    if (added) navigate('/cart')
  }

  // Wishlist
  const handleWishlist = async () => {
    if (requireLogin()) return

    try {
      if (wishlisted) {
        await apiRequest(`/wishlist/${id}`, { method: 'DELETE' })
        setWishlisted(false)
      } else {
        await apiRequest(`/wishlist/${id}`, { method: 'POST' })
        setWishlisted(true)
      }
    } catch (err) {
      setMessage(err.message || 'Wishlist update failed')
    }
  }

  // Share product
  const handleShare = async () => {
    const shareData = {
      title: product?.name || product?.title || 'QCART Product',
      text: `Check out ${product?.name || product?.title || 'this product'} on QCART!`,
      url: window.location.href,
    }

    try {
      if (navigator.share) {
        await navigator.share(shareData)
      } else {
        await navigator.clipboard.writeText(shareData.url)
        setMessage('Product link copied successfully!')
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setMessage('Unable to share product link.')
      }
    }
  }

  if (loading) {
    return <ProductDetailsSkeleton />
  }

  if (error || !product) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 bg-[#F0F0F8] px-4 text-center">
        <p className="text-red-500">{error || 'Product not found'}</p>
        <Link
          to="/"
          className="bg-[#2864F0] text-white px-6 py-3 rounded-lg"
        >
          Back to Home
        </Link>
      </div>
    )
  }

  return (
    <div className="bg-[#F0F0F8] min-h-screen py-8 px-4">
      <div className="max-w-6xl mx-auto">

        {/* Breadcrumb */}
        <p className="text-sm text-[#52647D] mb-4">
          <Link to="/" className="hover:text-[#2864F0]">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="text-[#101A30]">{product.name}</span>
        </p>

        <div className="bg-white rounded-2xl p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">

          {/* Product Image Gallery */}
          <div className="min-w-0">

            {/* Main Image */}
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

            {/* Image Thumbnails */}
            {images.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 mt-4">
                {images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => setSelectedImageIndex(index)}
                    className={`aspect-square rounded-lg overflow-hidden border-2 bg-white transition ${
                      selectedImageIndex === index
                        ? 'border-[#2864F0]'
                        : 'border-gray-200 hover:border-[#2864F0]'
                    }`}
                    aria-label={`View product image ${index + 1}`}
                    aria-pressed={selectedImageIndex === index}
                  >
                    <img
                      src={optimizedImage(image, 200)}
                      alt={`${product.name} - Image ${index + 1}`}
                      loading="lazy"
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}

          </div>

          {/* Product Information */}
          <div>
            {product.brand && (
              <p className="text-sm font-semibold text-[#2864F0] uppercase">
                {product.brand}
              </p>
            )}

            <h1 className="text-2xl md:text-3xl font-bold text-[#101A30] mt-1">
              {product.name}
            </h1>

            {/* Price */}
            <div className="flex items-end gap-3 mt-4">
              <p className="text-3xl font-bold text-[#101A30]">
                ₹{price.toLocaleString('en-IN')}
              </p>

              {discount > 0 && (
                <>
                  <p className="text-lg text-[#52647D] line-through">
                    ₹{comparePrice.toLocaleString('en-IN')}
                  </p>

                  <p className="text-sm font-semibold text-green-600">
                    {discount}% off
                  </p>
                </>
              )}
            </div>

            {/* Variants */}
            {variants.length > 0 && (
              <div className="mt-6">
                <p className="text-sm font-semibold text-[#101A30] mb-2">
                  Select Variant
                </p>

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
                        <span className="block font-medium">
                          {v.name || v.sku}
                        </span>

                        <span className="block text-xs">
                          ₹{(Number(v.price) + (isResellerLink ? resellerMargin : 0)).toLocaleString('en-IN')}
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
                stock === 0
                  ? 'text-red-500'
                  : stock <= 5
                  ? 'text-orange-500'
                  : 'text-green-600'
              }`}
            >
              {stock === 0
                ? 'Out of stock'
                : stock <= 5
                ? `Only ${stock} left`
                : 'In stock'}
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

              {/* Wishlist Button */}
              <button
                type="button"
                onClick={handleWishlist}
                className="w-12 h-12 rounded-lg border border-gray-300 flex items-center justify-center text-xl hover:border-[#2864F0]"
                title={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              >
                <span className={wishlisted ? 'text-red-500' : 'text-[#52647D]'}>
                  {wishlisted ? '♥' : '♡'}
                </span>
              </button>

              {/* Share Button */}
              <button
                type="button"
                onClick={handleShare}
                className="flex flex-col items-center justify-center gap-1 min-w-[60px] text-[#52647D] hover:text-[#2864F0] transition"
                title="Share product"
                aria-label="Share product"
              >
                <Share2 size={23} strokeWidth={1.8} />
                <span className="text-sm">Share</span>
              </button>
            </div>

            {message && (
              <p className="mt-3 text-sm text-[#52647D]">{message}</p>
            )}

            {/* Description */}
            <div className="mt-8 border-t border-gray-100 pt-6">
              <h2 className="font-semibold text-[#101A30] mb-2">
                Product Description
              </h2>

              <p className="text-sm text-[#52647D]">
                {product.description || 'No description available.'}
              </p>
            </div>
          </div>
        </div>

        {/* Product Highlights & Reviews */}
        <div className="bg-white rounded-2xl p-6 md:p-8 mt-6">
          {product.sellerNote && (
            <div className="mb-6 pb-6 border-b border-gray-100">
              <div className="rounded-xl border border-blue-100 bg-[#F8FAFF] p-4">
                <h2 className="text-sm font-semibold text-[#101A30] mb-1">
                  Product Highlights
                </h2>
                <p className="text-sm text-[#52647D] whitespace-pre-line">
                  {product.sellerNote}
                </p>
              </div>
            </div>
          )}
          <ReviewSection productId={id} />
        </div>

      </div>
    </div>
  )
}

export default ProductDetails
