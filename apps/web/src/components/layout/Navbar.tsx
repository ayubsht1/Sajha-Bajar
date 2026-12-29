import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useCartStore } from '@/src/store/useCartStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { SearchBar } from '@/src/components/shared/SearchBar';

export function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [dismissAnnouncement, setDismissAnnouncement] = useState(false);

  const { currentUser, isAuthenticated, logout, quickLoginAsRole } = useAuthStore();
  const { items, openDrawer } = useCartStore();
  const { settings } = useMarketplaceStore();
  const cartCount = items.reduce((sum, i) => sum + i.quantity, 0);

  const isNavActive = (path: string, categoryParam?: string) => {
    if (categoryParam) {
      return location.pathname === '/products' && location.search.includes(categoryParam);
    }
    return location.pathname === path && !location.search;
  };

  return (
    <div className="sticky top-0 z-40 bg-[#F7F6F3]/95 backdrop-blur-sm border-b border-[#E4E1D9]">
      {/* Slim editorial announcement bar */}
      {settings.showAnnouncement && !dismissAnnouncement && (
        <div className="bg-[#141816] text-[#EFECE6] text-[11.5px] px-4 h-7 flex items-center justify-center relative tracking-[0.01em]">
          <p className="truncate pr-6">{settings.announcementText}</p>
          <button
            type="button"
            onClick={() => setDismissAnnouncement(true)}
            className="absolute right-3 p-0.5 text-[#EFECE6]/60 hover:text-white"
            aria-label="Dismiss announcement"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Clean 3-zone header */}
      <header className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-6 lg:gap-8">
        {/* Zone 1: Distinctive Monogram + Wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
        >
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-sm bg-[#0E4429] text-[#F7F6F3] font-display font-bold text-xs flex items-center justify-center tracking-tight"
          >
            SB
          </span>
          <span className="text-[19px] font-bold font-display tracking-[-0.02em] text-[#141413]">
            SajhaBazaar
          </span>
        </Link>

        {/* Zone 2: Clean typographic links with animated underline */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-[13.5px] font-medium text-[#141413]/75"
        >
          <Link
            to="/products"
            data-active={isNavActive('/products')}
            className="nav-link-underline hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
          >
            Catalog
          </Link>
          <Link
            to="/products?category=cat-textiles"
            data-active={isNavActive('/products', 'cat-textiles')}
            className="nav-link-underline hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
          >
            Textiles
          </Link>
          <Link
            to="/products?category=cat-leather"
            data-active={isNavActive('/products', 'cat-leather')}
            className="nav-link-underline hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
          >
            Leather
          </Link>
          <Link
            to="/products?category=cat-homeware"
            data-active={isNavActive('/products', 'cat-homeware')}
            className="nav-link-underline hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
          >
            Homeware
          </Link>
          <Link
            to="/stores"
            data-active={isNavActive('/stores')}
            className="nav-link-underline hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
          >
            Stores
          </Link>
        </nav>

        {/* Zone 3: Search, Account switcher & Primary Bag button */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="h-9 w-9 flex items-center justify-center rounded-md text-[#141413]/75 hover:text-[#141413] hover:bg-[#EFECE6] transition-colors"
            aria-label="Toggle search"
          >
            <Search className="w-[17px] h-[17px]" />
          </button>

          {/* Account Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-md text-[13px] font-medium text-[#141413]/80 hover:text-[#141413] hover:bg-[#EFECE6] transition-colors whitespace-nowrap shrink-0"
              aria-expanded={accountMenuOpen}
            >
              <UserIcon className="w-4 h-4 text-zinc-500" />
              <span className="max-w-[96px] truncate">
                {isAuthenticated && currentUser
                  ? currentUser.name.split(' ')[0]
                  : 'Sign In'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>

            {accountMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setAccountMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-60 bg-white border border-[#E4E1D9] rounded-lg shadow-lg py-2 z-20">
                  {isAuthenticated && currentUser ? (
                    <>
                      <div className="px-4 py-2 border-b border-zinc-100">
                        <p className="text-sm font-semibold text-[#141413] truncate">
                          {currentUser.name}
                        </p>
                        <p className="text-xs text-zinc-500 truncate capitalize">
                          {currentUser.role} · {currentUser.email}
                        </p>
                      </div>
                      <div className="py-1">
                        <Link
                          to="/account"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-zinc-700 hover:bg-[#F7F6F3]"
                        >
                          <UserIcon className="w-4 h-4 text-zinc-400" />
                          <span>Customer Account</span>
                        </Link>
                        <Link
                          to="/account/orders"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-zinc-700 hover:bg-[#F7F6F3]"
                        >
                          <ShoppingBag className="w-4 h-4 text-zinc-400" />
                          <span>Orders &amp; Receipts</span>
                        </Link>
                      </div>
                      <div className="py-1 border-t border-zinc-100">
                        <p className="px-4 py-1 text-[11px] font-medium text-zinc-400">
                          Workspaces
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            quickLoginAsRole('vendor', 'vnd-1');
                            setAccountMenuOpen(false);
                            navigate('/vendor');
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-zinc-700 hover:bg-[#F7F6F3] text-left"
                        >
                          <Store className="w-4 h-4 text-[#0E4429]" />
                          <span>Vendor Dashboard</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            quickLoginAsRole('admin');
                            setAccountMenuOpen(false);
                            navigate('/admin');
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-zinc-700 hover:bg-[#F7F6F3] text-left"
                        >
                          <ShieldCheck className="w-4 h-4 text-zinc-600" />
                          <span>Admin Console</span>
                        </button>
                      </div>
                      <div className="pt-1 border-t border-zinc-100">
                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            setAccountMenuOpen(false);
                            navigate('/login');
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 text-left"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="p-2 space-y-1">
                      <Link
                        to="/login"
                        onClick={() => setAccountMenuOpen(false)}
                        className="block px-3 py-2 text-sm font-medium text-[#141413] rounded-md hover:bg-[#F7F6F3]"
                      >
                        Sign In
                      </Link>
                      <Link
                        to="/register"
                        onClick={() => setAccountMenuOpen(false)}
                        className="block px-3 py-2 text-sm text-zinc-700 rounded-md hover:bg-[#F7F6F3]"
                      >
                        Create Account
                      </Link>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={openDrawer}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[#0E4429] text-[#F7F6F3] text-xs font-medium hover:bg-[#09301D] transition-colors whitespace-nowrap shrink-0"
            aria-label="Open shopping bag"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag</span>
            <span className="font-mono tabular-nums text-emerald-200">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden h-9 w-9 flex items-center justify-center rounded-md text-[#141413] hover:bg-[#EFECE6]"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Smooth expandable inline search tray */}
      {searchOpen && (
        <div className="border-t border-[#E4E1D9] bg-white py-3.5 px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl mx-auto">
            <SearchBar
              onSearch={(q) => {
                setSearchOpen(false);
                navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
              }}
            />
          </div>
        </div>
      )}

      {/* Mobile full dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E4E1D9] bg-white px-4 py-4 space-y-4">
          <SearchBar
            onSearch={(q) => {
              setMobileMenuOpen(false);
              navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
            }}
          />
          <nav className="grid grid-cols-1 divide-y divide-zinc-100 text-sm font-medium text-[#141413]">
            <Link
              to="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5"
            >
              Shop Full Catalog
            </Link>
            <Link
              to="/stores"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5"
            >
              Independent Stores
            </Link>
            <Link
              to="/account"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2.5"
            >
              Customer Account
            </Link>
            <Link
              to="/vendor"
              onClick={() => {
                quickLoginAsRole('vendor', 'vnd-1');
                setMobileMenuOpen(false);
              }}
              className="py-2.5 text-[#0E4429]"
            >
              Vendor Dashboard
            </Link>
            <Link
              to="/admin"
              onClick={() => {
                quickLoginAsRole('admin');
                setMobileMenuOpen(false);
              }}
              className="py-2.5"
            >
              Admin Console
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
