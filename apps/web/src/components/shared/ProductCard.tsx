import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Plus, Star } from 'lucide-react';
import { toast } from 'sonner';
import type { Product } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { useCartStore } from '@/src/store/useCartStore';
import { cn, formatNPR } from '@/src/lib/utils';
import { ProductMedia } from './ProductMedia';

export function ProductCard({
  product,
  compact = false,
}: {
  product: Product;
  compact?: boolean;
}) {
  const vendor = useMarketplaceStore((s) =>
    s.vendors.find((v) => v.id === product.vendorId)
  );
  const { addItem, openDrawer, wishlistIds, toggleWishlist } = useCartStore();
  const isWishlisted = wishlistIds.includes(product.id);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock <= 0) {
      toast.error('This item is currently out of stock');
      return;
    }
    addItem({
      productId: product.id,
      vendorId: product.vendorId,
      quantity: 1,
      unitPrice: product.price,
    });
    toast.success(`${product.name} added to bag`);
    openDrawer();
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const added = toggleWishlist(product.id);
    toast.success(added ? 'Saved to wishlist' : 'Removed from wishlist');
  };

  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(
          ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100
        )
      : null;

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E4429]/40 rounded-lg"
    >
      {/* Clean unboxed studio image frame */}
      <div
        className={cn(
          'relative w-full overflow-hidden rounded-lg bg-[#EFECE6]',
          compact ? 'aspect-square' : 'aspect-[4/3]'
        )}
      >
        <ProductMedia
          src={product.images[0]}
          alt={product.name}
          className="bg-[#EFECE6]"
          imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.035]"
        />

        {/* Subtle quiet top-left editorial discount note (plain text, zero pill) */}
        {discountPct && (
          <span className="absolute top-3 left-3 text-[11px] font-medium text-[#141413] bg-[#F7F6F3]/92 px-2 py-0.5 rounded-sm tabular-nums">
            −{discountPct}%
          </span>
        )}

        {/* Wishlist affordance */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          className={cn(
            'absolute top-2.5 right-2.5 h-8 w-8 rounded-full flex items-center justify-center transition-all duration-150',
            isWishlisted
              ? 'bg-white text-red-600 shadow-xs'
              : 'bg-white/85 text-[#141413]/75 hover:bg-white hover:text-[#141413] sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
          )}
        >
          <Heart className="w-3.5 h-3.5" fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>

        {/* Bottom quick-add bar — reveals smoothly on desktop hover, clean corner button on mobile */}
        <button
          type="button"
          onClick={handleQuickAdd}
          disabled={product.stock <= 0}
          aria-label={`Add ${product.name} to bag`}
          className="absolute bottom-2.5 right-2.5 sm:inset-x-2.5 sm:bottom-2.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-md bg-[#141413]/92 hover:bg-[#0E4429] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all duration-200 sm:opacity-0 sm:translate-y-1.5 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 focus:opacity-100 focus:translate-y-0 disabled:opacity-40 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Quick Add</span>
        </button>
      </div>

      {/* Tight editorial typography below image */}
      <div className="pt-3 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span className="truncate">{vendor?.name || product.brand}</span>
          {product.rating > 0 && (
            <span className="inline-flex items-center gap-0.5 tabular-nums text-zinc-600 shrink-0">
              <Star className="w-3 h-3 text-[#9A6B2F] fill-[#9A6B2F]" />
              {product.rating.toFixed(1)}
            </span>
          )}
        </div>

        <div className="mt-1 flex items-baseline justify-between gap-3">
          <h3 className="text-[14px] font-medium text-[#141413] leading-snug line-clamp-1 group-hover:text-[#0E4429] transition-colors">
            {product.name}
          </h3>
          <span className="text-[13.5px] font-semibold font-mono tabular-nums text-[#141413] whitespace-nowrap shrink-0">
            {formatNPR(product.price)}
          </span>
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-2 text-[11.5px] text-zinc-500">
          <span>{product.stock === 0 ? 'Sold out' : `${product.stock} available`}</span>
          {product.compareAtPrice && (
            <span className="font-mono tabular-nums line-through text-zinc-400">
              {formatNPR(product.compareAtPrice)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
