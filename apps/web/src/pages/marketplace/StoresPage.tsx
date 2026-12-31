import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Building2, MapPin, Star } from 'lucide-react';
import { marketplaceService } from '@/src/services/marketplaceService';
import type { Vendor } from '@/src/types';

export function StoresPage() {
  const [activeVendors, setActiveVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    marketplaceService.listStores().then((rows) => {
      setActiveVendors(rows);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-6 border-b border-zinc-200">
        <h1 className="text-3xl font-bold font-display text-zinc-900 tracking-tight">
          Independent Stores
        </h1>
        <p className="text-sm text-zinc-500 mt-1">
          Every verified merchant on SajhaBazaar operates with its own bank account and QR transfer instructions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {loading && <p className="text-sm text-zinc-500">Loading stores...</p>}
        {!loading && activeVendors.length === 0 && <p className="text-sm text-zinc-500">No active stores found.</p>}
        {activeVendors.map((vendor) => {
          return (
            <Link
              key={vendor.id}
              to={`/stores/${vendor.slug}`}
              className="group bg-white border border-zinc-200 rounded-xl p-6 flex flex-col gap-4 transition-all duration-150 hover:border-zinc-300 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#0F5132]/10 text-[#0F5132] font-bold font-display text-base flex items-center justify-center shrink-0">
                    {vendor.logoInitials}
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-zinc-900 font-display group-hover:text-[#0F5132] transition-colors">
                      {vendor.name}
                    </h2>
                    <div className="flex items-center gap-2 text-xs text-zinc-500 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {vendor.city}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-zinc-700 tabular-nums">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        {vendor.rating.toFixed(1)} ({vendor.reviewCount})
                      </span>
                    </div>
                  </div>
                </div>
                <span className="text-xs font-medium text-zinc-500 tabular-nums shrink-0">
                  Verified store
                </span>
              </div>

              <p className="text-sm text-zinc-600 leading-relaxed">{vendor.description}</p>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                  {vendor.tagline}
                </span>
                <span className="text-[#0F5132] font-medium">View Store →</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
