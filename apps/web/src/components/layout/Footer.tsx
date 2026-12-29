import { Link, useNavigate } from 'react-router-dom';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { useAuthStore } from '@/src/store/useAuthStore';

export function Footer() {
  const { settings } = useMarketplaceStore();
  const { quickLoginAsRole } = useAuthStore();
  const navigate = useNavigate();

  return (
    <footer className="bg-[#141816] text-[#EFECE6] mt-20">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-sm bg-[#EFECE6] text-[#0E4429] font-display font-bold text-xs flex items-center justify-center"
              >
                SB
              </span>
              <span className="text-xl font-bold font-display tracking-tight text-white">
                SajhaBazaar
              </span>
            </Link>
            <p className="text-sm text-[#EFECE6]/70 leading-relaxed max-w-sm">
              A calm, direct-to-maker multi-vendor marketplace serving shoppers across Nepal. Every independent store maintains its own verified bank account and QR transfer instructions.
            </p>
            <p className="text-xs text-[#EFECE6]/50 font-mono">
              NPR (रू) · Direct Bank Transfer &amp; Manual Verification
            </p>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold text-white tracking-wide mb-3.5">
              Shop
            </h3>
            <ul className="space-y-2.5 text-sm text-[#EFECE6]/70">
              <li><Link to="/products" className="hover:text-white transition-colors">All Products</Link></li>
              <li><Link to="/products?category=cat-textiles" className="hover:text-white transition-colors">Textiles</Link></li>
              <li><Link to="/products?category=cat-leather" className="hover:text-white transition-colors">Bags &amp; Leather</Link></li>
              <li><Link to="/stores" className="hover:text-white transition-colors">Store Directory</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-xs font-semibold text-white tracking-wide mb-3.5">
              Workspaces
            </h3>
            <ul className="space-y-2.5 text-sm text-[#EFECE6]/70">
              <li><Link to="/account" className="hover:text-white transition-colors">Customer Account</Link></li>
              <li><Link to="/account/orders" className="hover:text-white transition-colors">Orders &amp; Receipts</Link></li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    quickLoginAsRole('vendor', 'vnd-1');
                    navigate('/vendor');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Vendor Dashboard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    quickLoginAsRole('admin');
                    navigate('/admin');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Admin Console
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-xs font-semibold text-white tracking-wide mb-3.5">
              Kathmandu Desk
            </h3>
            <ul className="space-y-2 text-sm text-[#EFECE6]/70">
              <li>Jhamsikhel, Lalitpur 44700, Nepal</li>
              <li>{settings.supportEmail}</li>
              <li className="font-mono tabular-nums text-xs text-[#EFECE6]/85 pt-0.5">
                {settings.supportPhone}
              </li>
              <li className="text-xs text-[#EFECE6]/50 pt-1">
                Sun – Fri, 10:00 AM – 6:30 PM NPT
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#EFECE6]/50">
          <p>© {new Date().getFullYear()} {settings.platformName}. All rights reserved.</p>
          <p>Curated Nepalese Commerce · Nationwide Delivery</p>
        </div>
      </div>
    </footer>
  );
}
