import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface SidebarItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  badge?: number;
}

interface DashboardSidebarProps {
  title: string;
  subtitle: string;
  items: SidebarItem[];
  mobileOpen: boolean;
  onCloseMobile: () => void;
  footerSlot?: React.ReactNode;
}

export function DashboardSidebar({
  title,
  subtitle,
  items,
  mobileOpen,
  onCloseMobile,
  footerSlot,
}: DashboardSidebarProps) {
  const location = useLocation();

  const content = (
    <div className="flex flex-col h-full bg-[#141816] text-[#EFECE6] w-64 border-r border-[#232925]">
      <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-sm bg-[#EFECE6] text-[#0E4429] font-display font-bold text-xs flex items-center justify-center shrink-0"
          >
            SB
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold font-display text-white truncate">
              {title}
            </p>
            <p className="text-[11px] text-[#EFECE6]/55 truncate">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1 text-[#EFECE6]/60 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
        {items.map((item) => {
          const isExactRoot =
            item.to === '/vendor' || item.to === '/admin' || item.to === '/account';
          const active = isExactRoot
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              className={cn(
                'flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium transition-colors',
                active
                  ? 'bg-[#0E4429] text-white'
                  : 'text-[#EFECE6]/70 hover:bg-white/6 hover:text-white'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className={cn('shrink-0', active ? 'text-white' : 'text-[#EFECE6]/45')}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={cn(
                    'text-[10.5px] font-mono tabular-nums px-1.5 py-0.5 rounded',
                    active ? 'bg-white/20 text-white' : 'bg-white/10 text-[#EFECE6]'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2.5">
        {footerSlot}
        <Link
          to="/"
          className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#EFECE6]/65 hover:text-white hover:bg-white/6 rounded-md transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Storefront</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/50"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
