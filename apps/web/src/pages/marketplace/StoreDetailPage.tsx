import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Building2, Mail, MapPin, Phone, Star } from 'lucide-react';
import { ProductGrid } from '@/src/components/shared/ProductGrid';
import { EmptyState } from '@/src/components/ui/States';
import { marketplaceService } from '@/src/services/marketplaceService';
import type { Product, Vendor } from '@/src/types';

export function StoreDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!slug) return;
    marketplaceService.getStoreBySlug(slug).then((result) => {
      setVendor(result?.vendor ?? null);
      setStoreProducts(result?.products ?? []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-zinc-500">Loading store...</div>;

  if (!vendor) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          title="Store not found"
          description="We could not locate this vendor storefront."
          actionLabel="Browse Stores"
          onAction={() => window.history.back()}
        />
      </div>
    );
  }


  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <nav className="flex items-center gap-2 text-xs text-zinc-500">
        <Link to="/" className="hover:text-zinc-900">Home</Link>
        <span>/</span>
        <Link to="/stores" className="hover:text-zinc-900">Stores</Link>
        <span>/</span>
        <span className="text-zinc-900">{vendor.name}</span>
      </nav>

      <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#0F5132] text-white font-bold font-display text-xl flex items-center justify-center shrink-0">
            {vendor.logoInitials}
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-zinc-900">
              {vendor.name}
            </h1>
            <p className="text-sm text-zinc-600 max-w-2xl">{vendor.description}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 pt-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {vendor.city}, Nepal
              </span>
              <span className="inline-flex items-center gap-1 text-zinc-800">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {vendor.rating.toFixed(1)} ({vendor.reviewCount} reviews)
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                {vendor.phone}
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" />
                {vendor.email}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 text-xs space-y-1 min-w-[240px]">
          <p className="font-semibold text-zinc-900 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#0F5132]" />
            Direct Transfer Account
          </p>
          <p className="text-zinc-700">{vendor.tagline}</p>
          <p className="text-zinc-500">{vendor.city}, Nepal</p>
          <p className="text-zinc-500 pt-1">Full account &amp; QR shown at checkout</p>
        </div>
      </div>

      <section className="space-y-5">
        <h2 className="text-xl font-semibold font-display text-zinc-900">
          Store Catalog ({storeProducts.length})
        </h2>
        <ProductGrid products={storeProducts} columns={3} />
      </section>
    </div>
  );
}
