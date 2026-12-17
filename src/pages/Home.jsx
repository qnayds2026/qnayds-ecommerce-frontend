import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import {
  ArrowRight,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Package,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Truck,
  X,
} from 'lucide-react'
import { apiRequest } from '../services/api'
import { addToCart } from '../store/cartSlice'
import { optimizedImage } from '../utils/imageUrl'
import { CategoryGridSkeleton, ProductGridSkeleton } from '../components/Skeleton'
import banner1 from '../assets/banner-1.jpg'
import banner2 from '../assets/banner-2.jpg'
import banner3 from '../assets/banner-3.jpg'

// Get the cheapest active variant
function getStartingVariant(product) {
  const variants = (product.variants || [])
    .filter((variant) => Number(variant.price) > 0)
    .sort((a, b) => Number(a.price) - Number(b.price))

  return variants[0] || null
}

function getProductImage(product) {
  const first = product.images?.[0]
  if (!first) return null
  if (typeof first === 'string') return first
  return first.url || first.imageUrl || null
}

function formatPrice(price) {
  return Number(price).toLocaleString('en-IN')
}

// Emoji icons for known categories (matched by name)
const categoryIcons = {
  fashion: '👗',
  beauty: '💄',
  electronics: '💻',
  footwear: '👟',
  'home & kitchen': '🏠',
  accessories: '👜',
}

function getCategoryIcon(name) {
  return categoryIcons[(name || '').trim().toLowerCase()] || null
}

const HERO_SLIDES = [
  {
    id: 'fashion-deals',
    image: banner1,
    eyebrow: 'New Arrivals',
    title: 'Lowest Prices, Best Quality Shopping',
    subtitle:
      'Discover curated fashion, footwear, and everyday essentials from verified sellers.',
    ctaLabel: 'Shop Now',
    ctaTo: '/products',
    secondaryLabel: 'Browse Categories',
    secondaryTo: '/categories',
  },
  {
    id: 'smart-tech',
    image: banner2,
    eyebrow: 'Electronics & Tech',
    title: 'Smart Gadgets for Everyday Living',
    subtitle:
      'Shop wireless accessories, smart lighting, and workspace essentials with fast delivery.',
    ctaLabel: 'Explore Tech',
    ctaTo: '/products',
    secondaryLabel: 'View All Deals',
    secondaryTo: '/products',
  },
  {
    id: 'home-resell',
    image: banner3,
    eyebrow: 'Reseller Program',
    title: 'Start Reselling with Zero Investment',
    subtitle:
      'Share trending home & lifestyle products, set your own margin, and earn on every order.',
    ctaLabel: 'Open Reseller Hub',
    ctaTo: '/reseller',
    secondaryLabel: 'Shop Essentials',
    secondaryTo: '/products',
  },
]

// How many products to show before "View All" is clicked
const INITIAL_PRODUCT_COUNT = 8

function Home() {
  const navigate = useNavigate()
  const dispatch = useDispatch()

  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [wishlistIds, setWishlistIds] = useState([])
  const [actionMessage, setActionMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [processingId, setProcessingId] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [showCategoryGrid, setShowCategoryGrid] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [sortBy, setSortBy] = useState('default')
  const [activeSlide, setActiveSlide] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)

  const token = sessionStorage.getItem('accessToken')

  // Auto-rotate hero banner slides
  useEffect(() => {
    if (heroPaused) return undefined

    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
    }, 4500)

    return () => clearInterval(timer)
  }, [heroPaused])

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      try {
        setLoading(true)
        setError('')

        const [categoryRes, productRes] = await Promise.all([
          apiRequest('/categories'),
          apiRequest('/products'),
        ])

        if (cancelled) return

        setCategories(categoryRes.data || [])
        setProducts(productRes.data || [])
      } catch (err) {
        if (!cancelled) setError(err.message || 'Something went wrong')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadData()

    return () => {
      cancelled = true
    }
  }, [])

  // Load customer's wishlist after login
  useEffect(() => {
    let cancelled = false

    async function loadWishlist() {
      if (!token) {
        setWishlistIds([])
        return
      }

      try {
        const response = await apiRequest('/wishlist')

        if (!cancelled) {
          setWishlistIds(
            (response.data || []).map((item) => item.product?.id).filter(Boolean)
          )
        }
      } catch (err) {
        console.error('Could not load wishlist:', err.message)
      }
    }

    loadWishlist()

    return () => {
      cancelled = true
    }
  }, [token])

  const requireLogin = () => {
    if (!sessionStorage.getItem('accessToken')) {
      navigate('/login')
      return false
    }
    return true
  }

  // Add or remove product from wishlist
  const handleWishlist = async (product) => {
    if (!requireLogin()) return

    setProcessingId(product.id)
    setActionMessage('')
    setActionError('')

    try {
      if (wishlistIds.includes(product.id)) {
        await apiRequest(`/wishlist/${product.id}`, {
          method: 'DELETE',
        })

        setWishlistIds((previous) =>
          previous.filter((id) => id !== product.id)
        )
        setActionMessage('Removed from wishlist.')
      } else {
        await apiRequest(`/wishlist/${product.id}`, {
          method: 'POST',
        })

        setWishlistIds((previous) => [...previous, product.id])
        setActionMessage('Added to wishlist successfully!')
      }
    } catch (err) {
      setActionError(err.message || 'Wishlist action failed.')
    } finally {
      setProcessingId('')
    }
  }

  // Add selected product variant to cart
  const handleAddToCart = async (product) => {
    if (!requireLogin()) return

    const variant = getStartingVariant(product)

    if (!variant) {
      setActionError('No available product variant.')
      return
    }

    setProcessingId(product.id)
    setActionMessage('')
    setActionError('')

    try {
      await dispatch(
        addToCart({ variantId: variant.id, quantity: 1 })
      ).unwrap()

      setActionMessage('Product added to cart successfully!')
    } catch (err) {
      setActionError(
        typeof err === 'string'
          ? err
          : err?.message || 'Could not add product to cart.'
      )
    } finally {
      setProcessingId('')
    }
  }

  // Share individual product
  const handleShare = async (product) => {
    const shareUrl = `${window.location.origin}/product/${product.id}`

    const shareData = {
      title: product.name || 'QCART Product',
      text: `Check out ${product.name || 'this product'} on QCART!`,
      url: shareUrl,
    }

    try {
      if (navigator.share) {
        await navigator.share(shareData)
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl)
        setActionMessage('Product link copied successfully!')
        setActionError('')
      } else {
        setActionError('Sharing is not supported in this browser.')
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setActionError('Unable to share product link.')
      }
    }
  }

  // Repeat categories enough times so the seamless marquee fills wide viewports
  const marqueeCategories = useMemo(() => {
    if (categories.length === 0) return []
    const repeatSets = Math.max(1, Math.ceil(8 / categories.length))
    const half = Array.from({ length: repeatSets }, () => categories).flat()
    return [...half, ...half]
  }, [categories])

  const filteredProducts = useMemo(() => {
    const base =
      selectedCategory === 'ALL'
        ? products
        : products.filter((p) => p.categoryId === selectedCategory)

    if (sortBy === 'default') return base

    return [...base].sort((a, b) => {
      const priceA = Number(
        getStartingVariant(a)?.price ?? Number.MAX_SAFE_INTEGER
      )
      const priceB = Number(
        getStartingVariant(b)?.price ?? Number.MAX_SAFE_INTEGER
      )
      return sortBy === 'price_asc' ? priceA - priceB : priceB - priceA
    })
  }, [products, selectedCategory, sortBy])

  const visibleProducts = showAll
    ? filteredProducts
    : filteredProducts.slice(0, INITIAL_PRODUCT_COUNT)

  const goToPrevSlide = () => {
    setActiveSlide(
      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
    )
  }

  const goToNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
  }

  return (
    <div className="bg-white">
      <style>{`
        @keyframes qcartCategoryMarquee {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
        .qcart-marquee-track {
          display: flex;
          width: max-content;
          animation: qcartCategoryMarquee 30s linear infinite;
          will-change: transform;
        }
        .qcart-marquee:hover .qcart-marquee-track {
          animation-play-state: paused;
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-4 md:px-6 pt-6">
        {/* Rotating Hero Banner Carousel */}
        <section
          className="relative rounded-2xl overflow-hidden border border-[#EAEAEA] bg-[#0D1630] shadow-sm"
          onMouseEnter={() => setHeroPaused(true)}
          onMouseLeave={() => setHeroPaused(false)}
          aria-label="Featured promotions"
        >
          <div
            className="flex transition-transform duration-700 ease-out"
            style={{ transform: `translate3d(-${activeSlide * 100}%, 0, 0)` }}
          >
            {HERO_SLIDES.map((slide) => (
              <div
                key={slide.id}
                className="relative w-full shrink-0 h-[280px] sm:h-[340px] md:h-[400px]"
              >
                <img
                  src={slide.image}
                  alt={slide.title}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />

                {/* Subtle directional scrim for crisp readability */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#0A132B]/90 via-[#0A132B]/55 to-transparent" />

                <div className="relative z-10 h-full flex items-center px-6 sm:px-10 md:px-14">
                  <div className="max-w-lg text-white">
                    <span className="inline-block rounded-md bg-[#2864F0] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
                      {slide.eyebrow}
                    </span>

                    <h1 className="mt-3.5 text-2xl sm:text-3xl md:text-4xl font-bold leading-tight tracking-tight">
                      {slide.title}
                    </h1>

                    <p className="mt-2.5 text-xs sm:text-sm md:text-base text-gray-100/90 leading-relaxed">
                      {slide.subtitle}
                    </p>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <Link
                        to={slide.ctaTo}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#2864F0] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#2878C8] transition shadow-xs"
                      >
                        {slide.ctaLabel}
                        <ArrowRight size={15} />
                      </Link>

                      <Link
                        to={slide.secondaryTo}
                        className="inline-flex items-center gap-2 rounded-lg bg-white/15 backdrop-blur-xs border border-white/25 px-4 py-2.5 text-xs sm:text-sm font-medium text-white hover:bg-white/25 transition"
                      >
                        {slide.secondaryLabel}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Carousel Controls */}
          <button
            type="button"
            onClick={goToPrevSlide}
            aria-label="Previous banner"
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#101A30] hover:text-[#2864F0] items-center justify-center transition shadow-sm"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            onClick={goToNextSlide}
            aria-label="Next banner"
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#101A30] hover:text-[#2864F0] items-center justify-center transition shadow-sm"
          >
            <ChevronRight size={18} />
          </button>

          {/* Dot Indicators */}
          <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/30 backdrop-blur-xs px-2.5 py-1 rounded-full">
            {HERO_SLIDES.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={`Go to banner ${index + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  activeSlide === index
                    ? 'w-6 bg-white'
                    : 'w-1.5 bg-white/55 hover:bg-white/85'
                }`}
              />
            ))}
          </div>
        </section>

        {/* Standard Trust & Service Bar */}
        <section className="mt-5 rounded-xl border border-[#EAEAEA] bg-white grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#F0F0F4]">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-[#F0F0F8] text-[#2864F0] flex items-center justify-center shrink-0">
              <Truck size={18} />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#101A30]">
                Free Delivery
              </p>
              <p className="text-[11px] text-[#52647D]">Tracked shipping across India</p>
            </div>
          </div>

          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-[#F0F0F8] text-[#2864F0] flex items-center justify-center shrink-0">
              <Banknote size={18} />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#101A30]">
                Cash on Delivery
              </p>
              <p className="text-[11px] text-[#52647D]">COD & Razorpay online pay</p>
            </div>
          </div>

          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-[#F0F0F8] text-[#2864F0] flex items-center justify-center shrink-0">
              <RotateCcw size={18} />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#101A30]">
                Easy Returns
              </p>
              <p className="text-[11px] text-[#52647D]">Hassle-free refund process</p>
            </div>
          </div>

          <Link
            to="/reseller"
            className="flex items-center gap-3 px-4 py-3.5 hover:bg-[#F7F9FF] transition"
          >
            <span className="w-9 h-9 rounded-lg bg-[#2864F0] text-white flex items-center justify-center shrink-0">
              <ShieldCheck size={18} />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#101A30]">
                Resell & Earn
              </p>
              <p className="text-[11px] text-[#2864F0] font-medium">
                Open Reseller Hub →
              </p>
            </div>
          </Link>
        </section>

        {/* Error & Action Messages */}
        {error && (
          <div className="mt-6 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
            Could not load data: {error}
          </div>
        )}

        {actionMessage && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-green-50 border border-green-200 text-green-700 px-4 py-3 text-sm font-medium">
            <span>{actionMessage}</span>
            <button
              type="button"
              onClick={() => setActionMessage('')}
              aria-label="Dismiss message"
              className="text-green-700 hover:opacity-75"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {actionError && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-medium">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError('')}
              aria-label="Dismiss error"
              className="text-red-700 hover:opacity-75"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Shop by Category — Continuous Auto-Scrolling Marquee (Pauses on Hover) */}
        <section className="mt-10 pb-8 border-b border-[#F0F0F4]">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#101A30]">
                Shop by Category
              </h2>
              <p className="text-xs sm:text-sm text-[#52647D] mt-0.5">
                Hover over a category to pause scrolling
              </p>
            </div>

            {categories.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCategoryGrid((prev) => !prev)}
                className="text-xs sm:text-sm font-semibold text-[#2864F0] hover:text-[#2878C8] transition"
              >
                {showCategoryGrid ? 'Auto-Scroll View' : 'View All →'}
              </button>
            )}
          </div>

          {loading ? (
            <CategoryGridSkeleton count={6} />
          ) : categories.length === 0 ? (
            <div className="bg-[#F0F0F8] border border-[#EAEAEA] rounded-xl p-8 text-center">
              <p className="text-sm text-[#52647D]">No categories available yet.</p>
            </div>
          ) : showCategoryGrid ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
              {categories.map((category) => {
                const icon = getCategoryIcon(category.name)

                return (
                  <Link
                    key={category.id}
                    to={`/products?categoryId=${category.id}`}
                    className="group bg-white rounded-xl py-5 px-3 text-center border border-[#EAEAEA] hover:border-[#2864F0] hover:shadow-sm transition-all"
                  >
                    <div className="h-14 w-14 mx-auto rounded-full bg-[#F0F0F8] flex items-center justify-center overflow-hidden">
                      {category.imageUrl ? (
                        <img
                          src={optimizedImage(category.imageUrl, 150)}
                          alt={category.name}
                          loading="lazy"
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : icon ? (
                        <span className="text-3xl">{icon}</span>
                      ) : (
                        <span className="text-lg font-bold text-[#2864F0]">
                          {category.name?.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <h3 className="text-xs sm:text-sm font-semibold text-[#101A30] mt-3 line-clamp-1 group-hover:text-[#2864F0]">
                      {category.name}
                    </h3>
                  </Link>
                )
              })}
            </div>
          ) : (
            <div className="relative overflow-hidden qcart-marquee py-1">
              <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-14 bg-gradient-to-r from-white to-transparent z-10" />
              <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-14 bg-gradient-to-l from-white to-transparent z-10" />

              <div className="qcart-marquee-track gap-3.5">
                {marqueeCategories.map((category, idx) => {
                  const icon = getCategoryIcon(category.name)

                  return (
                    <Link
                      key={`${category.id}-${idx}`}
                      to={`/products?categoryId=${category.id}`}
                      className="group shrink-0 w-36 sm:w-40 bg-white rounded-xl py-4 px-3 text-center border border-[#EAEAEA] hover:border-[#2864F0] hover:shadow-sm transition-all"
                    >
                      <div className="h-14 w-14 mx-auto rounded-full bg-[#F0F0F8] flex items-center justify-center overflow-hidden border border-[#E5E9F6] group-hover:scale-105 transition-transform">
                        {category.imageUrl ? (
                          <img
                            src={optimizedImage(category.imageUrl, 150)}
                            alt={category.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : icon ? (
                          <span className="text-3xl">{icon}</span>
                        ) : (
                          <span className="text-lg font-bold text-[#2864F0]">
                            {category.name?.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>

                      <h3 className="text-xs sm:text-sm font-semibold text-[#101A30] mt-2.5 line-clamp-1 group-hover:text-[#2864F0]">
                        {category.name}
                      </h3>
                    </Link>
                  )
                })}
              </div>
            </div>
          )}
        </section>

        {/* Products For You — Standard 4-Column Catalog Grid */}
        <section className="mt-8 pb-16">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#101A30]">
                Products For You
              </h2>
              <p className="text-xs sm:text-sm text-[#52647D] mt-0.5">
                Explore quality products at everyday low prices
              </p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort products"
                className="rounded-lg border border-[#DCDCE4] bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-[#101A30] outline-none focus:border-[#2864F0]"
              >
                <option value="default">Sort by: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              {filteredProducts.length > INITIAL_PRODUCT_COUNT && (
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className="text-xs sm:text-sm font-semibold text-[#2864F0] hover:text-[#2878C8] whitespace-nowrap"
                >
                  {showAll ? 'Show Less ↑' : `View All (${filteredProducts.length}) →`}
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Bar */}
          {categories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-5">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL')
                  setShowAll(false)
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                  selectedCategory === 'ALL'
                    ? 'bg-[#101A30] text-white border-[#101A30]'
                    : 'bg-white text-[#52647D] border-[#E4E4EC] hover:border-[#2864F0] hover:text-[#2864F0]'
                }`}
              >
                All
              </button>

              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id)
                    setShowAll(false)
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                    selectedCategory === cat.id
                      ? 'bg-[#2864F0] text-white border-[#2864F0]'
                      : 'bg-white text-[#52647D] border-[#E4E4EC] hover:border-[#2864F0] hover:text-[#2864F0]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <ProductGridSkeleton count={8} />
          ) : filteredProducts.length === 0 ? (
            <div className="bg-[#F0F0F8] border border-[#EAEAEA] rounded-xl p-10 text-center">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-white text-[#2864F0] flex items-center justify-center">
                <Package size={22} />
              </div>
              <h3 className="text-sm font-semibold text-[#101A30]">
                No Products Available
              </h3>
              <p className="text-xs sm:text-sm text-[#52647D] mt-1">
                {selectedCategory === 'ALL'
                  ? 'Products will appear here when they are available.'
                  : 'No products found in this category right now.'}
              </p>
              {selectedCategory !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('ALL')}
                  className="mt-4 rounded-lg bg-[#2864F0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2878C8]"
                >
                  Show All Products
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
              {visibleProducts.map((product) => {
                const image = getProductImage(product)
                const variant = getStartingVariant(product)
                const price = variant ? Number(variant.price) : null
                const compareAtPrice =
                  variant?.compareAtPrice &&
                  Number(variant.compareAtPrice) > price
                    ? Number(variant.compareAtPrice)
                    : null
                const discountPercent =
                  compareAtPrice && price
                    ? Math.round(
                        ((compareAtPrice - price) / compareAtPrice) * 100
                      )
                    : null
                const isWishlisted = wishlistIds.includes(product.id)
                const isProcessing = processingId === product.id

                return (
                  <div
                    key={product.id}
                    className="group flex flex-col justify-between bg-white border border-gray-200 rounded-xl overflow-hidden hover:shadow-md hover:border-[#2864F0]/35 transition-all duration-200"
                  >
                    <div>
                      {/* Product Image */}
                      <div className="relative h-48 sm:h-52 bg-[#F0F0F8] flex items-center justify-center overflow-hidden p-4">
                        <Link
                          to={`/product/${product.id}`}
                          className="w-full h-full flex items-center justify-center"
                        >
                          {image ? (
                            <img
                              src={optimizedImage(image, 600)}
                              alt={product.name}
                              loading="lazy"
                              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <Package size={40} className="text-gray-300" />
                          )}
                        </Link>

                        {/* Wishlist & Share Controls */}
                        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleWishlist(product)}
                            disabled={isProcessing}
                            aria-label="Toggle wishlist"
                            className={`w-8 h-8 rounded-full bg-white border border-gray-100 shadow-xs flex items-center justify-center transition ${
                              isWishlisted
                                ? 'text-red-500'
                                : 'text-[#52647D] hover:text-red-500'
                            }`}
                          >
                            <Heart
                              size={15}
                              fill={isWishlisted ? 'currentColor' : 'none'}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleShare(product)}
                            aria-label={`Share ${product.name}`}
                            title="Share product"
                            className="w-8 h-8 rounded-full bg-white border border-gray-100 shadow-xs flex items-center justify-center text-[#52647D] hover:text-[#2864F0] transition"
                          >
                            <Share2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Card Details */}
                      <div className="p-3.5">
                        <Link to={`/product/${product.id}`}>
                          <h3 className="text-sm font-medium text-[#101A30] line-clamp-2 min-h-[2.5rem] group-hover:text-[#2864F0] transition-colors">
                            {product.name}
                          </h3>
                        </Link>

                        <div className="mt-2">
                          {price !== null ? (
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <span className="text-lg font-bold text-[#101A30]">
                                ₹{formatPrice(price)}
                              </span>
                              <span className="text-[11px] text-[#52647D]">
                                onwards
                              </span>
                              {compareAtPrice && (
                                <span className="text-xs text-gray-400 line-through">
                                  ₹{formatPrice(compareAtPrice)}
                                </span>
                              )}
                              {discountPercent > 0 && (
                                <span className="text-xs font-semibold text-emerald-600">
                                  {discountPercent}% off
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-[#52647D]">
                              Price unavailable
                            </p>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="inline-block rounded-full bg-[#F0F0F8] px-2.5 py-0.5 text-[11px] font-medium text-[#101A30]">
                            Free Delivery
                          </span>
                          {product.brand && (
                            <span className="text-[11px] font-medium text-[#52647D] truncate">
                              {product.brand}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="px-3.5 pb-3.5 pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddToCart(product)}
                        disabled={isProcessing || !variant}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2864F0] text-white py-2 px-3 text-xs sm:text-sm font-semibold hover:bg-[#2878C8] transition disabled:opacity-50"
                      >
                        <ShoppingCart size={14} />
                        {isProcessing ? 'Adding...' : 'Add to Cart'}
                      </button>

                      <Link
                        to={`/product/${product.id}`}
                        aria-label={`View ${product.name}`}
                        title="View Product"
                        className="inline-flex items-center justify-center rounded-lg border border-[#2864F0] text-[#2864F0] py-2 px-2.5 hover:bg-[#F0F0F8] transition"
                      >
                        <Eye size={15} />
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default Home
