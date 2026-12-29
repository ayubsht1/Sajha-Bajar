import React from 'react';
import { Menu } from 'lucide-react';

interface DashboardHeaderProps {
  breadcrumb: string;
  title: string;
  onOpenMobile: () => void;
  actions?: React.ReactNode;
}

export function DashboardHeader({
  breadcrumb,
  title,
  onOpenMobile,
  actions,
}: DashboardHeaderProps) {
  return (
    <header className="h-16 bg-white border-b border-[#E4E1D9] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden p-1.5 rounded-lg text-zinc-600 hover:bg-[#EFECE6]"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <p className="text-[11px] text-zinc-500 truncate">{breadcrumb}</p>
          <h1 className="text-base sm:text-lg font-semibold text-[#141413] font-display truncate leading-tight">
            {title}
          </h1>
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}
