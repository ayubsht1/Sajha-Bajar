import { toast } from 'sonner';
import type { User } from '@/src/types';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';

export function AdminCustomersPage() {
  const { users, toggleUserStatus } = useAuthStore();
  const { vendorOrders } = useMarketplaceStore();

  const customers = users.filter((u) => u.role === 'customer');

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Customer',
      render: (r) => (
        <div>
          <p className="font-medium text-zinc-900">{r.name}</p>
          <p className="text-xs text-zinc-500">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (r) => <span className="font-mono text-xs text-zinc-600">{r.phone}</span>,
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (r) => <span className="text-xs text-zinc-500">{formatDate(r.joinedDate)}</span>,
    },
    {
      key: 'orders',
      header: 'Orders',
      align: 'right',
      render: (r) => (
        <span className="font-mono tabular-nums text-xs">
          {vendorOrders.filter((o) => o.customerId === r.id).length}
        </span>
      ),
    },
    {
      key: 'spent',
      header: 'Total Spend',
      align: 'right',
      render: (r) => {
        const spend = vendorOrders
          .filter((o) => o.customerId === r.id)
          .reduce((s, o) => s + o.total, 0);
        return <span className="font-mono tabular-nums text-xs font-medium">{formatNPR(spend)}</span>;
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <OrderStatusBadge status={r.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            toggleUserStatus(r.id);
            toast.success(
              `${r.name} ${r.status === 'Active' ? 'suspended' : 'reactivated'}`
            );
          }}
        >
          {r.status === 'Active' ? 'Suspend' : 'Activate'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600">
        Directory of registered marketplace shoppers, spend history, and access controls.
      </p>
      <DataTable columns={columns} data={customers} rowKey={(r) => r.id} />
    </div>
  );
}
