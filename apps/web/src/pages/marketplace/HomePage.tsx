import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Plus, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '@/src/store/useCartStore';
import { HERO_IMAGE } from '@/src/data/mockData';
import { formatNPR } from '@/src/lib/utils';
import { ProductCard } from '@/src/components/shared/ProductCard';
import { ProductMedia } from '@/src/components/shared/ProductMedia';
import { SearchBar } from '@/src/components/shared/SearchBar';
import { Button } from '@/src/components/ui/Button';
import { marketplaceService } from '@/src/services/marketplaceService';
import type { Category, Product, Vendor } from '@/src/types';

export function HomePage() {
  const { addItem, openDrawer } = useCartStore();
  const [shelfTab, setShelfTab] = useState<'bestsellers' | 'trending' | 'newest'>('bestsellers');
  const [activeProducts, setActiveProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  useEffect(() => {
    Promise.all([
      marketplaceService.listProducts({ pageSize: 24 }),
      marketplaceService.listCategories(),
      marketplaceService.listStores(),
    ]).then(([catalog, categoryRows, vendorRows]) => {
      setActiveProducts(catalog.items);
      setCategories(categoryRows);
      setVendors(vendorRows);
    }).catch(() => undefined);
  }, []);

  // Featured hero product spotlight (asymmetric feature)
  const spotlightProduct =
    activeProducts.find((p) => p.id === 'prd-1') || activeProducts[0];
  const secondaryHighlights = activeProducts
    .filter((p) => p.id !== spotlightProduct?.id)
    .slice(0, 4);

  const shelfProducts =
    shelfTab === 'bestsellers'
      ? activeProducts.filter((p) => p.bestSeller).slice(0, 4)
      : shelfTab === 'trending'
      ? activeProducts.filter((p) => p.trending).slice(0, 4)
      : [...activeProducts]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 4);

  const featuredVendors = vendors
    .filter((v) => v.status === 'Active' && v.featured)
    .slice(0, 4);

  const textileCat = categories.find((c) => c.id === 'cat-textiles') || categories[0];
  const leatherCat = categories.find((c) => c.id === 'cat-leather') || categories[1];
  const homeCat = categories.find((c) => c.id === 'cat-homeware') || categories[2];
  const otherCats = categories.filter(
    (c) =>
      c.id !== textileCat?.id && c.id !== leatherCat?.id && c.id !== homeCat?.id
  );

  return (
    <div className="space-y-20 lg:space-y-24 pb-8">
      {/* 1. Asymmetric Editorial Hero */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 lg:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between gap-8 py-2">
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-xs text-[#0E4429] font-medium">
                <span>Kathmandu Valley &amp; Beyond</span>
                <span aria-hidden="true" className="text-zinc-400">·</span>
                <span className="text-zinc-600">{featuredVendors.length}+ Verified Stores</span>
              </div>

              <h1 className="text-[clamp(2.35rem,4.4vw,3.85rem)] font-bold font-display tracking-[-0.03em] text-[#141413] leading-[1.03] [text-wrap:balance]">
                Goods made to keep, from independent Nepalese stores.
              </h1>

              <p className="text-[15.5px] text-zinc-600 leading-relaxed max-w-md">
                Shop handwoven pashmina, vegetable-tanned leather, stoneware, and workspace audio in one checkout—paid directly to each maker via bank transfer or QR.
              </p>

              <div className="max-w-md pt-1">
                <SearchBar placeholder="Search cashmere, satchels, stoneware, audio..." />
              </div>

              {/* Quick browse text links (clean underline, zero pill boxes) */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-500">
                <span className="text-zinc-400">Popular:</span>
                <Link to="/products?q=cashmere" className="hover:text-[#0E4429] underline underline-offset-4 decoration-zinc-300">
                  Cashmere
                </Link>
                <Link to="/products?q=leather" className="hover:text-[#0E4429] underline underline-offset-4 decoration-zinc-300">
                  Leather Bags
                </Link>
                <Link to="/products?q=stoneware" className="hover:text-[#0E4429] underline underline-offset-4 decoration-zinc-300">
                  Stoneware
                </Link>
                <Link to="/products?q=headphones" className="hover:text-[#0E4429] underline underline-offset-4 decoration-zinc-300">
                  Audio
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#E4E1D9]">
              <Link to="/products">
                <Button size="lg">
                  <span>Shop the Catalog</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link
                to="/stores"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#141413] hover:text-[#0E4429] transition-colors"
              >
                <span>Browse Independent Stores</span>
                <ArrowUpRight className="w-4 h-4 text-zinc-400" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            <Link
              to={`/products/${spotlightProduct?.slug || ''}`}
              className="group relative flex-1 min-h-[300px] sm:min-h-[420px] lg:min-h-[490px] w-full rounded-xl overflow-hidden bg-[#EFECE6]"
            >
              <img
                src={HERO_IMAGE}
                alt="Curated Nepalese craft goods including Himalayan cashmere throw, matte black stoneware teapot, and brushed brass vessel"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.025]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
              <div className="absolute bottom-5 inset-x-5 sm:bottom-6 sm:inset-x-6 flex flex-wrap items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-[11px] text-white/80 tracking-wide">
                    Spring 2026 Edit · Kathmandu &amp; Bhaktapur
                  </p>
                  <p className="text-lg sm:text-xl font-display font-semibold mt-0.5">
                    Everyday Objects &amp; Tactile Living
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-white/95 text-[#141413] px-3 py-1.5 rounded-md group-hover:bg-[#0E4429] group-hover:text-white transition-colors">
                  Explore Edit
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Asymmetric Department Bento (NOT identical cards) */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex items-end justify-between gap-4 mb-6 pb-3 border-b border-[#E4E1D9]">
          <h2 className="text-2xl sm:text-[26px] font-semibold font-display tracking-tight text-[#141413]">
            Departments
          </h2>
          <Link
            to="/products"
            className="text-xs font-medium text-[#0E4429] hover:underline whitespace-nowrap"
          >
            View full index →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5">
          {/* Tall feature department */}
          {textileCat && (
            <Link
              to={`/products?category=${textileCat.id}`}
              className="md:col-span-5 group relative aspect-[4/3] md:aspect-auto md:min-h-[380px] rounded-xl overflow-hidden bg-[#EFECE6]"
            >
              <ProductMedia
                src={textileCat.image}
                alt={textileCat.name}
                imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
              <div className="absolute bottom-5 inset-x-5 flex items-end justify-between text-white">
                <div>
                  <h3 className="text-xl font-display font-semibold">{textileCat.name}</h3>
                  <p className="text-xs text-white/80 mt-0.5">{textileCat.description}</p>
                </div>
                <ArrowUpRight className="w-5 h-5 shrink-0 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
            </Link>
          )}

          {/* Right asymmetric column */}
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-5">
            {homeCat && (
              <Link
                to={`/products?category=${homeCat.id}`}
                className="sm:col-span-2 group relative aspect-[16/8] rounded-xl overflow-hidden bg-[#EFECE6]"
              >
                <ProductMedia
                  src={homeCat.image}
                  alt={homeCat.name}
                  imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                <div className="absolute bottom-4 inset-x-5 flex items-end justify-between text-white">
                  <div>
                    <h3 className="text-lg font-display font-semibold">{homeCat.name}</h3>
                    <p className="text-xs text-white/80">{homeCat.description}</p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 shrink-0" />
                </div>
              </Link>
            )}

            {leatherCat && (
              <Link
                to={`/products?category=${leatherCat.id}`}
                className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#EFECE6]"
              >
                <ProductMedia
                  src={leatherCat.image}
                  alt={leatherCat.name}
                  imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                <div className="absolute bottom-4 inset-x-4 flex items-center justify-between text-white">
                  <span className="text-base font-display font-semibold">{leatherCat.name}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </Link>
            )}

            {/* Clean typographic department stack */}
            <div className="flex flex-col divide-y divide-[#E4E1D9] border-y border-[#E4E1D9] justify-center">
              {otherCats.map((cat) => {
                const count = activeProducts.filter((p) => p.categoryId === cat.id).length;
                return (
                  <Link
                    key={cat.id}
                    to={`/products?category=${cat.id}`}
                    className="group flex items-center justify-between gap-3 py-3.5 px-1 hover:pl-2 transition-all"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#141413] group-hover:text-[#0E4429]">
                        {cat.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 tabular-nums">
                        {count} {count === 1 ? 'listing' : 'listings'}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#0E4429]" />
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Curated Spotlight Spread (1 Large Editorial Feature + 2x2 Compact Grid) */}
      {spotlightProduct && (
        <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex items-end justify-between gap-4 mb-6 pb-3 border-b border-[#E4E1D9]">
            <div>
              <h2 className="text-2xl sm:text-[26px] font-semibold font-display tracking-tight text-[#141413]">
                Editor’s Selection
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Standout pieces from active valley studios
              </p>
            </div>
            <Link
              to="/products"
              className="text-xs font-medium text-[#0E4429] hover:underline whitespace-nowrap"
            >
              See all items →
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Large Hero Feature Card */}
            <div className="lg:col-span-6 space-y-4">
              <Link
                to={`/products/${spotlightProduct.slug}`}
                className="block aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#EFECE6]"
              >
                <ProductMedia
                  src={spotlightProduct.images[0]}
                  alt={spotlightProduct.name}
                  imgClassName="transition-transform duration-500 hover:scale-[1.03]"
                />
              </Link>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pt-1">
                <div className="space-y-1.5 max-w-md">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span className="font-medium text-[#0E4429]">Featured Piece</span>
                    <span aria-hidden="true">·</span>
                    <span>{spotlightProduct.brand}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 tabular-nums text-zinc-700">
                      <Star className="w-3 h-3 text-[#9A6B2F] fill-[#9A6B2F]" />
                      {spotlightProduct.rating.toFixed(1)}
                    </span>
                  </div>
                  <Link
                    to={`/products/${spotlightProduct.slug}`}
                    className="block text-xl sm:text-2xl font-display font-semibold text-[#141413] hover:text-[#0E4429] transition-colors"
                  >
                    {spotlightProduct.name}
                  </Link>
                  <p className="text-sm text-zinc-600 leading-relaxed line-clamp-2">
                    {spotlightProduct.description}
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                  <div className="sm:text-right">
                    <p className="text-lg font-bold font-mono tabular-nums text-[#141413]">
                      {formatNPR(spotlightProduct.price)}
                    </p>
                    {spotlightProduct.compareAtPrice && (
                      <p className="text-xs font-mono tabular-nums line-through text-zinc-400">
                        {formatNPR(spotlightProduct.compareAtPrice)}
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      void addItem({
                        productId: spotlightProduct.id,
                        vendorId: spotlightProduct.vendorId,
                        quantity: 1,
                        unitPrice: spotlightProduct.price,
                      }).then(() => {
                        toast.success(`${spotlightProduct.name} added to bag`);
                        openDrawer();
                      }).catch((error) => toast.error(error.message));
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Bag</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* Tight 2x2 Companion Studio Grid */}
            <div className="lg:col-span-6 grid grid-cols-2 gap-x-5 gap-y-7">
              {secondaryHighlights.map((product) => (
                <ProductCard key={product.id} product={product} compact />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Dense Horizontal Shelf with Interactive Tabs */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-3 border-b border-[#E4E1D9]">
          <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
            {[
              { id: 'bestsellers', label: 'Best Sellers' },
              { id: 'trending', label: 'Trending Now' },
              { id: 'newest', label: 'Just Added' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setShelfTab(tab.id as 'bestsellers' | 'trending' | 'newest')
                }
                className={`text-lg sm:text-xl font-display font-semibold whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
                  shelfTab === tab.id
                    ? 'text-[#141413] underline underline-offset-8 decoration-[#0E4429] decoration-2'
                    : 'text-zinc-400 hover:text-zinc-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <Link
            to="/products"
            className="text-xs font-medium text-[#0E4429] hover:underline whitespace-nowrap shrink-0"
          >
            Browse all {activeProducts.length} items →
          </Link>
        </div>

        <div className="flex md:grid md:grid-cols-4 gap-5 overflow-x-auto no-scrollbar pb-2 md:pb-0 snap-x snap-mandatory">
          {shelfProducts.map((product) => (
            <div key={product.id} className="min-w-[72vw] sm:min-w-[44vw] md:min-w-0 snap-start">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </section>

      {/* 5. Independent Stores Ledger (Editorial Hairline Rows — NO cookie-cutter boxes) */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-28">
            <p className="text-xs font-medium text-[#0E4429]">Verified Directory</p>
            <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-[#141413] leading-tight">
              Meet the studios behind the catalog.
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Every vendor manages their own inventory, fulfills directly from their workshop or showroom, and receives payments straight to their verified Nepalese bank account.
            </p>
            <div className="pt-2">
              <Link to="/stores">
                <Button variant="outline" size="md">
                  View All Stores
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#E4E1D9] border-y border-[#E4E1D9]">
            {featuredVendors.map((vendor) => {
              const sampleProduct = activeProducts.find((p) => p.vendorId === vendor.id);
              const count = activeProducts.filter((p) => p.vendorId === vendor.id).length;
              return (
                <Link
                  key={vendor.id}
                  to={`/stores/${vendor.slug}`}
                  className="group py-5 flex items-center justify-between gap-5 hover:bg-white/60 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 h-16 sm:w-20 sm:h-16 rounded-md overflow-hidden bg-[#EFECE6] shrink-0">
                      <ProductMedia
                        src={sampleProduct?.images[0]}
                        alt={vendor.name}
                        imgClassName="transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                        <span>{vendor.city}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-zinc-700">
                          {vendor.rating.toFixed(1)} rating
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{count} items</span>
                      </div>
                      <h3 className="text-base font-display font-semibold text-[#141413] group-hover:text-[#0E4429] transition-colors truncate">
                        {vendor.name}
                      </h3>
                      <p className="text-xs text-zinc-600 line-clamp-1">{vendor.tagline}</p>
                    </div>
                  </div>
                  <div className="hidden sm:flex items-center gap-4 shrink-0">
                    <span className="text-[11px] font-mono text-zinc-500">
                      {vendor.bankDetails.bankName.split(' ')[0]} QR
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-[#0E4429]" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Editorial Direct Transfer Process Ledger */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="border-t border-[#E4E1D9] pt-12 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
          <div className="space-y-2">
            <p className="font-mono text-xs text-[#0E4429]">01. Split Checkout</p>
            <h3 className="text-base font-display font-semibold text-[#141413]">
              One bag, clear vendor orders
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Add goods from multiple stores together. At checkout we generate separate sub-orders with individual subtotals under one parent reference.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-mono text-xs text-[#0E4429]">02. Direct Bank or QR</p>
            <h3 className="text-base font-display font-semibold text-[#141413]">
              Zero payment gateway markups
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Transfer the exact NPR amount straight to each store’s bank account via Fonepay, ConnectIPS, or mobile banking, then attach your slip.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-mono text-xs text-[#0E4429]">03. Manual Verification</p>
            <h3 className="text-base font-display font-semibold text-[#141413]">
              Reviewed before dispatch
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Uploads enter Verification Pending until the merchant confirms funds on their statement—giving both buyers and stores full transparency.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
