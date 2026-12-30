
import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

// Layouts
import MainLayout from '../layouts/MainLayout'
import SellerLayout from '../layouts/SellerLayout'
import AdminLayout from '../layouts/AdminLayout'
import ResellerStorefrontLayout from '../layouts/ResellerStorefrontLayout'

// Guards
import ProtectedRoute from '../components/ProtectedRoute'
import PublicRoute from '../components/PublicRoute'
import { RouteFallbackSkeleton } from '../components/Skeleton'

// Public / Customer pages
const Home = lazy(() => import('../pages/Home'))
const Login = lazy(() => import('../pages/Login'))
const Register = lazy(() => import('../pages/Register'))
const Wishlist = lazy(() => import('../pages/Wishlist'))
const Cart = lazy(() => import('../pages/Cart'))
const ProductDetails = lazy(() => import('../pages/ProductDetails'))
const Products = lazy(() => import('../pages/Products'))
const Categories = lazy(() => import('../pages/Categories'))
const Checkout = lazy(() => import('../pages/Checkout'))
const Orders = lazy(() => import('../pages/Orders'))
const Addresses = lazy(() => import('../pages/Addresses'))
const OrderDetails = lazy(() => import('../pages/OrderDetails'))
const InvoiceView = lazy(() => import('../pages/InvoiceView'))
const CustomerProfile = lazy(() => import('../pages/CustomerProfile'))
const BecomeSeller = lazy(() => import('../pages/BecomeSeller'))
const NotificationsPage = lazy(() => import('../pages/NotificationsPage'))
const MyReviews = lazy(() => import('../pages/MyReviews'))

// Admin pages
const AdminDashboard = lazy(() => import('../pages/AdminDashboard'))
const AdminSellers = lazy(() => import('../pages/AdminSellers'))
const AdminUsers = lazy(() => import('../pages/AdminUsers'))
const AdminProducts = lazy(() => import('../pages/AdminProducts'))
const AdminOrders = lazy(() => import('../pages/AdminOrders'))
const AdminOrderDetails = lazy(() => import('../pages/AdminOrderDetails'))
const AdminCategories = lazy(() => import('../pages/AdminCategories'))
const AdminInventory = lazy(() => import('../pages/AdminInventory'))
const AdminShipments = lazy(() => import('../pages/AdminShipments'))
const AdminReturns = lazy(() => import('../pages/AdminReturns'))
const AdminReports = lazy(() => import('../pages/AdminReports'))
const AdminComingSoon = lazy(() => import('../pages/AdminComingSoon'))

// Seller dashboard pages
const SellerDashboardHome = lazy(() => import('../pages/seller/SellerDashboardHome'))
const SellerProfile = lazy(() => import('../pages/seller/SellerProfile'))
const SellerProducts = lazy(() => import('../pages/seller/SellerProducts'))
const SellerAddProduct = lazy(() => import('../pages/seller/SellerAddProduct'))
const SellerOrders = lazy(() => import('../pages/seller/SellerOrders'))
const SellerOrderDetails = lazy(() => import('../pages/seller/SellerOrderDetails'))
const SellerReturns = lazy(() => import('../pages/seller/SellerReturns'))
const SellerInventory = lazy(() => import('../pages/seller/SellerInventory'))
const SellerShipments = lazy(() => import('../pages/seller/SellerShipments'))
const SellerPayments = lazy(() => import('../pages/seller/SellerPayments'))

// Reseller pages
const ResellerOrders = lazy(() => import('../pages/reseller/ResellerOrders'))
const ResellerHub = lazy(() => import('../pages/reseller/ResellerHub'))
const ResellerProductPage = lazy(() => import('../pages/ResellerProductPage'))

function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallbackSkeleton />}>
        <Routes>

          {/* Public & Customer pages */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/product/:id" element={<ProductDetails />} />
            <Route path="/products" element={<Products />} />
            <Route path="/categories" element={<Categories />} />

            {/* Customer-only */}
            <Route element={<ProtectedRoute allowedRoles={['CUSTOMER']} />}>
              <Route path="/wishlist" element={<Wishlist />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/orders/:orderId" element={<OrderDetails />} />
              <Route path="/orders/:orderId/invoice" element={<InvoiceView />} />
              <Route path="/addresses" element={<Addresses />} />
              <Route path="/customer" element={<CustomerProfile />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/become-seller" element={<BecomeSeller />} />
              <Route path="/reviews" element={<MyReviews />} />
              <Route path="/reseller/orders" element={<ResellerOrders />} />
              <Route path="/reseller" element={<ResellerHub />} />
            </Route>
          </Route>

          {/* Admin pages */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/sellers" element={<AdminSellers />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/products" element={<AdminProducts />} />
              <Route path="/admin/orders" element={<AdminOrders />} />
              <Route path="/admin/orders/:orderId" element={<AdminOrderDetails />} />
              <Route path="/admin/categories" element={<AdminCategories />} />
              <Route path="/admin/inventory" element={<AdminInventory />} />
              <Route path="/admin/shipments" element={<AdminShipments />} />
              <Route path="/admin/returns" element={<AdminReturns />} />
              <Route path="/admin/reports" element={<AdminReports />} />
              <Route
                path="/admin/settings"
                element={<AdminComingSoon title="Settings" />}
              />
            </Route>
          </Route>

          {/* Seller Dashboard */}
          <Route element={<ProtectedRoute allowedRoles={['SELLER']} />}>
            <Route element={<SellerLayout />}>
              <Route path="/seller" element={<SellerDashboardHome />} />
              <Route path="/seller/profile" element={<SellerProfile />} />
              <Route path="/seller/products" element={<SellerProducts />} />
              <Route path="/seller/products/new" element={<SellerAddProduct />} />
              <Route path="/seller/products/:id/edit" element={<SellerAddProduct />} />
              <Route path="/seller/orders" element={<SellerOrders />} />
              <Route path="/seller/orders/:orderId" element={<SellerOrderDetails />} />
              <Route path="/seller/returns" element={<SellerReturns />} />
              <Route path="/seller/shipments" element={<SellerShipments />} />
              <Route path="/seller/inventory" element={<SellerInventory />} />
              <Route path="/seller/payments" element={<SellerPayments />} />
            </Route>
          </Route>

          {/* Auth pages — redirect away if already logged in */}
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

          {/* Reseller storefront — locked minimal layout, no site navigation */}
          <Route element={<ResellerStorefrontLayout />}>
            <Route path="/r/:id" element={<ResellerProductPage />} />
          </Route>

        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default AppRoutes
