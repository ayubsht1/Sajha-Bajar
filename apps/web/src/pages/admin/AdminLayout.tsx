import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  FolderTree,
  LayoutDashboard,
  Package,
  Settings,
  Store,
  Users,
} from 'lucide-react';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { DashboardSidebar, type SidebarItem } from '@/src/components/layout/DashboardSidebar';
import { DashboardHeader } from '@/src/components/layout/DashboardHeader';

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { vendors, disputes } = useMarketplaceStore();

  const pendingVendors = vendors.filter((v) => v.status === 'Pending Approval').length;
  const openDisputes = disputes.filter((d) => d.status !== 'Resolved').length;

  const items: SidebarItem[] = [
    { label: 'Overview', to: '/admin', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      label: 'Vendors & Approvals',
      to: '/admin/vendors',
      icon: <Store className="w-4 h-4" />,
      badge: pendingVendors,
    },
    { label: 'Customers', to: '/admin/customers', icon: <Users className="w-4 h-4" /> },
    { label: 'Product Moderation', to: '/admin/products', icon: <Package className="w-4 h-4" /> },
    { label: 'Categories', to: '/admin/categories', icon: <FolderTree className="w-4 h-4" /> },
    {
      label: 'Orders & Disputes',
      to: '/admin/orders',
      icon: <AlertTriangle className="w-4 h-4" />,
      badge: openDisputes,
    },
    { label: 'Platform Settings', to: '/admin/settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const pageTitle =
    items.find((i) =>
      i.to === '/admin'
        ? location.pathname === '/admin'
        : location.pathname.startsWith(i.to)
    )?.label || 'Admin Console';

  return (
    <div className="min-h-screen flex bg-[#F7F6F3]">
      <DashboardSidebar
        title="SajhaBazaar Admin"
        subtitle="Platform Operations"
        items={items}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader
          breadcrumb={`Admin Console / ${pageTitle}`}
          title={pageTitle}
          onOpenMobile={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
