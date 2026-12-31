import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { MONTHLY_REVENUE_SERIES } from '@/src/data/mockData';
import { formatNPR } from '@/src/lib/utils';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import type { VendorOrder } from '@/src/types';
import { marketplaceService } from '@/src/services/marketplaceService';

export function AdminOverviewPage() {
  const { vendors, products, vendorOrders, disputes } = useMarketplaceStore();
  const [customerCount, setCustomerCount] = useState(0);
  useEffect(() => {
    marketplaceService.listAdminCustomers().then((rows) => setCustomerCount(rows.length)).catch(() => undefined);
  }, []);

  const gmv = vendorOrders.reduce((s, o) => s + o.total, 0);
  const commissionTotal = vendorOrders.reduce((s, o) => s + o.commissionAmount, 0);
  const activeVendors = vendors.filter((v) => v.status === 'Active').length;
  const openDisputes = disputes.filter((d) => d.status !== 'Resolved').length;

  const columns: Column<VendorOrder>[] = [
    {
      key: 'id',
      header: 'Vendor Order',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold">{r.id}</p>
          <p className="text-[11px] text-zinc-500">Parent {r.parentOrderId}</p>
        </div>
      ),
    },
    { key: 'vendor', header: 'Store', render: (r) => r.vendorName },
    { key: 'customer', header: 'Customer', render: (r) => r.customerName },
    {
      key: 'payment',
      header: 'Payment',
      render: (r) => <OrderStatusBadge status={r.paymentStatus} />,
    },
    {
      key: 'order',
      header: 'Order',
      render: (r) => <OrderStatusBadge status={r.orderStatus} />,
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (r) => (
        <span className="font-mono font-semibold tabular-nums">{formatNPR(r.total)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="bg-white border border-[#E4E1D9] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E1D9]">
        <div className="p-5">
          <p className="text-[11.5px] font-medium text-zinc-500">Marketplace GMV</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#141413] mt-1.5">
            {formatNPR(gmv)}
          </p>
          <p className="text-[11.5px] text-zinc-500 mt-1">
            {vendorOrders.length} vendor sub-orders
          </p>
        </div>
        <div className="p-5">
          <p className="text-[11.5px] font-medium text-zinc-500">Platform Commission</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0E4429] mt-1.5">
            {formatNPR(commissionTotal)}
          </p>
          <p className="text-[11.5px] text-zinc-500 mt-1">Earned on recorded orders</p>
        </div>
        <div className="p-5">
          <p className="text-[11.5px] font-medium text-zinc-500">Active Stores / Buyers</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#141413] mt-1.5">
            {activeVendors} / {customerCount}
          </p>
          <p className="text-[11.5px] text-zinc-500 mt-1">{products.length} catalog items</p>
        </div>
        <div className="p-5">
          <p className="text-[11.5px] font-medium text-zinc-500">Open Disputes</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1.5">
            {openDisputes}
          </p>
          <Link to="/admin/orders" className="text-[11.5px] font-medium text-[#0E4429] hover:underline mt-1 inline-block">
            Review disputes →
          </Link>
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold font-display text-zinc-900">
            Marketplace Gross Merchandise Value (NPR)
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Monthly volume across all active independent stores
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={MONTHLY_REVENUE_SERIES}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E4E7" />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: '#71717A' }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#71717A' }}
                tickFormatter={(v) => `${Math.round(v / 1000)}k`}
              />
              <Tooltip
                formatter={(value: unknown) => [formatNPR(Number(value)), 'GMV']}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E4E4E7',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#0F5132"
                strokeWidth={2}
                fill="#0F5132"
                fillOpacity={0.1}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold font-display text-zinc-900">
            Recent Marketplace Orders
          </h2>
          <Link to="/admin/orders" className="text-xs font-medium text-[#0F5132] hover:underline">
            Manage all
          </Link>
        </div>
        <DataTable columns={columns} data={vendorOrders.slice(0, 6)} rowKey={(r) => r.id} />
      </div>
    </div>
  );
}
