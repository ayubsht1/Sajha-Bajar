import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Check, Eye, X, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { OrderStatus, Vendor, VendorOrder } from '@/src/types';
import { formatDateTime, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/Input';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { marketplaceService, paymentStatusLabel } from '@/src/services/marketplaceService';

export function VendorOrdersPage() {
  const { vendor } = useOutletContext<{ vendor: Vendor }>();
  const [vendorOrders, setVendorOrders] = useState<VendorOrder[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingOrders, setLoadingOrders] = useState(true);
  useEffect(() => {
    setLoadingOrders(true);
    marketplaceService.listVendorOrders(page, 20).then((result) => {
      setTotalPages(result.totalPages ?? 1);
      setVendorOrders((result.items ?? []).map((row: any) => ({
        id: row.id,
        parentOrderId: row.parentOrderId,
        vendorId: row.vendorId,
        vendorName: vendor?.name ?? 'Store',
        customerId: '',
        customerName: row.parentOrder?.customerName ?? '',
        customerEmail: '',
        customerPhone: row.parentOrder?.customerPhone ?? '',
        shippingAddress: row.parentOrder?.shippingAddress ?? {},
        items: (row.items ?? []).map((item: any) => ({
          productId: item.productId,
          productName: item.productName,
          productImage: item.productImage,
          sku: item.sku,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
        })),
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
        trackingNumber: row.trackingNumber ?? undefined,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      })));
    }).catch(() => toast.error('Could not load vendor orders.'))
      .finally(() => setLoadingOrders(false));
  }, [vendor?.id, vendor?.name, page]);

  const [filterPayment, setFilterPayment] = useState<string>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [trackingDraft, setTrackingDraft] = useState('');
  const [paymentImageUrl, setPaymentImageUrl] = useState<string | null>(null);
  const [reviewingPayment, setReviewingPayment] = useState(false);

  const myOrders = vendorOrders
    .filter((vo) => vo.vendorId === vendor?.id)
    .filter((vo) =>
      filterPayment === 'all' ? true : vo.paymentStatus === filterPayment
    );

  const selectedOrder = vendorOrders.find((o) => o.id === selectedOrderId) || null;

  useEffect(() => {
    if (!selectedOrder?.paymentReceipt?.id) {
      setPaymentImageUrl(null);
      return;
    }
    let imageUrl: string | null = null;
    marketplaceService.getVendorPaymentReceiptFile(selectedOrder.paymentReceipt.id)
      .then((url) => {
        imageUrl = url;
        setPaymentImageUrl(url);
      })
      .catch(() => toast.error('Could not load private payment receipt.'));
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [selectedOrder?.paymentReceipt?.id]);

  const columns: Column<VendorOrder>[] = [
    {
      key: 'id',
      header: 'Sub-Order',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-zinc-900">{r.id}</p>
          <p className="text-[11px] text-zinc-500">Parent {r.parentOrderId}</p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (r) => (
        <div>
          <p className="text-sm font-medium text-zinc-900">{r.customerName}</p>
          <p className="text-xs text-zinc-500">{r.customerPhone}</p>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Payable',
      align: 'right',
      render: (r) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatNPR(r.total)}
        </span>
      ),
    },
    {
      key: 'payment',
      header: 'Payment Status',
      render: (r) => <OrderStatusBadge status={r.paymentStatus} />,
    },
    {
      key: 'status',
      header: 'Fulfillment',
      render: (r) => <OrderStatusBadge status={r.orderStatus} />,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSelectedOrderId(r.id);
            setTrackingDraft(r.trackingNumber || '');
            setRejectReason('');
          }}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Inspect</span>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg">
          {['all', 'Verification Pending', 'Awaiting Payment', 'Verified', 'Rejected'].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterPayment(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filterPayment === st
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {st === 'all' ? 'All Orders' : st}
              </button>
            )
          )}
        </div>
        <span className="text-xs text-zinc-500 tabular-nums">
          {myOrders.length} orders
        </span>
      </div>

      {loadingOrders ? (
        <p className="text-sm text-zinc-500">Loading vendor orders...</p>
      ) : (
        <DataTable
          columns={columns}
          data={myOrders}
          rowKey={(r) => r.id}
          emptyTitle="No orders match this filter"
          emptyDescription="Incoming sub-orders and uploaded payment slips appear here."
        />
      )}
      {!loadingOrders && totalPages > 1 && (
        <div className="flex justify-end items-center gap-3 text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="disabled:opacity-40">Previous</button>
          <span>Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)} className="disabled:opacity-40">Next</button>
        </div>
      )}

      {/* Order & Payment Receipt Inspection Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 overflow-y-auto">
          <div className="w-full max-w-3xl bg-white border border-zinc-200 rounded-2xl shadow-xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-500 font-mono">
                  {selectedOrder.id} · Parent {selectedOrder.parentOrderId}
                </p>
                <h2 className="text-lg font-semibold font-display text-zinc-900">
                  Order &amp; Receipt Review
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="p-1 text-zinc-400 hover:text-zinc-900 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left: Customer & Items */}
                <div className="space-y-4">
                  <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl text-xs space-y-1">
                    <p className="font-semibold text-zinc-900 text-sm">
                      {selectedOrder.customerName}
                    </p>
                    <p className="text-zinc-600">{selectedOrder.customerEmail}</p>
                    <p className="text-zinc-600 font-mono">{selectedOrder.customerPhone}</p>
                    <p className="text-zinc-600 pt-1">
                      {selectedOrder.shippingAddress.streetAddress},{' '}
                      {selectedOrder.shippingAddress.city},{' '}
                      {selectedOrder.shippingAddress.district}
                    </p>
                  </div>

                  <div className="space-y-2 text-sm">
                    <p className="text-xs font-semibold text-zinc-500">Order Items</p>
                    {selectedOrder.items.map((item) => (
                      <div
                        key={item.productId}
                        className="flex items-center justify-between py-2 border-b border-zinc-100"
                      >
                        <span>
                          {item.productName} × {item.quantity}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatNPR(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between text-xs text-zinc-500 pt-1">
                      <span>Platform Commission ({selectedOrder.commissionRate}%)</span>
                      <span className="font-mono tabular-nums">
                        -{formatNPR(selectedOrder.commissionAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-semibold text-zinc-900 pt-1">
                      <span>Total Payable</span>
                      <span className="font-mono tabular-nums">
                        {formatNPR(selectedOrder.total)}
                      </span>
                    </div>
                  </div>

                  {/* Order Status Updater */}
                  <div className="pt-3 border-t border-zinc-200 space-y-3">
                    <Select
                      label="Update Order Status"
                      value={selectedOrder.orderStatus}
                      onChange={async (e) => {
                        const statusMap: Record<string, string> = {
                          Pending: 'PENDING',
                          Confirmed: 'CONFIRMED',
                          Processing: 'PROCESSING',
                          Shipped: 'SHIPPED',
                          Delivered: 'DELIVERED',
                        };
                        try {
                          await marketplaceService.updateVendorOrderStatus(
                            selectedOrder.id,
                            statusMap[e.target.value],
                            trackingDraft
                          );
                          toast.success(`Order status set to ${e.target.value}`);
                        } catch (error: any) {
                          toast.error(error?.response?.data?.error?.message || 'Could not update status.');
                        }
                      }}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Processing">Processing</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                    </Select>
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <Input
                          label="Tracking Number (Optional)"
                          placeholder="e.g. NCM-KTM-12345"
                          value={trackingDraft}
                          onChange={(e) => setTrackingDraft(e.target.value)}
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="md"
                        onClick={async () => {
                          const statusMap: Record<string, string> = {
                            Pending: 'PENDING', Confirmed: 'CONFIRMED', Processing: 'PROCESSING',
                            Shipped: 'SHIPPED', Delivered: 'DELIVERED',
                          };
                          try {
                            await marketplaceService.updateVendorOrderStatus(
                              selectedOrder.id,
                              statusMap[selectedOrder.orderStatus] ?? 'CONFIRMED',
                              trackingDraft
                            );
                            toast.success('Tracking number saved');
                          } catch (error: any) {
                            toast.error(error?.response?.data?.error?.message || 'Could not save tracking.');
                          }
                        }}
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Right: Payment Proof Verification */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-zinc-500">
                      Payment Proof
                    </p>
                    <OrderStatusBadge status={selectedOrder.paymentStatus} />
                  </div>

                  {selectedOrder.paymentReceipt ? (
                    <div className="space-y-3">
                      {paymentImageUrl && (
                        <img
                          src={paymentImageUrl}
                          alt="Customer bank transfer slip"
                          className="w-full max-h-72 object-contain rounded-xl border border-zinc-200 bg-zinc-50"
                        />
                      )}
                      <div className="text-xs space-y-1 bg-zinc-50 border border-zinc-200 rounded-lg p-3">
                        <p>
                          Ref:{' '}
                          <span className="font-mono font-semibold text-zinc-900">
                            {selectedOrder.paymentReceipt.referenceNumber}
                          </span>
                        </p>
                        <p className="text-zinc-500">
                          Submitted {formatDateTime(selectedOrder.paymentReceipt.submittedAt)}
                        </p>
                        {selectedOrder.paymentReceipt.paymentAmount != null && (
                          <p className="text-zinc-500">
                            Amount {formatNPR(selectedOrder.paymentReceipt.paymentAmount)}
                            {selectedOrder.paymentReceipt.transactionDate &&
                              ` · ${formatDateTime(selectedOrder.paymentReceipt.transactionDate)}`}
                          </p>
                        )}
                        {selectedOrder.paymentReceipt.note && (
                          <p className="text-zinc-700 pt-1">
                            Note: {selectedOrder.paymentReceipt.note}
                          </p>
                        )}
                      </div>

                      {selectedOrder.paymentReceipt.status === 'PENDING_VERIFICATION' && (
                        <>
                          <Textarea
                            label="Rejection reason (required to reject)"
                            rows={2}
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                          />
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              loading={reviewingPayment}
                              onClick={async () => {
                                if (!rejectReason.trim()) {
                                  toast.error('Provide a rejection reason.');
                                  return;
                                }
                                setReviewingPayment(true);
                                try {
                                  const receipt = await marketplaceService.reviewVendorPayment(
                                    selectedOrder.paymentReceipt!.id,
                                    'reject',
                                    rejectReason
                                  );
                                  setVendorOrders((rows) => rows.map((row) => row.id === selectedOrder.id
                                    ? { ...row, paymentStatus: 'Rejected', paymentReceipt: receipt }
                                    : row));
                                  toast.success('Payment rejected; the customer can resubmit proof.');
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
                                  const receipt = await marketplaceService.reviewVendorPayment(
                                    selectedOrder.paymentReceipt!.id,
                                    'verify'
                                  );
                                  setVendorOrders((rows) => rows.map((row) => row.id === selectedOrder.id
                                    ? { ...row, paymentStatus: 'Verified', paymentReceipt: receipt }
                                    : row));
                                  toast.success('Payment verified');
                                } catch (error: any) {
                                  toast.error(error?.response?.data?.error?.message || 'Could not verify payment.');
                                } finally {
                                  setReviewingPayment(false);
                                }
                              }}
                            >
                              <Check className="w-3.5 h-3.5" />
                              Verify Payment
                            </Button>
                          </div>
                        </>
                      )}
                      {(selectedOrder.paymentReceipts?.length ?? 0) > 1 && (
                        <div className="border-t border-zinc-200 pt-3 space-y-1">
                          <p className="text-xs font-semibold text-zinc-600">Submission history</p>
                          {selectedOrder.paymentReceipts?.map((receipt) => (
                            <p key={receipt.id} className="text-xs text-zinc-500">
                              {receipt.referenceNumber} · {receipt.status} · {formatDateTime(receipt.submittedAt)}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-8 text-center border border-dashed border-zinc-200 rounded-xl bg-zinc-50 text-xs text-zinc-500">
                      Customer has not uploaded a payment screenshot yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
