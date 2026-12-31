import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { DisputeStatus, VendorOrder } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Textarea } from '@/src/components/ui/Input';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { ConfirmationDialog } from '@/src/components/ui/ConfirmationDialog';
import { marketplaceService } from '@/src/services/marketplaceService';

export function AdminOrdersDisputesPage() {
  const { disputes, resolveDispute } = useMarketplaceStore();
  const [vendorOrders, setVendorOrders] = useState<VendorOrder[]>([]);
  useEffect(() => {
    marketplaceService.listAdminOrders().then((result) => {
      const rows = (result.items ?? []).flatMap((order: any) =>
        (order.vendorOrders ?? []).map((row: any) => ({
          id: row.id,
          parentOrderId: order.id,
          vendorId: row.vendorId,
          vendorName: row.vendor?.name ?? 'Store',
          customerId: order.userId ?? '',
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          customerPhone: order.customerPhone,
          shippingAddress: order.shippingAddress,
          items: row.items,
          subtotal: row.subtotal,
          shippingFee: row.shippingFee,
          total: row.total,
          commissionRate: row.commissionRate,
          commissionAmount: row.commissionAmount,
          paymentStatus: 'Awaiting Payment',
          orderStatus: row.orderStatus === 'PENDING' ? 'Pending' : row.orderStatus === 'CONFIRMED' ? 'Confirmed' : row.orderStatus === 'PROCESSING' ? 'Processing' : row.orderStatus === 'SHIPPED' ? 'Shipped' : row.orderStatus === 'DELIVERED' ? 'Delivered' : 'Cancelled',
          bankDetailsSnapshot: { bankName: '', accountHolderName: '', accountNumber: '', branchName: '' },
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        }))
      );
      setVendorOrders(rows);
    }).catch(() => toast.error('Could not load admin orders.'));
  }, []);
  const [tab, setTab] = useState<'orders' | 'disputes'>('orders');
  const [activeDisputeId, setActiveDisputeId] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const orderColumns: Column<VendorOrder>[] = [
    {
      key: 'id',
      header: 'Sub-Order',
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
      key: 'ref',
      header: 'Bank Ref',
      render: (r) => (
        <span className="font-mono text-xs text-zinc-600">
          {r.paymentReceipt?.referenceNumber || '—'}
        </span>
      ),
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (r) => <OrderStatusBadge status={r.paymentStatus} />,
    },
    {
      key: 'status',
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

  const handleResolve = (status: DisputeStatus) => {
    if (!activeDisputeId) return;
    resolveDispute(activeDisputeId, status, note || `Marked ${status} by Admin`);
    setActiveDisputeId(null);
    setNote('');
    toast.success(`Dispute marked ${status}`);
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center p-1 bg-zinc-100 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'orders' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
          }`}
        >
          All Vendor Orders ({vendorOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('disputes')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'disputes' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
          }`}
        >
          Payment Disputes ({disputes.length})
        </button>
      </div>

      {tab === 'orders' ? (
        <DataTable columns={orderColumns} data={vendorOrders} rowKey={(r) => r.id} />
      ) : (
        <div className="space-y-4">
          {disputes.map((d) => (
            <div
              key={d.id}
              className="bg-white border border-zinc-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                  <span className="font-mono font-semibold text-zinc-900">{d.id}</span>
                  <span>·</span>
                  <span>Order {d.vendorOrderId}</span>
                  <span>·</span>
                  <span>{formatDate(d.createdAt)}</span>
                </div>
                <p className="text-sm font-semibold text-zinc-900">
                  {d.customerName} vs {d.vendorName} —{' '}
                  <span className="font-mono tabular-nums">{formatNPR(d.amount)}</span>
                </p>
                <p className="text-xs text-zinc-600">{d.reason}</p>
                {d.resolutionNote && (
                  <p className="text-xs text-emerald-700 pt-1">
                    Resolution: {d.resolutionNote}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <OrderStatusBadge status={d.status} />
                {d.status !== 'Resolved' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActiveDisputeId(d.id);
                      setNote('');
                    }}
                  >
                    Resolve
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(activeDisputeId)}
        title="Resolve Payment Dispute"
        description="Record the verification outcome for both the customer and vendor."
        confirmLabel="Mark Resolved"
        onConfirm={() => handleResolve('Resolved')}
        onCancel={() => setActiveDisputeId(null)}
      >
        <Textarea
          label="Resolution Note"
          rows={3}
          placeholder="Confirmed bank reference with vendor finance team..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </ConfirmationDialog>
    </div>
  );
}
