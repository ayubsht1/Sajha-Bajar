import type { Category, Vendor } from '@/src/types';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utils';

interface FilterSidebarProps {
  categories: Category[];
  vendors: Vendor[];
  selectedCategory: string;
  selectedVendor: string;
  minPrice: string;
  maxPrice: string;
  onCategoryChange: (id: string) => void;
  onVendorChange: (id: string) => void;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
  onReset: () => void;
}

export function FilterSidebar({
  categories,
  vendors,
  selectedCategory,
  selectedVendor,
  minPrice,
  maxPrice,
  onCategoryChange,
  onVendorChange,
  onMinPriceChange,
  onMaxPriceChange,
  onReset,
}: FilterSidebarProps) {
  const activeVendors = vendors.filter((v) => v.status === 'Active');
  const hasActiveFilter =
    selectedCategory !== 'all' ||
    selectedVendor !== 'all' ||
    minPrice !== '' ||
    maxPrice !== '';

  return (
    <aside className="space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
        <h2 className="text-sm font-semibold text-zinc-900">Filters</h2>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-medium text-[#0F5132] hover:underline"
          >
            Reset all
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-medium text-zinc-500">Category</h3>
        <div className="flex flex-col space-y-1">
          <button
            type="button"
            onClick={() => onCategoryChange('all')}
            className={cn(
              'text-left text-sm py-1.5 px-2.5 rounded-md transition-colors',
              selectedCategory === 'all'
                ? 'bg-zinc-900 text-white font-medium'
                : 'text-zinc-700 hover:bg-zinc-100'
            )}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onCategoryChange(cat.id)}
              className={cn(
                'text-left text-sm py-1.5 px-2.5 rounded-md transition-colors',
                selectedCategory === cat.id
                  ? 'bg-zinc-900 text-white font-medium'
                  : 'text-zinc-700 hover:bg-zinc-100'
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="space-y-2.5 pt-4 border-t border-zinc-200">
        <h3 className="text-xs font-medium text-zinc-500">Price Range (NPR)</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="number"
            min={0}
            placeholder="Min रू"
            value={minPrice}
            onChange={(e) => onMinPriceChange(e.target.value)}
            className="h-9 px-2.5 text-sm bg-white border border-zinc-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-[#0F5132]"
          />
          <input
            type="number"
            min={0}
            placeholder="Max रू"
            value={maxPrice}
            onChange={(e) => onMaxPriceChange(e.target.value)}
            className="h-9 px-2.5 text-sm bg-white border border-zinc-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-[#0F5132]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {[
            { label: 'Under 3k', min: '', max: '3000' },
            { label: '3k–10k', min: '3000', max: '10000' },
            { label: '10k+', min: '10000', max: '' },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                onMinPriceChange(preset.min);
                onMaxPriceChange(preset.max);
              }}
              className="px-2.5 py-1 text-xs rounded-md border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vendor Filter */}
      <div className="space-y-2.5 pt-4 border-t border-zinc-200">
        <h3 className="text-xs font-medium text-zinc-500">Store / Vendor</h3>
        <div className="flex flex-col space-y-1">
          <button
            type="button"
            onClick={() => onVendorChange('all')}
            className={cn(
              'text-left text-sm py-1.5 px-2.5 rounded-md transition-colors',
              selectedVendor === 'all'
                ? 'bg-zinc-900 text-white font-medium'
                : 'text-zinc-700 hover:bg-zinc-100'
            )}
          >
            All Stores
          </button>
          {activeVendors.map((vendor) => (
            <button
              key={vendor.id}
              type="button"
              onClick={() => onVendorChange(vendor.id)}
              className={cn(
                'text-left text-sm py-1.5 px-2.5 rounded-md transition-colors truncate',
                selectedVendor === vendor.id
                  ? 'bg-zinc-900 text-white font-medium'
                  : 'text-zinc-700 hover:bg-zinc-100'
              )}
            >
              {vendor.name}
            </button>
          ))}
        </div>
      </div>

      {hasActiveFilter && (
        <Button variant="outline" size="sm" className="w-full" onClick={onReset}>
          Clear Filters
        </Button>
      )}
    </aside>
  );
}
