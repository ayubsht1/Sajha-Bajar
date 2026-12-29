import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCartStore } from '@/src/store/useCartStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/States';
import { ProductMedia } from '@/src/components/shared/ProductMedia';
import { CheckoutSummary } from '@/src/components/shared/CheckoutSummary';

export function CartPage() {
  const navigate = useNavigate();
  const { items, updateQuantity, removeItem } = useCartStore();
  const { products, vendors, settings } = useMarketplaceStore();

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          icon={<ShoppingBag className="w-6 h-6" />}
          title="Your shopping bag is empty"
          description="Browse independent Nepalese stores and add products to begin checkout."
          actionLabel="Explore Catalog"
          onAction={() => navigate('/products')}
        />
      </div>
    );
  }

  const vendorGroups = new Map<string, typeof items>();
  for (const item of items) {
    const arr = vendorGroups.get(item.vendorId) || [];
    arr.push(item);
    vendorGroups.set(item.vendorId, arr);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-5 border-b border-zinc-200">
        <h1 className="text-3xl font-bold font-display text-zinc-900">
          Shopping Bag
        </h1>
        <p className="text-sm text-zinc-500 mt-1">
          Items are grouped by store so you can review each vendor’s subtotal and delivery fee.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {Array.from(vendorGroups.entries()).map(([vendorId, groupItems]) => {
            const vendor = vendors.find((v) => v.id === vendorId);
            const subtotal = groupItems.reduce((sum, ci) => {
              const p = products.find((x) => x.id === ci.productId);
              return sum + (p?.price ?? ci.unitPrice) * ci.quantity;
            }, 0);
            const shipping =
              subtotal >= settings.freeShippingThreshold
                ? 0
                : settings.defaultShippingFee;

            return (
              <div
                key={vendorId}
                className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-zinc-50/80 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to={`/stores/${vendor?.slug || vendorId}`}
                    className="text-sm font-semibold text-zinc-900 hover:text-[#0F5132]"
                  >
                    {vendor?.name || 'Store'}
                  </Link>
                  <span className="text-xs text-zinc-500">
                    {vendor?.bankDetails.bankName} ·{' '}
                    {shipping === 0
                      ? 'Free shipping'
                      : `Shipping ${formatNPR(shipping)}`}
                  </span>
                </div>

                <div className="divide-y divide-zinc-100">
                  {groupItems.map((ci) => {
                    const product = products.find((p) => p.id === ci.productId);
                    const unitPrice = product?.price ?? ci.unitPrice;
                    return (
                      <div key={ci.productId} className="p-5 flex gap-4 items-center">
                        <Link
                          to={`/products/${product?.slug || ci.productId}`}
                          className="w-20 h-20 rounded-lg overflow-hidden border border-zinc-200 shrink-0"
                        >
                          <ProductMedia
                            src={product?.images[0]}
                            alt={product?.name || 'Product'}
                          />
                        </Link>

                        <div className="flex-1 min-w-0">
                          <Link
                            to={`/products/${product?.slug || ci.productId}`}
                            className="text-sm font-semibold text-zinc-900 hover:text-[#0F5132] line-clamp-1"
                          >
                            {product?.name}
                          </Link>
                          <p className="text-xs text-zinc-500 font-mono tabular-nums mt-0.5">
                            {formatNPR(unitPrice)} each
                          </p>
                          <div className="mt-3 flex items-center gap-3">
                            <div className="inline-flex items-center border border-zinc-200 rounded-md">
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(ci.productId, ci.quantity - 1)
                                }
                                className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center text-xs font-mono tabular-nums">
                                {ci.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(ci.productId, ci.quantity + 1)
                                }
                                className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeItem(ci.productId)}
                              className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold text-zinc-900 font-mono tabular-nums">
                            {formatNPR(unitPrice * ci.quantity)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="px-5 py-3 bg-zinc-50/50 border-t border-zinc-100 flex items-center justify-between text-sm">
                  <span className="text-zinc-600">Vendor Subtotal</span>
                  <span className="font-semibold text-zinc-900 font-mono tabular-nums">
                    {formatNPR(subtotal + shipping)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <CheckoutSummary items={items} />
          <Button
            className="w-full"
            size="lg"
            onClick={() => navigate('/checkout')}
          >
            <span>Proceed to Checkout</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Link
            to="/products"
            className="block text-center text-xs font-medium text-zinc-600 hover:text-zinc-900"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
