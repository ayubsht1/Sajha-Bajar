import React, { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/Input';

export function AdminCategoriesPage() {
  const { categories, products, addCategory, deleteCategory } =
    useMarketplaceStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addCategory({
      name,
      description: description || 'Curated marketplace collection',
      accentTone: 'bg-zinc-100 text-zinc-900',
    });
    setName('');
    setDescription('');
    toast.success('Category added');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleAdd}
        className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
      >
        <h2 className="text-base font-semibold font-display text-zinc-900">
          Add Category
        </h2>
        <Input
          label="Category Name"
          placeholder="e.g. Outdoor & Trekking"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Textarea
          label="Description"
          rows={3}
          placeholder="Short description shown on category listings"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Button type="submit" size="sm" className="w-full">
          <Plus className="w-4 h-4" />
          <span>Create Category</span>
        </Button>
      </form>

      <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-100 overflow-hidden">
        {categories.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div
              key={cat.id}
              className="p-4 flex items-center justify-between gap-4 hover:bg-zinc-50/70"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900">{cat.name}</p>
                <p className="text-xs text-zinc-500 mt-0.5 truncate">
                  {cat.description} · {count} items
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  deleteCategory(cat.id);
                  toast.success(`Category "${cat.name}" removed`);
                }}
                className="p-1.5 text-zinc-400 hover:text-red-600 rounded-md hover:bg-red-50 shrink-0"
                aria-label={`Delete ${cat.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
