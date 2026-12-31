import { useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCartStore } from '@/src/store/useCartStore';
import { formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';

export function CartDrawer() {
  const navigate = useNavigate();
  const { items, serverCart, isDrawerOpen, closeDrawer, updateQuantity, removeItem } = useCartStore();
  if (!isDrawerOpen) return null;

  const groups = serverCart?.vendors ?? [];
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-zinc-950/40" onClick={closeDrawer} />
      <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-zinc-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" />
            <h2 className="text-base font-semibold">Shopping Bag ({items.reduce((sum, item) => sum + item.quantity, 0)})</h2>
          </div>
          <button type="button" onClick={closeDrawer} aria-label="Close shopping bag"><X className="w-4 h-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {groups.length === 0 ? (
            <div className="text-center py-16">
              <ShoppingBag className="w-8 h-8 text-zinc-300 mx-auto mb-3" />
              <p className="text-sm font-medium">Your bag is empty</p>
              <Button className="mt-5" size="sm" onClick={() => { closeDrawer(); navigate('/products'); }}>Browse Products</Button>
            </div>
          ) : groups.map((group: any) => (
            <div key={group.vendorId} className="space-y-3 pb-5 border-b border-zinc-100">
              <div className="flex justify-between text-xs">
                <span className="font-semibold">{group.vendorName}</span>
                <span>Subtotal: {formatNPR(group.subtotal)}</span>
              </div>
              {group.items.map((item: any) => (
                <div key={item.id} className="flex gap-3 items-center">
                  <div className="w-16 h-16 rounded-lg bg-zinc-100 border shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{item.name}</p>
                    <p className="text-xs text-zinc-500">{formatNPR(item.unitPrice)} each</p>
                    <div className="mt-2 flex items-center gap-2">
                      <button type="button" disabled={item.quantity <= 1} onClick={() => void updateQuantity(item.id, item.quantity - 1)} className="h-7 w-7 border rounded"><Minus className="w-3 h-3 mx-auto" /></button>
                      <span className="text-xs">{item.quantity}</span>
                      <button type="button" disabled={item.quantity >= item.stock} onClick={() => void updateQuantity(item.id, item.quantity + 1)} className="h-7 w-7 border rounded"><Plus className="w-3 h-3 mx-auto" /></button>
                      <button type="button" onClick={() => void removeItem(item.id)} className="ml-2 text-xs text-zinc-500"><Trash2 className="w-3 h-3 inline" /> Remove</button>
                    </div>
                  </div>
                  <span className="text-sm font-mono">{formatNPR(item.subtotal)}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
        {serverCart && (
          <div className="border-t px-5 py-4 space-y-3">
            <div className="flex justify-between text-sm"><span>Estimated total</span><strong>{formatNPR(serverCart.estimatedTotal)}</strong></div>
            <Button className="w-full" onClick={() => { closeDrawer(); navigate('/cart'); }}>View Bag</Button>
          </div>
        )}
      </div>
    </div>
  );
}
