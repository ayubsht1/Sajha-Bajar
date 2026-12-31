import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import type { Vendor } from '@/src/types';
import { formatDate } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { marketplaceService } from '@/src/services/marketplaceService';

export function AdminVendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  useEffect(() => {
    marketplaceService.listAdminVendors().then((rows: any[]) => {
      setVendors(rows.map((row) => ({
        id: row.id,
        ownerId: row.ownerId,
        slug: row.slug ?? '',
        name: row.name,
        tagline: '',
        description: '',
        city: row.city,
        logoInitials: row.name?.slice(0, 2).toUpperCase(),
        email: row.email,
        phone: '',
        status: row.status === 'ACTIVE' ? 'Active' : row.status === 'SUSPENDED' ? 'Suspended' : 'Pending Approval',
        rating: 0,
        reviewCount: 0,
        joinedDate: row.createdAt,
        featured: false,
        commissionRate: 0,
        bankDetails: { bankName: '', accountHolderName: '', accountNumber: '', branchName: '' },
      })));
    }).catch(() => toast.error('Could not load vendor applications.'));
  }, []);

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
          —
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
          readOnly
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
            <>
            <Button
              size="sm"
              onClick={async () => {
                try {
                  await marketplaceService.approveVendor(r.id);
                  setVendors((rows) => rows.map((row) => row.id === r.id ? { ...row, status: 'Active' } : row));
                  toast.success(`${r.name} approved and live`);
                } catch (error: any) {
                  toast.error(error?.response?.data?.error?.message || 'Could not approve vendor.');
                }
              }}
            >
              Approve
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                const reason = window.prompt('Rejection reason');
                if (!reason || reason.trim().length < 5) return;
                try {
                  await marketplaceService.rejectVendor(r.id, reason.trim());
                  setVendors((rows) => rows.map((row) => row.id === r.id ? { ...row, status: 'Suspended' } : row));
                  toast.success(`${r.name} application rejected`);
                } catch (error: any) {
                  toast.error(error?.response?.data?.error?.message || 'Could not reject vendor.');
                }
              }}
            >
              Reject
            </Button>
            </>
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
