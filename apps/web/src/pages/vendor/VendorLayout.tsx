import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Package, Settings, ShoppingBag } from 'lucide-react';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { DashboardSidebar, type SidebarItem } from '@/src/components/layout/DashboardSidebar';
import { DashboardHeader } from '@/src/components/layout/DashboardHeader';
import { marketplaceService } from '@/src/services/marketplaceService';
import type { Vendor } from '@/src/types';

export function VendorLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { currentUser } = useAuthStore();
  const { vendors, vendorOrders } = useMarketplaceStore();
  const [vendor, setVendor] = useState<Vendor | undefined>(vendors[0]);
  useEffect(() => {
    marketplaceService.getVendorStore().then((row) => setVendor({
      id: row.id,
      slug: row.slug,
      name: row.name,
      tagline: row.tagline,
      description: row.description,
      city: row.city,
      logoInitials: row.logoInitials,
      logoUrl: row.logoUrl ?? undefined,
      email: row.email,
      phone: row.phone,
      status: 'Active',
      rating: 0,
      reviewCount: 0,
      joinedDate: row.createdAt,
      featured: false,
      commissionRate: 0,
      bankDetails: { bankName: '', accountHolderName: '', accountNumber: '', branchName: '' },
      ownerId: row.ownerId,
    })).catch(() => undefined);
  }, [currentUser?.id]);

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
          <div className="px-2 pb-1 text-[11px] text-[#EFECE6]/50">Authenticated vendor</div>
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
