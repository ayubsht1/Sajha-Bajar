import React from 'react';
import { AlertCircle, PackageOpen } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-zinc-200 rounded-xl bg-white">
      <div className="w-11 h-11 rounded-lg bg-zinc-100 text-zinc-500 flex items-center justify-center mb-4">
        {icon || <PackageOpen className="w-5 h-5" />}
      </div>
      <h3 className="text-base font-semibold text-zinc-900 font-display">{title}</h3>
      <p className="mt-1.5 text-sm text-zinc-500 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-5" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  message = 'Something went wrong while loading this view.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-red-200 rounded-xl bg-red-50/40">
      <AlertCircle className="w-6 h-6 text-red-600 mb-3" />
      <p className="text-sm font-medium text-red-900">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-zinc-200 rounded-xl overflow-hidden animate-pulse"
        >
          <div className="aspect-[4/3] bg-zinc-100" />
          <div className="p-4 space-y-2.5">
            <div className="h-3 w-24 bg-zinc-100 rounded" />
            <div className="h-4 w-3/4 bg-zinc-200 rounded" />
            <div className="h-4 w-20 bg-zinc-100 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
