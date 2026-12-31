import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';

import { MarketplaceLayout } from '@/src/components/layout/MarketplaceLayout';
import { HomePage } from '@/src/pages/marketplace/HomePage';
import { ProductsPage } from '@/src/pages/marketplace/ProductsPage';
import { ProductDetailPage } from '@/src/pages/marketplace/ProductDetailPage';
import { StoresPage } from '@/src/pages/marketplace/StoresPage';
import { StoreDetailPage } from '@/src/pages/marketplace/StoreDetailPage';
import { CartPage } from '@/src/pages/marketplace/CartPage';
import { CheckoutPage } from '@/src/pages/marketplace/CheckoutPage';
import { OrderConfirmationPage } from '@/src/pages/marketplace/OrderConfirmationPage';

import { LoginPage } from '@/src/pages/auth/LoginPage';
import { RegisterPage } from '@/src/pages/auth/RegisterPage';

import { AccountLayout } from '@/src/pages/account/AccountLayout';
import { AccountProfilePage } from '@/src/pages/account/AccountProfilePage';
import { AccountOrdersPage } from '@/src/pages/account/AccountOrdersPage';
import { AccountPaymentsPage } from '@/src/pages/account/AccountPaymentsPage';
import { AccountWishlistPage } from '@/src/pages/account/AccountWishlistPage';

import { VendorLayout } from '@/src/pages/vendor/VendorLayout';
import { VendorOverviewPage } from '@/src/pages/vendor/VendorOverviewPage';
import { VendorProductsPage } from '@/src/pages/vendor/VendorProductsPage';
import { VendorOrdersPage } from '@/src/pages/vendor/VendorOrdersPage';
import { VendorSettingsPage } from '@/src/pages/vendor/VendorSettingsPage';

import { AdminLayout } from '@/src/pages/admin/AdminLayout';
import { AdminOverviewPage } from '@/src/pages/admin/AdminOverviewPage';
import { AdminVendorsPage } from '@/src/pages/admin/AdminVendorsPage';
import { AdminCustomersPage } from '@/src/pages/admin/AdminCustomersPage';
import { AdminProductsPage } from '@/src/pages/admin/AdminProductsPage';
import { AdminCategoriesPage } from '@/src/pages/admin/AdminCategoriesPage';
import { AdminOrdersDisputesPage } from '@/src/pages/admin/AdminOrdersDisputesPage';
import { AdminSettingsPage } from '@/src/pages/admin/AdminSettingsPage';
import { RoleGuard } from '@/src/components/auth/RoleGuard';
import { useAuthStore } from '@/src/store/useAuthStore';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  const initialize = useAuthStore((state) => state.initialize);
  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            fontFamily: 'var(--font-sans)',
            fontSize: '13px',
          },
        }}
      />
      <Routes>
        {/* Customer-Facing Marketplace */}
        <Route element={<MarketplaceLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/stores" element={<StoresPage />} />
          <Route path="/stores/:slug" element={<StoreDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Customer Account Portal */}
        <Route element={<RoleGuard roles={['customer']} />}>
        <Route path="/account" element={<AccountLayout />}>
          <Route index element={<AccountProfilePage />} />
          <Route path="orders" element={<AccountOrdersPage />} />
          <Route path="payments" element={<AccountPaymentsPage />} />
          <Route path="wishlist" element={<AccountWishlistPage />} />
        </Route>
        </Route>

        {/* Vendor Dashboard */}
        <Route element={<RoleGuard roles={['vendor']} />}>
        <Route path="/vendor" element={<VendorLayout />}>
          <Route index element={<VendorOverviewPage />} />
          <Route path="products" element={<VendorProductsPage />} />
          <Route path="orders" element={<VendorOrdersPage />} />
          <Route path="settings" element={<VendorSettingsPage />} />
        </Route>
        </Route>

        {/* Admin Dashboard */}
        <Route element={<RoleGuard roles={['admin']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="vendors" element={<AdminVendorsPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="orders" element={<AdminOrdersDisputesPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
