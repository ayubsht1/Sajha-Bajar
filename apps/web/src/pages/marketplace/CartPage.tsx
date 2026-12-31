import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCartStore } from '@/src/store/useCartStore';
import { useAuthStore } from '@/src/store/useAuthStore';
import { formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/States';
import { CheckoutSummary } from '@/src/components/shared/CheckoutSummary';

export function CartPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { items, serverCart, loading, refreshCart, updateQuantity, removeItem } = useCartStore();

  useEffect(() => {
    if (isAuthenticated) void refreshCart();
  }, [isAuthenticated, refreshCart]);

  if (!loading && items.length === 0) {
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-5 border-b border-zinc-200">
        <h1 className="text-3xl font-bold font-display text-zinc-900">Shopping Bag</h1>
        <p className="text-sm text-zinc-500 mt-1">Items and totals are calculated from the live database.</p>
      </div>
      {loading && <p className="text-sm text-zinc-500">Loading cart...</p>}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {(serverCart?.vendors ?? []).map((vendor: any) => (
            <div key={vendor.vendorId} className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 bg-zinc-50/80 border-b border-zinc-200 flex justify-between">
                <span className="text-sm font-semibold">{vendor.vendorName}</span>
                <span className="text-xs text-zinc-500">{vendor.shippingFee === 0 ? 'Free shipping' : `Shipping ${formatNPR(vendor.shippingFee)}`}</span>
              </div>
              <div className="divide-y divide-zinc-100">
                {vendor.items.map((item: any) => (
                  <div key={item.id} className="p-5 flex gap-4 items-center">
                    <Link to={`/products/${item.productId}`} className="w-20 h-20 rounded-lg bg-zinc-100 border border-zinc-200 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-zinc-900">{item.name}</p>
                      <p className="text-xs text-zinc-500 font-mono mt-0.5">{item.sku} · {formatNPR(item.unitPrice)} each</p>
                      {!item.available && <p className="text-xs text-red-600 mt-1">{item.availabilityMessage}</p>}
                      <div className="mt-3 flex items-center gap-3">
                        <div className="inline-flex items-center border border-zinc-200 rounded-md">
                          <button type="button" onClick={() => void updateQuantity(item.id, item.quantity - 1)} disabled={item.quantity <= 1} className="h-8 w-8 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                          <span className="w-8 text-center text-xs font-mono">{item.quantity}</span>
                          <button type="button" onClick={() => void updateQuantity(item.id, item.quantity + 1)} disabled={item.quantity >= item.stock} className="h-8 w-8 flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
                        </div>
                        <button type="button" onClick={() => void removeItem(item.id)} className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" />Remove</button>
                      </div>
                    </div>
                    <p className="text-sm font-semibold font-mono">{formatNPR(item.subtotal)}</p>
                  </div>
                ))}
              </div>
              <div className="px-5 py-3 bg-zinc-50/50 flex justify-between text-sm"><span>Vendor Total</span><span className="font-semibold">{formatNPR(vendor.total)}</span></div>
            </div>
          ))}
        </div>
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <CheckoutSummary items={items} serverCart={serverCart} />
          <Button className="w-full" size="lg" onClick={() => navigate(isAuthenticated ? '/checkout' : '/login')}>
            <span>{isAuthenticated ? 'Proceed to Checkout' : 'Sign in to Checkout'}</span><ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
