import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { formatDateTime, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/States';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { PaymentInstructions } from '@/src/components/shared/PaymentInstructions';
import { marketplaceService, paymentStatusLabel } from '@/src/services/marketplaceService';
import type { BankDetails } from '@/src/types';

export function OrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [parentOrder, setParentOrder] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!orderId) return;
    marketplaceService.getCustomerOrder(orderId).then((order) => {
      setParentOrder(order);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [orderId]);

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-zinc-500">Loading order...</div>;
  if (!parentOrder) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          title="Order not found"
          description="We could not find this order confirmation record."
          actionLabel="View My Orders"
          onAction={() => window.history.back()}
        />
      </div>
    );
  }

  const subOrders = parentOrder.vendorOrders ?? [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3.5">
          <CheckCircle2 className="w-7 h-7 text-[#0F5132] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#0F5132]">
              Order Created · {formatDateTime(parentOrder.createdAt)}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-zinc-900">
              Parent Order {parentOrder.id}
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Your checkout has been split into{' '}
              <strong className="font-semibold text-zinc-900">
                {subOrders.length} separate vendor{' '}
                {subOrders.length === 1 ? 'order' : 'orders'}
              </strong>
              . Transfer the exact NPR amount to each store below and upload your receipt to start manual verification.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <p className="text-zinc-500">Deliver To</p>
            <p className="font-medium text-zinc-900 mt-0.5">
              {parentOrder.shippingAddress.fullName}
            </p>
            <p className="text-zinc-600">
              {parentOrder.shippingAddress.streetAddress},{' '}
              {parentOrder.shippingAddress.city}
            </p>
          </div>
          <div>
            <p className="text-zinc-500">Contact</p>
            <p className="font-medium text-zinc-900 mt-0.5">
              {parentOrder.customerPhone}
            </p>
            <p className="text-zinc-600 truncate">{parentOrder.customerEmail}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-zinc-500">Combined Total</p>
            <p className="text-lg font-bold font-mono tabular-nums text-zinc-900 mt-0.5">
              {formatNPR(parentOrder.grandTotal)}
            </p>
          </div>
        </div>
      </div>

      {/* Per-vendor payment instructions & receipt submission */}
      <div className="space-y-6">
        {subOrders.map((vo: any, idx: number) => (
          <div key={vo.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="text-sm">
                <span className="font-semibold text-zinc-900">
                  Vendor Order {idx + 1} of {subOrders.length}
                </span>
                <span className="text-zinc-400 mx-2">·</span>
                <span className="font-mono text-xs text-zinc-600">{vo.id}</span>
              </div>
              <OrderStatusBadge status={vo.orderStatus} />
            </div>

            <div className="bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-zinc-700">
                {vo.items
                  .map((i: any) => `${i.productName} × ${i.quantity}`)
                  .join(', ')}
              </span>
              <span className="font-mono tabular-nums text-zinc-600">
                Subtotal {formatNPR(vo.subtotal)} + Shipping{' '}
                {vo.shippingFee === 0 ? 'Free' : formatNPR(vo.shippingFee)}
              </span>
            </div>

            <PaymentInstructions
              vendorOrderId={vo.id}
              vendorName={vo.vendor?.name ?? 'Store'}
              amountPayable={vo.total}
              bankDetails={vo.bankDetailsSnapshot as BankDetails}
              paymentStatus={paymentStatusLabel(vo.paymentStatus)}
              paymentReceipt={vo.paymentReceipt}
              allowUpload
              onSubmitReceipt={async (payload) => {
                await marketplaceService.submitPaymentReceipt(vo.id, payload);
                const refreshed = await marketplaceService.getCustomerOrder(orderId!);
                setParentOrder(refreshed);
              }}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-200">
        <Link to="/products">
          <Button variant="outline">Continue Shopping</Button>
        </Link>
        <Link to="/account/orders">
          <Button>
            <span>Track in Order History</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
