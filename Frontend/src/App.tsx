import { Home } from './pages/Home'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, CartProvider } from './store'
import { RouteLayout } from './layouts/RouteLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { CartPage } from './pages/CartPage'
import { AddressesPage } from './pages/AddressesPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { OrdersPage } from './pages/OrdersPage'
import { OrderDetailPage } from './pages/OrderDetailPage'
import { AdminLoginPage } from './pages/AdminLoginPage'
import { AdminProductsPage } from './pages/AdminProductsPage'
import { AdminInventoryPage } from './pages/AdminInventoryPage'
import { AdminLogsPage } from './pages/AdminLogsPage'
import { AdminLayout } from './layouts/AdminLayout'
import { AdminRoute } from './components/AdminRoute'

/** Declara navegación pública, flujos de cliente y panel administrativo protegido. */
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Navigate to="/admin/productos" replace />} />
                <Route path="productos" element={<AdminProductsPage />} />
                <Route path="inventario" element={<AdminInventoryPage />} />
                <Route path="logs" element={<AdminLogsPage />} />
              </Route>
            </Route>
            <Route element={<RouteLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/account/addresses" element={<AddressesPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/orders/:orderId" element={<OrderDetailPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App