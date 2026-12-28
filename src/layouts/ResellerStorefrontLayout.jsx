// Minimal layout shown to customers who arrive via a reseller share link.
// No navbar, no category links — they can only see the shared product and checkout.
import { Outlet } from 'react-router-dom'

function ResellerStorefrontLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F0F0F8]">
      {/* Minimal header — brand only, no navigation */}
      <header className="bg-white border-b border-gray-100 px-4 py-3 flex items-center">
        <span className="text-xl font-extrabold tracking-tight text-[#2864F0]">
          QCART
        </span>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Minimal footer */}
      <footer className="bg-white border-t border-gray-100 text-center py-4 text-xs text-[#52647D]">
        © {new Date().getFullYear()} QCART · Secure shopping
      </footer>
    </div>
  )
}

export default ResellerStorefrontLayout
