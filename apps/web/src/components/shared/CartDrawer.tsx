import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCartStore } from '@/src/store/useCartStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { ProductMedia } from './ProductMedia';

export function CartDrawer() {
  const navigate = useNavigate();
  const { items, isDrawerOpen, closeDrawer, updateQuantity, removeItem } =
    useCartStore();
  const { products, vendors, settings } = useMarketplaceStore();

  if (!isDrawerOpen) return null;

  // Group items by vendor
  const vendorGroups = new Map<string, typeof items>();
  for (const item of items) {
    const existing = vendorGroups.get(item.vendorId) || [];
    existing.push(item);
    vendorGroups.set(item.vendorId, existing);
  }

  let grandTotal = 0;
  const groups = Array.from(vendorGroups.entries()).map(([vendorId, groupItems]) => {
    const vendor = vendors.find((v) => v.id === vendorId);
    const detailed = groupItems.map((ci) => {
      const product = products.find((p) => p.id === ci.productId);
      const unitPrice = product?.price ?? ci.unitPrice;
      return { ...ci, product, unitPrice, lineTotal: unitPrice * ci.quantity };
    });
    const subtotal = detailed.reduce((sum, d) => sum + d.lineTotal, 0);
    const shipping =
      subtotal >= settings.freeShippingThreshold ? 0 : settings.defaultShippingFee;
    grandTotal += subtotal + shipping;
    return { vendorId, vendorName: vendor?.name || 'Store', detailed, subtotal, shipping };
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div
        className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[1px]"
        onClick={closeDrawer}
      />
      <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-zinc-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-zinc-700" />
            <h2 className="text-base font-semibold text-zinc-900 font-display">
              Shopping Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg"
            aria-label="Close shopping bag"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-8 h-8 text-zinc-300 mb-3" />
              <p className="text-sm font-medium text-zinc-900">Your bag is empty</p>
              <p className="text-xs text-zinc-500 mt-1">
                Explore independent stores across Nepal and add items to your bag.
              </p>
              <Button
                className="mt-5"
                size="sm"
                onClick={() => {
                  closeDrawer();
                  navigate('/products');
                }}
              >
                Browse Products
              </Button>
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.vendorId} className="space-y-3 pb-5 border-b border-zinc-100 last:border-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-900">{group.vendorName}</span>
                  <span className="text-zinc-500 font-mono tabular-nums">
                    Subtotal: {formatNPR(group.subtotal)}
                  </span>
                </div>
                <div className="space-y-3">
                  {group.detailed.map((item) => (
                    <div key={item.productId} className="flex gap-3">
                      <Link
                        to={`/products/${item.product?.slug || item.productId}`}
                        onClick={closeDrawer}
                        className="w-16 h-16 rounded-lg overflow-hidden border border-zinc-200 shrink-0"
                      >
                        <ProductMedia
                          src={item.product?.images[0]}
                          alt={item.product?.name || 'Item'}
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/products/${item.product?.slug || item.productId}`}
                            onClick={closeDrawer}
                            className="text-sm font-medium text-zinc-900 hover:text-[#0F5132] line-clamp-1"
                          >
                            {item.product?.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeItem(item.productId)}
                            className="text-zinc-400 hover:text-red-600 p-0.5 shrink-0"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-zinc-500 font-mono tabular-nums mt-0.5">
                          {formatNPR(item.unitPrice)} each
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center border border-zinc-200 rounded-md">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.productId, item.quantity - 1)
                              }
                              className="h-7 w-7 flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-mono tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.productId, item.quantity + 1)
                              }
                              className="h-7 w-7 flex items-center justify-center text-zinc-600 hover:bg-zinc-100"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold text-zinc-900 font-mono tabular-nums">
                            {formatNPR(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-zinc-500">
                  {group.shipping === 0
                    ? 'Free delivery from this store'
                    : `Store delivery: ${formatNPR(group.shipping)}`}
                </p>
              </div>
            ))
          )}
        </div>

        {groups.length > 0 && (
          <div className="p-5 border-t border-zinc-200 bg-zinc-50/70 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">
                Estimated Total ({groups.length}{' '}
                {groups.length === 1 ? 'store' : 'stores'})
              </span>
              <span className="text-base font-semibold text-zinc-900 font-mono tabular-nums">
                {formatNPR(grandTotal)}
              </span>
            </div>
            <p className="text-xs text-zinc-500">
              Each vendor receives its own sub-order and bank transfer instructions at checkout.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                variant="outline"
                onClick={() => {
                  closeDrawer();
                  navigate('/cart');
                }}
              >
                View Cart
              </Button>
              <Button
                onClick={() => {
                  closeDrawer();
                  navigate('/checkout');
                }}
              >
                Checkout
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
