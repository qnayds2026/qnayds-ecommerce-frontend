export function SkeletonBox({ className = '' }) {
  return (
    <div
      className={`animate-pulse bg-gray-200/80 rounded ${className}`}
      aria-hidden="true"
    />
  )
}

export function RouteFallbackSkeleton() {
  return (
    <div className="bg-[#F0F0F8] min-h-[60vh] py-10 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <SkeletonBox className="h-8 w-52 rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <SkeletonBox className="h-48 rounded-2xl bg-white/90" />
          <SkeletonBox className="h-48 rounded-2xl bg-white/90" />
          <SkeletonBox className="h-48 rounded-2xl bg-white/90" />
        </div>
      </div>
    </div>
  )
}

export function CategoryGridSkeleton({ count = 6, columnsClass = 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6' }) {
  return (
    <div className={`grid ${columnsClass} gap-4`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-[#F0F0F8] rounded-xl py-6 px-4 flex flex-col items-center"
        >
          <SkeletonBox className="h-14 w-14 rounded-full" />
          <SkeletonBox className="h-4 w-20 mt-3 rounded" />
        </div>
      ))}
    </div>
  )
}

export function ProductGridSkeleton({
  count = 8,
  columnsClass = 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6',
}) {
  return (
    <div className={`grid ${columnsClass}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white border border-gray-200 rounded-xl overflow-hidden"
        >
          <SkeletonBox className="h-40 sm:h-48 md:h-56 w-full rounded-none" />
          <div className="p-4 space-y-3">
            <SkeletonBox className="h-3 w-16" />
            <SkeletonBox className="h-4 w-3/4" />
            <SkeletonBox className="h-5 w-24" />
            <SkeletonBox className="h-9 w-full rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ProductDetailsSkeleton() {
  return (
    <div className="bg-[#F0F0F8] min-h-screen py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <SkeletonBox className="h-4 w-48 mb-4" />
        <div className="bg-white rounded-2xl p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <SkeletonBox className="aspect-square w-full rounded-xl" />
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 mt-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonBox key={i} className="aspect-square rounded-lg" />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <SkeletonBox className="h-4 w-20" />
            <SkeletonBox className="h-8 w-3/4" />
            <SkeletonBox className="h-9 w-32 mt-2" />
            <div className="pt-4 space-y-2">
              <SkeletonBox className="h-4 w-28" />
              <div className="flex gap-3">
                <SkeletonBox className="h-12 w-24 rounded-lg" />
                <SkeletonBox className="h-12 w-24 rounded-lg" />
              </div>
            </div>
            <SkeletonBox className="h-4 w-20" />
            <div className="flex gap-3 pt-2">
              <SkeletonBox className="h-12 flex-1 rounded-lg" />
              <SkeletonBox className="h-12 flex-1 rounded-lg" />
              <SkeletonBox className="h-12 w-12 rounded-lg" />
            </div>
            <div className="pt-6 border-t border-gray-100 space-y-2">
              <SkeletonBox className="h-5 w-40" />
              <SkeletonBox className="h-4 w-full" />
              <SkeletonBox className="h-4 w-5/6" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function CartSkeleton() {
  return (
    <div className="bg-[#F0F0F8] min-h-[60vh] py-10 px-4">
      <div className="max-w-6xl mx-auto">
        <SkeletonBox className="h-9 w-48 mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl p-5 flex flex-col sm:flex-row gap-5">
                <SkeletonBox className="w-28 h-28 rounded-lg shrink-0" />
                <div className="flex-1 space-y-3">
                  <SkeletonBox className="h-5 w-2/3" />
                  <SkeletonBox className="h-4 w-28" />
                  <SkeletonBox className="h-5 w-20" />
                  <SkeletonBox className="h-8 w-32 rounded-lg" />
                </div>
                <div className="sm:w-20 space-y-2">
                  <SkeletonBox className="h-4 w-12" />
                  <SkeletonBox className="h-6 w-20" />
                </div>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-xl p-6 h-fit space-y-4">
            <SkeletonBox className="h-6 w-32" />
            <div className="flex justify-between">
              <SkeletonBox className="h-4 w-20" />
              <SkeletonBox className="h-4 w-16" />
            </div>
            <div className="border-t pt-4 flex justify-between">
              <SkeletonBox className="h-6 w-28" />
              <SkeletonBox className="h-6 w-20" />
            </div>
            <SkeletonBox className="h-12 w-full rounded-lg mt-2" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function CheckoutSkeleton() {
  return (
    <div className="bg-[#F0F0F8] min-h-screen py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <SkeletonBox className="h-9 w-36 mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl p-6 space-y-4">
            <SkeletonBox className="h-6 w-40" />
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="border border-gray-200 rounded-lg p-4 space-y-2">
                <SkeletonBox className="h-4 w-48" />
                <SkeletonBox className="h-4 w-64" />
                <SkeletonBox className="h-4 w-40" />
              </div>
            ))}
          </div>
          <div className="bg-white rounded-xl p-6 h-fit space-y-4">
            <SkeletonBox className="h-6 w-36" />
            <div className="flex justify-between">
              <SkeletonBox className="h-4 w-36" />
              <SkeletonBox className="h-4 w-16" />
            </div>
            <div className="border-t pt-3 flex justify-between">
              <SkeletonBox className="h-5 w-20" />
              <SkeletonBox className="h-5 w-20" />
            </div>
            <SkeletonBox className="h-12 w-full rounded-lg" />
            <SkeletonBox className="h-12 w-full rounded-lg" />
            <SkeletonBox className="h-12 w-full rounded-lg mt-2" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function OrdersSkeleton() {
  return (
    <div className="bg-[#F0F0F8] min-h-screen py-6 px-4">
      <div className="max-w-6xl mx-auto">
        <SkeletonBox className="h-3 w-44 mb-4" />
        <div className="flex flex-col md:flex-row gap-5 items-start">
          <aside className="w-full md:w-64 shrink-0 bg-white rounded-lg shadow-sm p-5 space-y-5">
            <SkeletonBox className="h-6 w-24" />
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-2 pt-2 border-t border-gray-100">
                <SkeletonBox className="h-3 w-28" />
                <SkeletonBox className="h-4 w-32" />
                <SkeletonBox className="h-4 w-28" />
              </div>
            ))}
          </aside>
          <div className="flex-1 w-full space-y-4">
            <SkeletonBox className="h-11 w-full rounded-lg bg-white" />
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-white rounded-lg border border-gray-200 p-4 md:p-5 flex flex-col sm:flex-row gap-4">
                <SkeletonBox className="w-24 h-24 rounded shrink-0" />
                <div className="flex-1 space-y-2">
                  <SkeletonBox className="h-5 w-1/2" />
                  <SkeletonBox className="h-4 w-28" />
                </div>
                <SkeletonBox className="h-5 w-20" />
                <div className="sm:w-64 space-y-2">
                  <SkeletonBox className="h-4 w-44" />
                  <SkeletonBox className="h-3 w-36" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function OrderDetailsSkeleton() {
  return (
    <div className="bg-[#F0F0F8] min-h-screen py-8 px-4">
      <div className="max-w-5xl mx-auto space-y-5">
        <SkeletonBox className="h-4 w-36" />
        <div className="bg-white rounded-xl p-6 space-y-4">
          <div className="flex justify-between">
            <SkeletonBox className="h-7 w-48" />
            <SkeletonBox className="h-7 w-28 rounded-full" />
          </div>
          <SkeletonBox className="h-4 w-64" />
        </div>
        <div className="bg-white rounded-xl p-6 space-y-4">
          <SkeletonBox className="h-6 w-32" />
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex gap-4 border-t border-gray-100 pt-4">
              <SkeletonBox className="w-20 h-20 rounded-lg shrink-0" />
              <div className="flex-1 space-y-2">
                <SkeletonBox className="h-5 w-1/2" />
                <SkeletonBox className="h-4 w-32" />
              </div>
              <SkeletonBox className="h-5 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ListCardsSkeleton({ count = 3, maxWidth = 'max-w-3xl' }) {
  return (
    <div className="bg-[#F0F0F8] min-h-[60vh] py-8 px-4">
      <div className={`${maxWidth} mx-auto space-y-4`}>
        <SkeletonBox className="h-8 w-48 mb-6" />
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl p-5 space-y-3">
            <SkeletonBox className="h-5 w-1/3" />
            <SkeletonBox className="h-4 w-2/3" />
            <SkeletonBox className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function InlineRowsSkeleton({ count = 3 }) {
  return (
    <div className="space-y-4 py-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="border border-gray-100 rounded-lg p-4 space-y-2">
          <SkeletonBox className="h-4 w-1/3" />
          <SkeletonBox className="h-4 w-3/4" />
          <SkeletonBox className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  )
}
