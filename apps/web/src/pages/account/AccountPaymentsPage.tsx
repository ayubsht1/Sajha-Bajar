import { useAuthStore } from '@/src/store/useAuthStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import type { VendorOrder } from '@/src/types';

export function AccountPaymentsPage() {
  const { currentUser } = useAuthStore();
  const { vendorOrders } = useMarketplaceStore();

  const rows = vendorOrders.filter(
    (vo) => vo.customerId === currentUser?.id || !currentUser
  );

  const columns: Column<VendorOrder>[] = [
    {
      key: 'id',
      header: 'Vendor Order',
      render: (r) => <span className="font-mono text-xs font-medium">{r.id}</span>,
    },
    {
      key: 'vendor',
      header: 'Recipient Store',
      render: (r) => (
        <div>
          <p className="font-medium text-zinc-900">{r.vendorName}</p>
          <p className="text-xs text-zinc-500">{r.bankDetailsSnapshot.bankName}</p>
        </div>
      ),
    },
    {
      key: 'ref',
      header: 'Reference No.',
      render: (r) => (
        <span className="font-mono text-xs text-zinc-600">
          {r.paymentReceipt?.referenceNumber || '—'}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (r) => <span className="text-xs text-zinc-500">{formatDate(r.updatedAt)}</span>,
    },
    {
      key: 'status',
      header: 'Verification Status',
      render: (r) => <OrderStatusBadge status={r.paymentStatus} />,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (r) => (
        <span className="font-mono font-semibold tabular-nums">{formatNPR(r.total)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600">
        Complete history of your direct bank transfers and verification statuses across all stores.
      </p>
      <DataTable
        columns={columns}
        data={rows}
        rowKey={(r) => r.id}
        emptyTitle="No payment records"
        emptyDescription="Payments appear here as soon as you place an order."
      />
    </div>
  );
}
