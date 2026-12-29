import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { Category } from '@/src/types';
import { ProductMedia } from './ProductMedia';

export function CategoryCard({
  category,
  count,
}: {
  category: Category;
  count: number;
}) {
  return (
    <Link
      to={`/products?category=${category.id}`}
      className="group flex flex-col bg-white border border-zinc-200 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-sm"
    >
      {category.image ? (
        <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-100">
          <ProductMedia
            src={category.image}
            alt={category.name}
            imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
      ) : (
        <div className="aspect-[4/3] w-full flex flex-col justify-between p-5 bg-[#F4F4F5] border-b border-zinc-100">
          <span className="text-xs font-mono text-zinc-500">Category</span>
          <span className="text-2xl font-display font-semibold text-zinc-900 leading-tight">
            {category.name}
          </span>
        </div>
      )}
      <div className="p-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-zinc-900 truncate group-hover:text-[#0F5132] transition-colors">
            {category.name}
          </h3>
          <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
            {count} {count === 1 ? 'item' : 'items'}
          </p>
        </div>
        <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#0F5132] group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>
    </Link>
  );
}
