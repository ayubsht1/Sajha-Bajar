import { toast } from 'sonner';
import type { Vendor } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatDate } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';

export function AdminVendorsPage() {
  const { vendors, products, updateVendorStatus, updateVendorCommission } =
    useMarketplaceStore();

  const columns: Column<Vendor>[] = [
    {
      key: 'store',
      header: 'Store',
      render: (r) => (
        <div>
          <p className="font-semibold text-zinc-900">{r.name}</p>
          <p className="text-xs text-zinc-500">
            {r.city} · Joined {formatDate(r.joinedDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'bank',
      header: 'Bank Account',
      render: (r) => (
        <div className="text-xs">
          <p className="text-zinc-800">{r.bankDetails.bankName}</p>
          <p className="font-mono text-zinc-500">{r.bankDetails.accountNumber}</p>
        </div>
      ),
    },
    {
      key: 'products',
      header: 'Items',
      align: 'right',
      render: (r) => (
        <span className="font-mono tabular-nums text-xs">
          {products.filter((p) => p.vendorId === r.id).length}
        </span>
      ),
    },
    {
      key: 'commission',
      header: 'Commission %',
      align: 'right',
      render: (r) => (
        <input
          type="number"
          min={0}
          max={40}
          step={0.5}
          value={r.commissionRate}
          onChange={(e) => {
            updateVendorCommission(r.id, Math.max(0, Number(e.target.value) || 0));
          }}
          className="w-16 h-8 px-2 text-right font-mono tabular-nums text-xs border border-zinc-200 rounded-md bg-white focus:outline-none focus:border-[#0F5132]"
          aria-label={`Commission rate for ${r.name}`}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <OrderStatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Moderation',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-2">
          {r.status !== 'Active' && (
            <Button
              size="sm"
              onClick={() => {
                updateVendorStatus(r.id, 'Active');
                toast.success(`${r.name} approved and live`);
              }}
            >
              Approve
            </Button>
          )}
          {r.status === 'Active' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                updateVendorStatus(r.id, 'Suspended');
                toast.success(`${r.name} suspended`);
              }}
            >
              Suspend
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600">
        Approve new Nepalese merchant applications, adjust per-store commission rates, or suspend inactive accounts.
      </p>
      <DataTable columns={columns} data={vendors} rowKey={(r) => r.id} />
    </div>
  );
}
