import { toast } from 'sonner';
import type { Product, ProductStatus } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatNPR } from '@/src/lib/utils';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { ProductMedia } from '@/src/components/shared/ProductMedia';

export function AdminProductsPage() {
  const { products, vendors, categories, moderateProductStatus } =
    useMarketplaceStore();

  const columns: Column<Product>[] = [
    {
      key: 'product',
      header: 'Product',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg overflow-hidden border border-zinc-200 shrink-0">
            <ProductMedia src={r.images[0]} alt={r.name} />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-zinc-900 truncate max-w-[240px]">{r.name}</p>
            <p className="text-xs text-zinc-500">
              {categories.find((c) => c.id === r.categoryId)?.name}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'vendor',
      header: 'Store',
      render: (r) => (
        <span className="text-xs text-zinc-700">
          {vendors.find((v) => v.id === r.vendorId)?.name || '—'}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      render: (r) => <span className="font-mono tabular-nums text-xs">{formatNPR(r.price)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <OrderStatusBadge status={r.status} />,
    },
    {
      key: 'moderate',
      header: 'Moderation',
      align: 'right',
      render: (r) => (
        <select
          value={r.status}
          onChange={(e) => {
            moderateProductStatus(r.id, e.target.value as ProductStatus);
            toast.success(`${r.name} marked ${e.target.value}`);
          }}
          className="h-8 px-2 text-xs bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-[#0F5132]"
          aria-label={`Moderate ${r.name}`}
        >
          <option value="Active">Active</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Draft">Draft</option>
          <option value="Archived">Archived</option>
        </select>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600">
        Review and moderate product listings published by all vendors across SajhaBazaar.
      </p>
      <DataTable columns={columns} data={products} rowKey={(r) => r.id} />
    </div>
  );
}
