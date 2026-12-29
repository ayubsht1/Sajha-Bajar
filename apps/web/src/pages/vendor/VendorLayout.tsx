import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Package, Settings, ShoppingBag } from 'lucide-react';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { DashboardSidebar, type SidebarItem } from '@/src/components/layout/DashboardSidebar';
import { DashboardHeader } from '@/src/components/layout/DashboardHeader';

export function VendorLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { currentUser, quickLoginAsRole } = useAuthStore();
  const { vendors, vendorOrders } = useMarketplaceStore();

  const activeVendorId = currentUser?.vendorId || vendors[0]?.id;
  const vendor = vendors.find((v) => v.id === activeVendorId) || vendors[0];

  const pendingPayments = vendorOrders.filter(
    (vo) =>
      vo.vendorId === vendor?.id &&
      (vo.paymentStatus === 'Verification Pending' || vo.orderStatus === 'Pending')
  ).length;

  const items: SidebarItem[] = [
    { label: 'Overview', to: '/vendor', icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: 'Products', to: '/vendor/products', icon: <Package className="w-4 h-4" /> },
    {
      label: 'Orders & Receipts',
      to: '/vendor/orders',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: pendingPayments,
    },
    { label: 'Store & Bank Settings', to: '/vendor/settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const pageTitle =
    items.find((i) =>
      i.to === '/vendor'
        ? location.pathname === '/vendor'
        : location.pathname.startsWith(i.to)
    )?.label || 'Vendor Studio';

  return (
    <div className="min-h-screen flex bg-[#F7F6F3]">
      <DashboardSidebar
        title={vendor?.name || 'Vendor Studio'}
        subtitle={`${vendor?.city || 'Nepal'} · Vendor Portal`}
        items={items}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        footerSlot={
          <div className="px-2 pb-1">
            <label className="block text-[11px] font-medium text-[#EFECE6]/50 mb-1">
              Switch Demo Store
            </label>
            <select
              value={vendor?.id}
              onChange={(e) => quickLoginAsRole('vendor', e.target.value)}
              className="w-full h-8 px-2 text-xs bg-[#1E2421] border border-white/15 rounded-md text-[#EFECE6]"
            >
              {vendors
                .filter((v) => v.status !== 'Suspended')
                .map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#141816] text-white">
                    {v.name}
                  </option>
                ))}
            </select>
          </div>
        }
      />
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader
          breadcrumb={`Vendor Studio / ${vendor?.name || 'Store'} / ${pageTitle}`}
          title={pageTitle}
          onOpenMobile={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet context={{ vendor }} />
        </main>
      </div>
    </div>
  );
}
