import type { Product } from '@/src/types';
import { EmptyState, ProductGridSkeleton } from '@/src/components/ui/States';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: Product[];
  loading?: boolean;
  columns?: 3 | 4;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export function ProductGrid({
  products,
  loading = false,
  columns = 3,
  emptyTitle = 'No matching products',
  emptyDescription = 'Try clearing your search term or selecting a different category.',
  emptyActionLabel,
  onEmptyAction,
}: ProductGridProps) {
  if (loading) {
    return <ProductGridSkeleton count={columns === 4 ? 8 : 6} />;
  }

  if (products.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return (
    <div
      className={
        columns === 4
          ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'
          : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
      }
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
