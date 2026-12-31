import React, { useEffect, useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/Input';
import { marketplaceService } from '@/src/services/marketplaceService';

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  useEffect(() => {
    marketplaceService.getCategoriesAdmin().then(setCategories).catch(() => toast.error('Could not load categories.'));
  }, []);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await marketplaceService.createCategory({
        name,
        description: description || 'Curated marketplace collection',
        accentTone: 'bg-zinc-100 text-zinc-900',
      });
      setCategories(await marketplaceService.getCategoriesAdmin());
      setName('');
      setDescription('');
      toast.success('Category added');
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Could not add category.');
    }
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
          const count = cat._count?.products ?? 0;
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
                onClick={async () => {
                  try {
                    await marketplaceService.deleteCategory(cat.id);
                    setCategories((rows) => rows.filter((row) => row.id !== cat.id));
                    toast.success(`Category "${cat.name}" removed`);
                  } catch (error: any) {
                    toast.error(error?.response?.data?.error?.message || 'Could not remove category.');
                  }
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
