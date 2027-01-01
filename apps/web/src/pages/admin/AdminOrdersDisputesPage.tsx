import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import type { DisputeStatus, VendorOrder } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Textarea } from '@/src/components/ui/Input';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { ConfirmationDialog } from '@/src/components/ui/ConfirmationDialog';
import { marketplaceService, paymentStatusLabel } from '@/src/services/marketplaceService';

export function AdminOrdersDisputesPage() {
  const { disputes, resolveDispute } = useMarketplaceStore();
  const [vendorOrders, setVendorOrders] = useState<VendorOrder[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<any | null>(null);
  const [paymentImageUrl, setPaymentImageUrl] = useState<string | null>(null);
  const [reviewingPayment, setReviewingPayment] = useState(false);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsTotalPages, setPaymentsTotalPages] = useState(1);
  useEffect(() => {
    Promise.all([
      marketplaceService.listAdminOrders(ordersPage, 50),
      marketplaceService.listAdminPayments(paymentsPage, 50),
    ])
      .then(([result, paymentsResult]) => {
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
          paymentStatus: paymentStatusLabel(row.paymentStatus),
          orderStatus: row.orderStatus === 'PENDING' ? 'Pending' : row.orderStatus === 'CONFIRMED' ? 'Confirmed' : row.orderStatus === 'PROCESSING' ? 'Processing' : row.orderStatus === 'SHIPPED' ? 'Shipped' : row.orderStatus === 'DELIVERED' ? 'Delivered' : 'Cancelled',
          bankDetailsSnapshot: row.bankDetailsSnapshot ?? { bankName: '', accountHolderName: '', accountNumber: '', branchName: '' },
          paymentReceipt: row.paymentReceipt ?? undefined,
          paymentReceipts: row.paymentReceipts ?? [],
          paymentEvents: row.paymentEvents ?? [],
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        }))
      );
      setVendorOrders(rows);
      setPayments(paymentsResult.items ?? []);
      setOrdersTotalPages(result.totalPages ?? 1);
      setPaymentsTotalPages(paymentsResult.totalPages ?? 1);
    }).catch(() => toast.error('Could not load admin orders and payments.'));
  }, [ordersPage, paymentsPage]);
  useEffect(() => {
    if (!selectedPayment?.id) {
      setPaymentImageUrl(null);
      return;
    }
    let imageUrl: string | null = null;
    marketplaceService.getAdminPaymentReceiptFile(selectedPayment.id)
      .then((url) => {
        imageUrl = url;
        setPaymentImageUrl(url);
      })
      .catch(() => toast.error('Could not load private payment receipt.'));
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [selectedPayment?.id]);
  const [tab, setTab] = useState<'orders' | 'payments' | 'disputes'>('orders');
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

  const paymentColumns: Column<any>[] = [
    {
      key: 'reference',
      header: 'Transaction Reference',
      render: (row) => <span className="font-mono text-xs">{row.referenceNumber}</span>,
    },
    { key: 'customer', header: 'Customer', render: (row) => row.vendorOrder.parentOrder.customerName },
    { key: 'vendor', header: 'Store', render: (row) => row.vendorOrder.vendor.name },
    {
      key: 'amount',
      header: 'Submitted Amount',
      align: 'right',
      render: (row) => <span className="font-mono">{formatNPR(row.paymentAmount ?? row.vendorOrder.total)}</span>,
    },
    { key: 'status', header: 'Submission', render: (row) => <OrderStatusBadge status={paymentStatusLabel(row.status)} /> },
    {
      key: 'review',
      header: 'Proof',
      align: 'right',
      render: (row) => (
        <Button size="sm" variant="outline" onClick={() => { setSelectedPayment(row); setNote(''); }}>
          Review
        </Button>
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
          onClick={() => setTab('payments')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
            tab === 'payments' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
          }`}
        >
          Payment Verification ({payments.length})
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
      ) : tab === 'payments' ? (
        <DataTable
          columns={paymentColumns}
          data={payments}
          rowKey={(row) => row.id}
          emptyTitle="No payment submissions"
          emptyDescription="Customer transfer proofs will appear here for manual review."
        />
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
      {tab !== 'disputes' && (
        <div className="flex justify-end items-center gap-3 text-xs">
          <button
            type="button"
            disabled={tab === 'orders' ? ordersPage <= 1 : paymentsPage <= 1}
            onClick={() => tab === 'orders'
              ? setOrdersPage((value) => Math.max(1, value - 1))
              : setPaymentsPage((value) => Math.max(1, value - 1))}
            className="disabled:opacity-40"
          >
            Previous
          </button>
          <span>
            Page {tab === 'orders' ? ordersPage : paymentsPage} of {tab === 'orders' ? ordersTotalPages : paymentsTotalPages}
          </span>
          <button
            type="button"
            disabled={tab === 'orders' ? ordersPage >= ordersTotalPages : paymentsPage >= paymentsTotalPages}
            onClick={() => tab === 'orders'
              ? setOrdersPage((value) => value + 1)
              : setPaymentsPage((value) => value + 1)}
            className="disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {selectedPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-zinc-200 rounded-2xl shadow-xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-500 font-mono">{selectedPayment.referenceNumber}</p>
                <h2 className="text-lg font-semibold font-display text-zinc-900">Manual Payment Review</h2>
              </div>
              <button type="button" onClick={() => setSelectedPayment(null)} className="p-1 text-zinc-400 hover:text-zinc-900">×</button>
            </div>
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {paymentImageUrl && (
                <img src={paymentImageUrl} alt="Private customer payment proof" className="w-full max-h-80 object-contain rounded-xl border border-zinc-200 bg-zinc-50" />
              )}
              <div className="grid grid-cols-2 gap-3 text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-4">
                <p>Customer: <strong>{selectedPayment.vendorOrder.parentOrder.customerName}</strong></p>
                <p>Vendor: <strong>{selectedPayment.vendorOrder.vendor.name}</strong></p>
                <p>Submitted: {formatDate(selectedPayment.submittedAt)}</p>
                <p>Amount: {formatNPR(selectedPayment.paymentAmount ?? selectedPayment.vendorOrder.total)}</p>
                <p>Expected: {formatNPR(selectedPayment.vendorOrder.total)}</p>
                <p>Order payment: {paymentStatusLabel(selectedPayment.vendorOrder.paymentStatus)}</p>
                <p>Transaction date: {selectedPayment.transactionDate ? formatDate(selectedPayment.transactionDate) : '—'}</p>
              </div>
              {selectedPayment.vendorOrder.paymentEvents?.length > 0 && (
                <div className="space-y-1 border-t border-zinc-100 pt-3">
                  <p className="text-xs font-semibold text-zinc-600">Payment history</p>
                  {selectedPayment.vendorOrder.paymentEvents.map((event: any) => (
                    <p key={event.id} className="text-xs text-zinc-500">
                      {event.action} · {event.actor.name} · {formatDate(event.createdAt)}
                      {event.note ? ` · ${event.note}` : ''}
                    </p>
                  ))}
                </div>
              )}
              {selectedPayment.status === 'PENDING_VERIFICATION' && (
                <>
                  <Textarea label="Rejection reason" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      loading={reviewingPayment}
                      onClick={async () => {
                        if (!note.trim()) { toast.error('Provide a rejection reason.'); return; }
                        setReviewingPayment(true);
                        try {
                          await marketplaceService.reviewAdminPayment(selectedPayment.id, 'reject', note);
                          const updated = await marketplaceService.listAdminPayments(paymentsPage, 50);
                          setPayments(updated.items ?? []);
                          setSelectedPayment(null);
                          toast.success('Payment rejected');
                        } catch (error: any) {
                          toast.error(error?.response?.data?.error?.message || 'Could not reject payment.');
                        } finally {
                          setReviewingPayment(false);
                        }
                      }}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      loading={reviewingPayment}
                      onClick={async () => {
                        setReviewingPayment(true);
                        try {
                          await marketplaceService.reviewAdminPayment(selectedPayment.id, 'verify');
                          const updated = await marketplaceService.listAdminPayments(paymentsPage, 50);
                          setPayments(updated.items ?? []);
                          setSelectedPayment(null);
                          toast.success('Payment verified');
                        } catch (error: any) {
                          toast.error(error?.response?.data?.error?.message || 'Could not verify payment.');
                        } finally {
                          setReviewingPayment(false);
                        }
                      }}
                    >
                      <Check className="w-3.5 h-3.5" /> Verify
                    </Button>
                  </div>
                </>
              )}
              {selectedPayment.vendorOrder.paymentStatus === 'VERIFIED' && (
                <div className="space-y-3 border-t border-zinc-100 pt-3">
                  <Textarea label="Refund confirmation / reason" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                  <div className="flex justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      loading={reviewingPayment}
                      onClick={async () => {
                        if (!note.trim()) { toast.error('Record the confirmed external refund details.'); return; }
                        setReviewingPayment(true);
                        try {
                          await marketplaceService.refundAdminVendorOrder(selectedPayment.vendorOrder.id, note);
                          const updated = await marketplaceService.listAdminPayments(paymentsPage, 50);
                          setPayments(updated.items ?? []);
                          setSelectedPayment(null);
                          toast.success('Manual refund recorded');
                        } catch (error: any) {
                          toast.error(error?.response?.data?.error?.message || 'Could not record refund.');
                        } finally {
                          setReviewingPayment(false);
                        }
                      }}
                    >
                      Record External Refund
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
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
