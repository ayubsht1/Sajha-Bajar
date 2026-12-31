import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Building2,
  Check,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { useCartStore } from '@/src/store/useCartStore';
import { useAuthStore } from '@/src/store/useAuthStore';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/Input';
import { EmptyState } from '@/src/components/ui/States';
import { ProductGrid } from '@/src/components/shared/ProductGrid';
import { ProductMedia } from '@/src/components/shared/ProductMedia';
import { marketplaceService } from '@/src/services/marketplaceService';
import type { Product } from '@/src/types';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { reviews, addReview } = useMarketplaceStore();
  const { addItem, openDrawer, wishlistIds, toggleWishlist } = useCartStore();
  const { currentUser, isAuthenticated } = useAuthStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>();
  const [related, setRelated] = useState<Product[]>([]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    marketplaceService.getProductBySlug(slug).then(async (item) => {
      setProduct(item);
      setSelectedVariantId(item?.variants?.[0]?.id);
      if (item) {
        const relatedResult = await marketplaceService.listProducts({
          categoryId: item.categoryId,
          pageSize: 4,
        });
        setRelated(relatedResult.items.filter((candidate) => candidate.id !== item.id).slice(0, 3));
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [slug]);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  if (loading) {
    return <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-zinc-500">Loading product...</div>;
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          title="Product not found"
          description="This item may have been removed or the link may be outdated."
          actionLabel="Browse Marketplace"
          onAction={() => window.history.back()}
        />
      </div>
    );
  }

  const category = product.categoryName ? { id: product.categoryId, name: product.categoryName } : null;
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const isWishlisted = wishlistIds.includes(product.id);
  const selectedVariant = product.variants?.find((variant) => variant.id === selectedVariantId);
  const availableStock = selectedVariant?.stock ?? product.stock;

  const handleAddToCart = () => {
    const selectedVariant = product.variants?.find((variant) => variant.id === selectedVariantId);
    const availableStock = selectedVariant?.stock ?? product.stock;
    if (availableStock <= 0) {
      toast.error('This product is out of stock');
      return;
    }
    void addItem({
      productId: product.id,
      vendorId: product.vendorId,
      variantId: selectedVariantId,
      quantity,
      unitPrice: product.price,
    }).then(() => {
      toast.success(`Added ${quantity} × ${product.name} to bag`);
      openDrawer();
    }).catch((error) => toast.error(error.message));
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !currentUser) {
      toast.error('Please sign in to post a review');
      return;
    }
    if (!reviewTitle.trim() || !reviewComment.trim()) {
      toast.error('Please fill in both title and review comments');
      return;
    }
    addReview({
      productId: product.id,
      userId: currentUser.id,
      userName: currentUser.name,
      rating: reviewRating,
      title: reviewTitle.trim(),
      comment: reviewComment.trim(),
      verifiedPurchase: true,
    });
    setReviewTitle('');
    setReviewComment('');
    setReviewRating(5);
    toast.success('Thank you! Your review has been published.');
  };

  const activeImg = product.images[selectedImageIdx] || product.images[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-16">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
        <Link to="/" className="hover:text-zinc-900">
          Home
        </Link>
        <span>/</span>
        <Link to="/products" className="hover:text-zinc-900">
          Catalog
        </Link>
        {category && (
          <>
            <span>/</span>
            <Link
              to={`/products?category=${category.id}`}
              className="hover:text-zinc-900"
            >
              {category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-zinc-900 truncate">{product.name}</span>
      </nav>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-zinc-200 bg-[#F4F4F5]">
            <ProductMedia src={activeImg} alt={product.name} />
          </div>
          {product.images.length > 1 && (
            <div className="flex items-center gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-16 rounded-lg overflow-hidden border-2 transition-colors ${
                    idx === selectedImageIdx
                      ? 'border-[#0F5132]'
                      : 'border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <ProductMedia src={img} alt={`${product.name} view ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span>{category?.name || product.brand}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">SKU {product.sku}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-zinc-900 leading-tight">
              {product.name}
            </h1>
            <div className="flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 font-medium text-zinc-900 tabular-nums">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                {product.rating > 0 ? product.rating.toFixed(1) : 'New'}
              </span>
              <span className="text-zinc-400">·</span>
              <a href="#reviews" className="text-zinc-600 hover:underline tabular-nums">
                {productReviews.length}{' '}
                {productReviews.length === 1 ? 'review' : 'reviews'}
              </a>
              <span className="text-zinc-400">·</span>
              <span
                className={
                  availableStock > 0 ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'
                }
              >
                {availableStock > 0 ? `${availableStock} in stock` : 'Out of stock'}
              </span>
            </div>
          </div>

          <div className="flex items-baseline gap-3 py-4 border-y border-zinc-200">
            <span className="text-2xl font-bold font-mono tabular-nums text-zinc-900">
              {formatNPR(product.price)}
            </span>
            {product.compareAtPrice && (
              <span className="text-sm text-zinc-400 line-through font-mono tabular-nums">
                {formatNPR(product.compareAtPrice)}
              </span>
            )}
          </div>

          <p className="text-sm text-zinc-600 leading-relaxed">{product.description}</p>

          {product.highlights.length > 0 && (
            <ul className="space-y-2 text-sm text-zinc-700">
              {product.highlights.map((h, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}

          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-600">Select variant</label>
              <select
                value={selectedVariantId ?? ''}
                onChange={(event) => {
                  setSelectedVariantId(event.target.value);
                  setQuantity(1);
                }}
                className="h-10 w-full rounded-lg border border-zinc-200 px-3 text-sm"
              >
                {product.variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {Object.entries(variant.attributes).map(([key, value]) => `${key}: ${value}`).join(', ')} — {formatNPR(variant.price)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-zinc-200 bg-white rounded-lg h-11">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-full flex items-center justify-center text-zinc-600 hover:bg-zinc-100 rounded-l-lg"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums font-medium">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))
                  }
                  className="w-10 h-full flex items-center justify-center text-zinc-600 hover:bg-zinc-100 rounded-r-lg"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <Button
                className="flex-1"
                size="lg"
                disabled={availableStock <= 0}
                onClick={handleAddToCart}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Add to Bag</span>
              </Button>

              <Button
                variant="outline"
                size="lg"
                className="px-3.5"
                aria-label="Save to wishlist"
                onClick={() => {
                  const saved = toggleWishlist(product.id);
                  toast.success(saved ? 'Saved to wishlist' : 'Removed from wishlist');
                }}
              >
                <Heart
                  className={`w-4 h-4 ${isWishlisted ? 'text-red-600 fill-red-600' : ''}`}
                />
              </Button>
            </div>
          </div>

          {/* Vendor & Payment Info Box */}
          {product.vendorName && (
            <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Link
                  to={`/stores/${product.vendorSlug || product.vendorId}`}
                  className="flex items-center gap-3 group min-w-0"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#0F5132]/10 text-[#0F5132] font-bold text-xs font-display flex items-center justify-center shrink-0">
                    {product.vendorName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 group-hover:text-[#0F5132] truncate">
                      {product.vendorName}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Verified store
                    </p>
                  </div>
                </Link>
                <Link
                  to={`/stores/${product.vendorSlug || product.vendorId}`}
                  className="text-xs font-medium text-[#0F5132] hover:underline whitespace-nowrap shrink-0"
                >
                  Visit store
                </Link>
              </div>
              <div className="pt-3 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-600">
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="truncate">Marketplace vendor</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F5132] shrink-0" />
                  <span>Manual receipt verification</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reviews Section */}
      <section id="reviews" className="pt-10 border-t border-zinc-200 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-xl font-semibold font-display text-zinc-900">
              Customer Reviews
            </h2>
            <p className="text-sm text-zinc-500 mt-1">
              {productReviews.length} verified feedback entries for this item.
            </p>
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-zinc-900">Write a Review</h3>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700">Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className="p-1"
                    aria-label={`Rate ${n} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        n <= reviewRating
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-zinc-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <Input
              label="Headline"
              placeholder="Summarize your experience"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
            />
            <Textarea
              label="Review"
              placeholder="Share quality, fit, delivery speed, or transfer experience..."
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
            />
            <Button type="submit" size="sm">
              Post Review
            </Button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {productReviews.length === 0 ? (
            <EmptyState
              icon={<Store className="w-5 h-5" />}
              title="No reviews yet"
              description="Be the first shopper to share feedback about this product."
            />
          ) : (
            productReviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white border border-zinc-200 rounded-xl p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900 text-sm">
                      {rev.userName}
                    </span>
                    {rev.verifiedPurchase && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-700">Verified buyer</span>
                      </>
                    )}
                  </div>
                  <span className="text-xs text-zinc-400">
                    {formatDate(rev.createdAt)}
                  </span>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${
                        n <= rev.rating
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-zinc-200'
                      }`}
                    />
                  ))}
                </div>
                <h4 className="text-sm font-semibold text-zinc-900">{rev.title}</h4>
                <p className="text-sm text-zinc-600 leading-relaxed">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="pt-10 border-t border-zinc-200 space-y-6">
          <h2 className="text-xl font-semibold font-display text-zinc-900">
            Related Products
          </h2>
          <ProductGrid products={related} columns={3} />
        </section>
      )}
    </div>
  );
}
