import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';
import type {
  DisputeStatus,
  OrderStatus,
  PaymentStatus,
  ProductStatus,
  VendorStatus,
} from '@/src/types';
import { cn } from '@/src/lib/utils';

type AnyStatus =
  | PaymentStatus
  | OrderStatus
  | VendorStatus
  | ProductStatus
  | DisputeStatus
  | 'Active'
  | 'Suspended';

const statusStyles: Record<string, { text: string; icon: React.ReactNode }> = {
  // Payment statuses
  'Awaiting Payment': {
    text: 'text-zinc-700',
    icon: <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />,
  },
  'Verification Pending': {
    text: 'text-amber-800',
    icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
  },
  Verified: {
    text: 'text-emerald-800',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
  },
  Rejected: {
    text: 'text-red-700',
    icon: <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
  },
  Refunded: {
    text: 'text-blue-800',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />,
  },
  // Order statuses
  Pending: {
    text: 'text-zinc-700',
    icon: <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />,
  },
  Confirmed: {
    text: 'text-emerald-800',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
  },
  Processing: {
    text: 'text-blue-800',
    icon: <Package className="w-3.5 h-3.5 text-blue-600 shrink-0" />,
  },
  Shipped: {
    text: 'text-indigo-800',
    icon: <Truck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />,
  },
  Delivered: {
    text: 'text-emerald-800',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
  },
  Cancelled: {
    text: 'text-red-700',
    icon: <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
  },
  // Vendor / Product / Dispute statuses
  Active: {
    text: 'text-emerald-800',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
  },
  'Pending Approval': {
    text: 'text-amber-800',
    icon: <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
  },
  'Pending Review': {
    text: 'text-amber-800',
    icon: <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
  },
  Suspended: {
    text: 'text-red-700',
    icon: <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
  },
  Draft: {
    text: 'text-zinc-600',
    icon: <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />,
  },
  Archived: {
    text: 'text-zinc-500',
    icon: <XCircle className="w-3.5 h-3.5 text-zinc-400 shrink-0" />,
  },
  Open: {
    text: 'text-red-700',
    icon: <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
  },
  'Under Review': {
    text: 'text-amber-800',
    icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
  },
  Resolved: {
    text: 'text-emerald-800',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
  },
};

export function OrderStatusBadge({
  status,
  className,
}: {
  status: AnyStatus;
  className?: string;
}) {
  const config = statusStyles[status] || {
    text: 'text-zinc-700',
    icon: <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />,
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0',
        config.text,
        className
      )}
    >
      {config.icon}
      <span>{status}</span>
    </span>
  );
}
