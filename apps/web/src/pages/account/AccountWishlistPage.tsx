import { Star } from 'lucide-react';
import { useCartStore } from '@/src/store/useCartStore';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatDate } from '@/src/lib/utils';
import { ProductGrid } from '@/src/components/shared/ProductGrid';

export function AccountWishlistPage() {
  const { wishlistIds } = useCartStore();
  const { currentUser } = useAuthStore();
  const { products, reviews } = useMarketplaceStore();

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));
  const myReviews = reviews.filter((r) => r.userId === currentUser?.id);

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold font-display text-zinc-900">
            Saved Wishlist ({savedProducts.length})
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Products bookmarked for later purchase.
          </p>
        </div>
        <ProductGrid
          products={savedProducts}
          columns={3}
          emptyTitle="Your wishlist is empty"
          emptyDescription="Click the heart icon on any product card to save it here."
        />
      </section>

      <section className="space-y-4 pt-6 border-t border-zinc-200">
        <div>
          <h2 className="text-base font-semibold font-display text-zinc-900">
            My Reviews ({myReviews.length})
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Feedback you have shared across marketplace stores.
          </p>
        </div>
        {myReviews.length === 0 ? (
          <p className="text-sm text-zinc-500">You have not posted any reviews yet.</p>
        ) : (
          <div className="space-y-3">
            {myReviews.map((rev) => {
              const prod = products.find((p) => p.id === rev.productId);
              return (
                <div
                  key={rev.id}
                  className="bg-white border border-zinc-200 rounded-xl p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-900">
                      {prod?.name || 'Product'}
                    </span>
                    <span>{formatDate(rev.createdAt)}</span>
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
                  <p className="text-sm font-medium text-zinc-900">{rev.title}</p>
                  <p className="text-xs text-zinc-600">{rev.comment}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
