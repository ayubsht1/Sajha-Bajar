import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import type { User } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { formatDate, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { marketplaceService } from '@/src/services/marketplaceService';

export function AdminCustomersPage() {
  const { vendorOrders } = useMarketplaceStore();
  const [customers, setCustomers] = useState<User[]>([]);

  useEffect(() => {
    marketplaceService.listAdminCustomers().then((rows: any[]) => {
      setCustomers(rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone,
        role: 'customer',
        status: row.status === 'ACTIVE' ? 'Active' : 'Suspended',
        joinedDate: row.createdAt?.slice(0, 10) ?? '',
      })));
    }).catch(() => toast.error('Could not load customers.'));
  }, []);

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
          onClick={async () => {
            try {
              await marketplaceService.updateAdminCustomerStatus(
                r.id,
                r.status === 'Active' ? 'SUSPENDED' : 'ACTIVE'
              );
              setCustomers((rows) => rows.map((row) =>
                row.id === r.id
                  ? { ...row, status: r.status === 'Active' ? 'Suspended' : 'Active' }
                  : row
              ));
              toast.success(`${r.name} ${r.status === 'Active' ? 'suspended' : 'reactivated'}`);
            } catch {
              toast.error('Could not update customer status.');
            }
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
