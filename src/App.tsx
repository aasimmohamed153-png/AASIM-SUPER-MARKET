import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AIConciergeDrawer } from './components/AIConciergeDrawer';
import { CartDrawer } from './components/CartDrawer';
import { CustomerAuthGate } from './components/CustomerAuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { StoreProvider } from './context/StoreContext';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthPage } from './pages/AuthPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';

const VirtualStorePage = lazy(() => import('./pages/VirtualStorePage'));

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthPage />} />
            <Route
              path="/admin"
              element={
                <Layout>
                  <AdminDashboardPage />
                </Layout>
              }
            />
            <Route
              path="/admin/*"
              element={
                <Layout>
                  <AdminDashboardPage />
                </Layout>
              }
            />
            <Route
              path="/*"
              element={
                <CustomerAuthGate>
                  <Layout>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/shop" element={<ShopPage />} />
                      <Route path="/product/:slug" element={<ProductDetailPage />} />
                      <Route path="/cart" element={<CartPage />} />
                      <Route path="/checkout" element={<CheckoutPage />} />
                      <Route path="/orders" element={<OrdersPage />} />
                      <Route path="/account" element={<AccountPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route
                        path="/virtual-store"
                        element={
                          <Suspense
                            fallback={
                              <div className="fixed inset-0 z-40 bg-[#1D0B38] text-white flex items-center justify-center text-sm">
                                Loading Virtual Store...
                              </div>
                            }
                          >
                            <VirtualStorePage />
                          </Suspense>
                        }
                      />
                      <Route path="*" element={<HomePage />} />
                    </Routes>
                  </Layout>
                  <CartDrawer />
                  <AIConciergeDrawer />
                </CustomerAuthGate>
              }
            />
          </Routes>
        </BrowserRouter>
      </StoreProvider>
    </ErrorBoundary>
  );
}
