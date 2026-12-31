import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { marketplaceService } from '@/src/services/marketplaceService';
import type { Product } from '@/src/types';
import { FilterSidebar } from '@/src/components/shared/FilterSidebar';
import { ProductGrid } from '@/src/components/shared/ProductGrid';
import { SearchBar } from '@/src/components/shared/SearchBar';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utils';
import type { Category, Vendor } from '@/src/types';

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([marketplaceService.listCategories(), marketplaceService.listStores()])
      .then(([categoryRows, vendorRows]) => {
        setCategories(categoryRows);
        setVendors(vendorRows);
      })
      .catch(() => setLoadError('Could not load catalog filters.'));
  }, []);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('category') || 'all');
  const [vendorId, setVendorId] = useState(searchParams.get('vendor') || 'all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc' | 'newest'>('popular');
  const [page, setPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const [results, setResults] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSearch(searchParams.get('q') || '');
    setCategoryId(searchParams.get('category') || 'all');
    setVendorId(searchParams.get('vendor') || 'all');
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    marketplaceService
      .listProducts({
        search,
        categoryId,
        vendorId,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        sortBy,
        page,
        pageSize: 6,
      })
      .then((res) => {
        if (!cancelled) {
          setResults(res.items);
          setTotal(res.total);
          setTotalPages(res.totalPages);
          setLoadError(null);
          setLoading(false);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setResults([]);
          setLoadError(error?.response?.data?.error?.message || 'Could not load products.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [search, categoryId, vendorId, minPrice, maxPrice, sortBy, page]);

  const handleReset = () => {
    setSearch('');
    setCategoryId('all');
    setVendorId('all');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('popular');
    setPage(1);
    setSearchParams({});
  };

  const activeCategoryName =
    categoryId === 'all'
      ? 'Full Catalog'
      : categories.find((c) => c.id === categoryId)?.name || 'Catalog';

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-10 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E4E1D9]">
        <div>
          <p className="text-xs text-[#0E4429] font-medium">
            {activeCategoryName === 'Full Catalog' ? 'Marketplace Index' : 'Department'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold font-display text-[#141413] tracking-tight mt-0.5">
            {activeCategoryName}
          </h1>
          <p className="text-xs text-zinc-500 mt-1 tabular-nums">
            {total} {total === 1 ? 'listing' : 'listings'} across verified Nepalese stores
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-full sm:w-64">
            <SearchBar
              initialValue={search}
              placeholder="Search items or stores..."
              onSearch={(q) => {
                setSearch(q);
                setPage(1);
              }}
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as typeof sortBy);
              setPage(1);
            }}
            aria-label="Sort products"
            className="h-10 px-3 text-xs font-medium bg-white border border-[#E4E1D9] rounded-lg text-[#141413] focus:outline-none focus:border-[#0E4429]"
          >
            <option value="popular">Popular</option>
            <option value="newest">Newest First</option>
            <option value="price-asc">Price: Low → High</option>
            <option value="price-desc">Price: High → Low</option>
          </select>

          <Button
            variant="outline"
            size="md"
            className="lg:hidden"
            onClick={() => setMobileFilterOpen(true)}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </Button>
        </div>
      </div>

      {/* Clean horizontal department switcher */}
      <div className="flex items-center gap-5 overflow-x-auto no-scrollbar border-b border-[#E4E1D9] pb-2.5">
        <button
          type="button"
          onClick={() => {
            setCategoryId('all');
            setPage(1);
          }}
          className={cn(
            'text-xs font-medium whitespace-nowrap shrink-0 transition-colors pb-1 border-b-2',
            categoryId === 'all'
              ? 'border-[#0E4429] text-[#141413]'
              : 'border-transparent text-zinc-500 hover:text-[#141413]'
          )}
        >
          All Departments
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setCategoryId(cat.id);
              setPage(1);
            }}
            className={cn(
              'text-xs font-medium whitespace-nowrap shrink-0 transition-colors pb-1 border-b-2',
              categoryId === cat.id
                ? 'border-[#0E4429] text-[#141413]'
                : 'border-transparent text-zinc-500 hover:text-[#141413]'
            )}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-2">
        <div className="hidden lg:block lg:col-span-3">
          <div className="sticky top-28">
            <FilterSidebar
              categories={categories}
              vendors={vendors}
              selectedCategory={categoryId}
              selectedVendor={vendorId}
              minPrice={minPrice}
              maxPrice={maxPrice}
              onCategoryChange={(id) => {
                setCategoryId(id);
                setPage(1);
              }}
              onVendorChange={(id) => {
                setVendorId(id);
                setPage(1);
              }}
              onMinPriceChange={(v) => {
                setMinPrice(v);
                setPage(1);
              }}
              onMaxPriceChange={(v) => {
                setMaxPrice(v);
                setPage(1);
              }}
              onReset={handleReset}
            />
          </div>
        </div>

        <div className="lg:col-span-9 space-y-10">
          {loadError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3">
              {loadError}
            </p>
          )}
          <ProductGrid
            products={results}
            loading={loading}
            columns={3}
            emptyActionLabel="Reset Filters"
            onEmptyAction={handleReset}
          />

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-6 border-t border-[#E4E1D9]">
              <p className="text-xs text-zinc-500 tabular-nums">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-zinc-950/40"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xs bg-[#F7F6F3] h-full overflow-y-auto p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold font-display">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="p-1 text-zinc-500 hover:text-[#141413]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <FilterSidebar
              categories={categories}
              vendors={vendors}
              selectedCategory={categoryId}
              selectedVendor={vendorId}
              minPrice={minPrice}
              maxPrice={maxPrice}
              onCategoryChange={(id) => {
                setCategoryId(id);
                setPage(1);
              }}
              onVendorChange={(id) => {
                setVendorId(id);
                setPage(1);
              }}
              onMinPriceChange={(v) => {
                setMinPrice(v);
                setPage(1);
              }}
              onMaxPriceChange={(v) => {
                setMaxPrice(v);
                setPage(1);
              }}
              onReset={handleReset}
            />
            <Button
              className="w-full mt-6"
              onClick={() => setMobileFilterOpen(false)}
            >
              Show {total} Results
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
