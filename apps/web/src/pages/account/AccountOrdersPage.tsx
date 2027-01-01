import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/src/store/useAuthStore';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Textarea } from '@/src/components/ui/Input';
import { EmptyState } from '@/src/components/ui/States';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { PaymentInstructions } from '@/src/components/shared/PaymentInstructions';
import { ConfirmationDialog } from '@/src/components/ui/ConfirmationDialog';
import { marketplaceService, paymentStatusLabel } from '@/src/services/marketplaceService';
import type { BankDetails } from '@/src/types';

export function AccountOrdersPage() {
  const { currentUser } = useAuthStore();
  const [vendorOrders, setVendorOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    marketplaceService.listCustomerOrders().then((result) => {
      const rows = (result.items ?? []).flatMap((order: any) =>
        (order.vendorOrders ?? []).map((vendorOrder: any) => ({
          ...vendorOrder,
          parentOrderId: order.id,
          customerId: currentUser?.id,
          vendorName: vendorOrder.vendor?.name ?? 'Store',
          paymentStatus: paymentStatusLabel(vendorOrder.paymentStatus),
          orderStatus: vendorOrder.orderStatus,
          total: vendorOrder.total,
        }))
      );
      setVendorOrders(rows);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [currentUser?.id]);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [disputeOrderId, setDisputeOrderId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  const myOrders = vendorOrders.filter(
    (vo) => vo.customerId === currentUser?.id || !currentUser
  );

  const handleOpenDispute = () => {
    if (!disputeOrderId || !currentUser || !disputeReason.trim()) {
      toast.error('Please describe the payment or delivery issue.');
      return;
    }
    setDisputeOrderId(null);
    setDisputeReason('');
    toast.info('Payment dispute API is not implemented yet.');
  };

  if (loading) {
    return <p className="text-sm text-zinc-500">Loading orders...</p>;
  }

  if (myOrders.length === 0) {
    return (
      <EmptyState
        title="No orders yet"
        description="Once you complete checkout, your vendor-specific orders and transfer statuses will appear here."
        actionLabel="Browse Products"
        onAction={() => (window.location.href = '/products')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {myOrders.map((vo) => {
        const isExpanded = expandedId === vo.id;
        return (
          <div
            key={vo.id}
            className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
          >
            <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                  <span className="font-mono font-semibold text-zinc-900">
                    {vo.id}
                  </span>
                  <span>·</span>
                  <span>Parent {vo.parentOrderId}</span>
                  <span>·</span>
                  <span>{formatDate(vo.createdAt)}</span>
                </div>
                <p className="text-sm font-semibold text-zinc-900">
                  {vo.vendorName}
                </p>
                <p className="text-xs text-zinc-600">
                  {vo.items.map((i: any) => `${i.productName} × ${i.quantity}`).join(', ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 lg:gap-6">
                <div className="text-xs space-y-1">
                  <p className="text-zinc-400">Payment</p>
                  <OrderStatusBadge status={vo.paymentStatus} />
                </div>
                <div className="text-xs space-y-1">
                  <p className="text-zinc-400">Order</p>
                  <OrderStatusBadge status={vo.orderStatus} />
                </div>
                <div className="text-right min-w-[90px]">
                  <p className="text-xs text-zinc-400">Payable</p>
                  <p className="text-sm font-semibold font-mono tabular-nums text-zinc-900">
                    {formatNPR(vo.total)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setExpandedId(isExpanded ? null : vo.id)}
                >
                  <span>{isExpanded ? 'Hide' : 'Manage'}</span>
                  {isExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </Button>
              </div>
            </div>

            {isExpanded && (
              <div className="border-t border-zinc-200 bg-zinc-50/60 p-5 space-y-5">
                {vo.trackingNumber && (
                  <div className="text-xs text-zinc-700 bg-white border border-zinc-200 rounded-lg px-4 py-2.5 flex items-center justify-between">
                    <span>Courier Tracking Number</span>
                    <span className="font-mono font-semibold text-zinc-900">
                      {vo.trackingNumber}
                    </span>
                  </div>
                )}

                <PaymentInstructions
                  vendorOrderId={vo.id}
                  vendorName={vo.vendorName}
                  amountPayable={vo.total}
                  bankDetails={vo.bankDetailsSnapshot as BankDetails}
                  paymentStatus={vo.paymentStatus}
                  paymentReceipt={vo.paymentReceipt}
                  allowUpload
                  onSubmitReceipt={async (payload) => {
                    await marketplaceService.submitPaymentReceipt(vo.id, payload);
                    const result = await marketplaceService.listCustomerOrders();
                    setVendorOrders((result.items ?? []).flatMap((order: any) =>
                      (order.vendorOrders ?? []).map((vendorOrder: any) => ({
                        ...vendorOrder,
                        parentOrderId: order.id,
                        customerId: currentUser?.id,
                        vendorName: vendorOrder.vendor?.name ?? 'Store',
                        paymentStatus: paymentStatusLabel(vendorOrder.paymentStatus),
                      }))
                    ));
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Link
                    to={`/order-confirmation/${vo.parentOrderId}`}
                    className="text-xs font-medium text-[#0F5132] hover:underline"
                  >
                    Open full parent order receipt ({vo.parentOrderId})
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDisputeOrderId(vo.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-600 hover:text-red-600"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Report Payment Issue</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <ConfirmationDialog
        open={Boolean(disputeOrderId)}
        title="Open Payment Dispute"
        description={`Submit a dispute for order ${disputeOrderId}. Our marketplace admin team will review the transfer proof with the store.`}
        confirmLabel="Submit Dispute"
        onConfirm={handleOpenDispute}
        onCancel={() => {
          setDisputeOrderId(null);
          setDisputeReason('');
        }}
      >
        <Textarea
          label="Issue Description"
          placeholder="Explain the transfer timing, reference number mismatch, or missing confirmation..."
          rows={3}
          value={disputeReason}
          onChange={(e) => setDisputeReason(e.target.value)}
        />
      </ConfirmationDialog>
    </div>
  );
}
