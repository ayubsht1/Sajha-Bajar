import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { CreditCard, Heart, Package, User } from 'lucide-react';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useCartStore } from '@/src/store/useCartStore';
import { DashboardSidebar, type SidebarItem } from '@/src/components/layout/DashboardSidebar';
import { DashboardHeader } from '@/src/components/layout/DashboardHeader';

export function AccountLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { currentUser } = useAuthStore();
  const { wishlistIds } = useCartStore();

  const items: SidebarItem[] = [
    { label: 'Profile & Addresses', to: '/account', icon: <User className="w-4 h-4" /> },
    { label: 'Orders & Tracking', to: '/account/orders', icon: <Package className="w-4 h-4" /> },
    { label: 'Payment History', to: '/account/payments', icon: <CreditCard className="w-4 h-4" /> },
    {
      label: 'Wishlist & Reviews',
      to: '/account/wishlist',
      icon: <Heart className="w-4 h-4" />,
      badge: wishlistIds.length,
    },
  ];

  const pageTitle =
    items.find((i) =>
      i.to === '/account'
        ? location.pathname === '/account'
        : location.pathname.startsWith(i.to)
    )?.label || 'Customer Account';

  return (
    <div className="min-h-screen flex bg-[#F7F6F3]">
      <DashboardSidebar
        title="My Account"
        subtitle={currentUser?.name || 'Guest'}
        items={items}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader
          breadcrumb={`SajhaBazaar / Account / ${pageTitle}`}
          title={pageTitle}
          onOpenMobile={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
