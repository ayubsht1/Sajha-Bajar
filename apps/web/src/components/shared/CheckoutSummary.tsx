import type { CartItem } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatNPR } from '@/src/lib/utils';

export function CheckoutSummary({ items, serverCart }: { items: CartItem[]; serverCart?: any }) {
  const { products, vendors, settings } = useMarketplaceStore();

  if (serverCart) {
    return (
      <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-5">
        <div className="pb-3 border-b border-zinc-100">
          <h3 className="text-base font-semibold text-zinc-900 font-display">Order Summary by Vendor</h3>
          <p className="text-xs text-zinc-500 mt-0.5">{serverCart.vendors.length} separate vendor orders</p>
        </div>
        <div className="space-y-5">
          {serverCart.vendors.map((section: any, index: number) => (
            <div key={section.vendorId} className="pb-4 border-b border-zinc-100 last:border-0 space-y-2.5">
              <div className="text-xs font-semibold text-zinc-900">Order {index + 1}: {section.vendorName}</div>
              <ul className="space-y-1.5 text-sm">
                {section.items.map((row: any) => (
                  <li key={row.id} className="flex justify-between gap-3 text-zinc-700">
                    <span className="truncate">{row.name} × {row.quantity}</span>
                    <span className="font-mono tabular-nums">{formatNPR(row.subtotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex justify-between text-xs text-zinc-500">
                <span>Vendor Shipping</span><span>{section.shippingFee === 0 ? 'Free' : formatNPR(section.shippingFee)}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold text-zinc-900">
                <span>Vendor Total</span><span>{formatNPR(section.total)}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="pt-4 border-t border-zinc-200 space-y-2 text-sm">
          <div className="flex justify-between text-zinc-600"><span>Items Subtotal</span><span>{formatNPR(serverCart.subtotal)}</span></div>
          <div className="flex justify-between text-zinc-600"><span>Combined Shipping</span><span>{formatNPR(serverCart.estimatedShipping)}</span></div>
          <div className="flex justify-between text-base font-semibold text-zinc-900 pt-2 border-t"><span>Grand Total</span><span>{formatNPR(serverCart.estimatedTotal)}</span></div>
        </div>
      </div>
    );
  }

  const grouped = new Map<string, CartItem[]>();
  for (const item of items) {
    const arr = grouped.get(item.vendorId) || [];
    arr.push(item);
    grouped.set(item.vendorId, arr);
  }

  let itemsTotal = 0;
  let totalShipping = 0;

  const sections = Array.from(grouped.entries()).map(([vendorId, groupItems]) => {
    const vendor = vendors.find((v) => v.id === vendorId);
    const rows = groupItems.map((ci) => {
      const product = products.find((p) => p.id === ci.productId);
      const unitPrice = product?.price ?? ci.unitPrice;
      const lineTotal = unitPrice * ci.quantity;
      return { ...ci, product, unitPrice, lineTotal };
    });
    const subtotal = rows.reduce((s, r) => s + r.lineTotal, 0);
    const shipping =
      subtotal >= settings.freeShippingThreshold ? 0 : settings.defaultShippingFee;
    itemsTotal += subtotal;
    totalShipping += shipping;
    return {
      vendorId,
      vendorName: vendor?.name || 'Vendor Store',
      bankName: vendor?.bankDetails.bankName || 'Bank Transfer',
      rows,
      subtotal,
      shipping,
      total: subtotal + shipping,
    };
  });

  const grandTotal = itemsTotal + totalShipping;

  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-5">
      <div className="pb-3 border-b border-zinc-100">
        <h3 className="text-base font-semibold text-zinc-900 font-display">
          Order Summary by Vendor
        </h3>
        <p className="text-xs text-zinc-500 mt-0.5">
          {sections.length} separate vendor {sections.length === 1 ? 'order' : 'orders'} will be created under one parent order.
        </p>
      </div>

      <div className="space-y-5">
        {sections.map((section, idx) => (
          <div
            key={section.vendorId}
            className="pb-4 border-b border-zinc-100 last:border-0 last:pb-0 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-zinc-900">
                Order {idx + 1}: {section.vendorName}
              </span>
              <span className="text-zinc-500 truncate">{section.bankName}</span>
            </div>
            <ul className="space-y-1.5 text-sm">
              {section.rows.map((row) => (
                <li
                  key={row.productId}
                  className="flex items-center justify-between gap-3 text-zinc-700"
                >
                  <span className="truncate">
                    {row.product?.name} × {row.quantity}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatNPR(row.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between text-xs text-zinc-500 pt-1">
              <span>Vendor Shipping</span>
              <span className="font-mono tabular-nums">
                {section.shipping === 0 ? 'Free' : formatNPR(section.shipping)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-900">
              <span>Vendor Payable Total</span>
              <span className="font-mono tabular-nums">{formatNPR(section.total)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-4 border-t border-zinc-200 space-y-2 text-sm">
        <div className="flex justify-between text-zinc-600">
          <span>Items Subtotal</span>
          <span className="font-mono tabular-nums">{formatNPR(itemsTotal)}</span>
        </div>
        <div className="flex justify-between text-zinc-600">
          <span>Combined Shipping</span>
          <span className="font-mono tabular-nums">
            {totalShipping === 0 ? 'Free' : formatNPR(totalShipping)}
          </span>
        </div>
        <div className="flex justify-between text-base font-semibold text-zinc-900 pt-2 border-t border-zinc-100">
          <span>Grand Total</span>
          <span className="font-mono tabular-nums">{formatNPR(grandTotal)}</span>
        </div>
      </div>
    </div>
  );
}
