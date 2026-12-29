import { Link, useParams } from 'react-router-dom';
import { Building2, Mail, MapPin, Phone, Star } from 'lucide-react';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { ProductGrid } from '@/src/components/shared/ProductGrid';
import { EmptyState } from '@/src/components/ui/States';

export function StoreDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { vendors, products } = useMarketplaceStore();
  const vendor = vendors.find((v) => v.slug === slug || v.id === slug);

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

  const storeProducts = products.filter(
    (p) => p.vendorId === vendor.id && p.status === 'Active'
  );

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
          <p className="text-zinc-700">{vendor.bankDetails.bankName}</p>
          <p className="text-zinc-500">{vendor.bankDetails.branchName}</p>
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
