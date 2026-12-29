import { Link, useOutletContext } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import type { Vendor, VendorOrder } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { MONTHLY_REVENUE_SERIES } from '@/src/data/mockData';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';

export function VendorOverviewPage() {
  const { vendor } = useOutletContext<{ vendor: Vendor }>();
  const { vendorOrders, products } = useMarketplaceStore();

  const myOrders = vendorOrders.filter((vo) => vo.vendorId === vendor?.id);
  const myProducts = products.filter((p) => p.vendorId === vendor?.id);

  const totalSales = myOrders
    .filter((o) => o.orderStatus !== 'Cancelled')
    .reduce((sum, o) => sum + o.subtotal, 0);
  const pendingOrders = myOrders.filter(
    (o) => o.orderStatus === 'Pending' || o.paymentStatus === 'Verification Pending'
  ).length;
  const awaitingVerification = myOrders.filter(
    (o) => o.paymentStatus === 'Verification Pending'
  ).length;

  const chartData = MONTHLY_REVENUE_SERIES.map((pt, i) => ({
    month: pt.month,
    revenue: Math.round(pt.revenue * (0.28 + (i === 5 ? 0.1 : 0))),
  }));

  const columns: Column<VendorOrder>[] = [
    {
      key: 'id',
      header: 'Order ID',
      render: (r) => <span className="font-mono text-xs font-medium">{r.id}</span>,
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (r) => (
        <div>
          <p className="font-medium text-zinc-900">{r.customerName}</p>
          <p className="text-xs text-zinc-500">{r.shippingAddress.city}</p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (r) => <span className="text-xs text-zinc-500">{formatDate(r.createdAt)}</span>,
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (r) => <OrderStatusBadge status={r.paymentStatus} />,
    },
    {
      key: 'status',
      header: 'Order Status',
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
      {/* Unified Enterprise Metrics Strip */}
      <div className="bg-white border border-[#E4E1D9] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E1D9]">
        <div className="p-5">
          <p className="text-[11.5px] font-medium text-zinc-500">Total Sales</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#141413] mt-1.5">
            {formatNPR(totalSales)}
          </p>
          <p className="text-[11.5px] text-zinc-500 mt-1">Across active sub-orders</p>
        </div>
        <div className="p-5">
          <p className="text-[11.5px] font-medium text-zinc-500">Total Orders</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#141413] mt-1.5">
            {myOrders.length}
          </p>
          <p className="text-[11.5px] text-zinc-500 mt-1">
            {myProducts.length} listed products
          </p>
        </div>
        <div className="p-5">
          <p className="text-[11.5px] font-medium text-zinc-500">Pending Orders</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1.5">
            {pendingOrders}
          </p>
          <p className="text-[11.5px] text-zinc-500 mt-1">Awaiting action</p>
        </div>
        <div className="p-5">
          <p className="text-[11.5px] font-medium text-zinc-500">Receipts to Review</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0E4429] mt-1.5">
            {awaitingVerification}
          </p>
          <p className="text-[11.5px] text-zinc-500 mt-1">
            Commission rate {vendor?.commissionRate}%
          </p>
        </div>
      </div>

      {/* Revenue Statistics Chart */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold font-display text-zinc-900">
              Revenue Statistics (NPR)
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              6-month store gross sales trend
            </p>
          </div>
          <Link
            to="/vendor/orders"
            className="text-xs font-medium text-[#0F5132] hover:underline inline-flex items-center gap-1"
          >
            <span>Review Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
                cursor={{ fill: '#F4F4F5' }}
                formatter={(value: unknown) => [formatNPR(Number(value)), 'Revenue']}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E4E4E7',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="revenue" fill="#0F5132" radius={[6, 6, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold font-display text-zinc-900">
            Recent Store Orders
          </h2>
          <Link
            to="/vendor/orders"
            className="text-xs font-medium text-[#0F5132] hover:underline"
          >
            View all
          </Link>
        </div>
        <DataTable
          columns={columns}
          data={myOrders.slice(0, 5)}
          rowKey={(r) => r.id}
          emptyTitle="No incoming orders yet"
          emptyDescription="Orders containing your store’s products will appear here."
        />
      </div>
    </div>
  );
}
