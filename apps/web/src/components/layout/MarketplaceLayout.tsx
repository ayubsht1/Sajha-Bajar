import { Link, Outlet, useLocation } from 'react-router-dom';
import { Compass, Home, ShoppingBag, Store, User } from 'lucide-react';
import { useCartStore } from '@/src/store/useCartStore';
import { cn } from '@/src/lib/utils';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { CartDrawer } from '@/src/components/shared/CartDrawer';

export function MarketplaceLayout() {
  const location = useLocation();
  const { items, openDrawer } = useCartStore();
  const count = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F3] text-[#141413] pb-16 md:pb-0">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />

      {/* Mobile thumb-zone bottom bar (compact <= 56px so sticky total stays under 15% viewport) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#F7F6F3]/96 backdrop-blur-sm border-t border-[#E4E1D9] grid grid-cols-5 items-center"
      >
        <Link
          to="/"
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full',
            location.pathname === '/' ? 'text-[#0E4429]' : 'text-zinc-500'
          )}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </Link>
        <Link
          to="/products"
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full',
            location.pathname.startsWith('/products') ? 'text-[#0E4429]' : 'text-zinc-500'
          )}
        >
          <Compass className="w-4 h-4" />
          <span>Catalog</span>
        </Link>
        <Link
          to="/stores"
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full',
            location.pathname.startsWith('/stores') ? 'text-[#0E4429]' : 'text-zinc-500'
          )}
        >
          <Store className="w-4 h-4" />
          <span>Stores</span>
        </Link>
        <button
          type="button"
          onClick={openDrawer}
          className="relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-zinc-500 h-full"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Bag{count > 0 ? ` (${count})` : ''}</span>
        </button>
        <Link
          to="/account"
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full',
            location.pathname.startsWith('/account') ? 'text-[#0E4429]' : 'text-zinc-500'
          )}
        >
          <User className="w-4 h-4" />
          <span>Account</span>
        </Link>
      </nav>
    </div>
  );
}
