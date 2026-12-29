import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface SearchBarProps {
  initialValue?: string;
  placeholder?: string;
  onSearch?: (value: string) => void;
  className?: string;
}

export function SearchBar({
  initialValue = '',
  placeholder = 'Search products, brands, or local stores...',
  onSearch,
  className,
}: SearchBarProps) {
  const [value, setValue] = useState(initialValue);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (onSearch) {
      onSearch(trimmed);
    } else {
      navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn('relative flex items-center w-full', className)}
      role="search"
    >
      <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          if (onSearch && e.target.value === '') onSearch('');
        }}
        placeholder={placeholder}
        aria-label="Search marketplace"
        className="w-full h-10 pl-10 pr-16 text-sm bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:outline-none focus:border-[#0F5132] focus:ring-2 focus:ring-[#0F5132]/15 transition-colors"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            setValue('');
            onSearch?.('');
          }}
          className="absolute right-10 p-1 text-zinc-400 hover:text-zinc-700"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      <button
        type="submit"
        className="absolute right-2 px-2 py-1 text-xs font-medium text-zinc-600 hover:text-[#0F5132]"
      >
        Go
      </button>
    </form>
  );
}
