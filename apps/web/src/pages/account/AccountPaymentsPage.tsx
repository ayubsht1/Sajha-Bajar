import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuthStore } from '@/src/store/useAuthStore';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import type { VendorOrder } from '@/src/types';
import { marketplaceService, paymentStatusLabel } from '@/src/services/marketplaceService';

type PaymentHistoryRow = VendorOrder & {
  historyKey: string;
};

export function AccountPaymentsPage() {
  const { currentUser } = useAuthStore();
  const [rows, setRows] = useState<PaymentHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  useEffect(() => {
    setLoading(true);
    marketplaceService.listCustomerOrders(page, 20).then((result) => {
      setTotalPages(result.totalPages ?? 1);
      setRows((result.items ?? []).flatMap((order: any) =>
        (order.vendorOrders ?? []).flatMap((vendorOrder: any) => {
          const common = {
            ...vendorOrder,
            parentOrderId: order.id,
            customerId: currentUser?.id ?? '',
            vendorName: vendorOrder.vendor?.name ?? 'Store',
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            customerPhone: order.customerPhone,
            paymentStatus: paymentStatusLabel(vendorOrder.paymentStatus),
          };
          const receipts = vendorOrder.paymentReceipts ?? [];
          return receipts.length
            ? receipts.map((receipt: any) => ({
                ...common,
                historyKey: `${vendorOrder.id}:${receipt.id}`,
              paymentStatus: vendorOrder.paymentStatus === 'REFUNDED'
                ? 'Refunded'
                : paymentStatusLabel(receipt.status),
                paymentReceipt: receipt,
              }))
            : [{ ...common, historyKey: `${vendorOrder.id}:unpaid`, paymentReceipt: undefined }];
        })
      ));
    }).catch(() => toast.error('Could not load payment history.'))
      .finally(() => setLoading(false));
  }, [currentUser?.id, page]);

  const columns: Column<VendorOrder>[] = [
    {
      key: 'id',
      header: 'Vendor Order',
      render: (r) => <span className="font-mono text-xs font-medium">{r.orderNumber ?? r.id.split(':')[0]}</span>,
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
      render: (r) => <span className="text-xs text-zinc-500">{formatDate(r.paymentReceipt?.submittedAt ?? r.updatedAt)}</span>,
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
      {loading ? (
        <p className="text-sm text-zinc-500">Loading payment history...</p>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={rows}
            rowKey={(r) => r.historyKey}
            emptyTitle="No payment records"
            emptyDescription="Payments appear here as soon as you place an order."
          />
          {totalPages > 1 && (
            <div className="flex justify-end items-center gap-3 text-xs">
              <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="disabled:opacity-40">Previous</button>
              <span>Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="disabled:opacity-40">Next</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
