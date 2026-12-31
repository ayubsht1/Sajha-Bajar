import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Pencil, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import type { Product, ProductStatus, Vendor } from '@/src/types';
import { fileToDataUrl, formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/Input';
import { DataTable, type Column } from '@/src/components/ui/DataTable';
import { ConfirmationDialog } from '@/src/components/ui/ConfirmationDialog';
import { OrderStatusBadge } from '@/src/components/shared/OrderStatusBadge';
import { ProductMedia } from '@/src/components/shared/ProductMedia';
import { marketplaceService } from '@/src/services/marketplaceService';

export function VendorProductsPage() {
  const { vendor } = useOutletContext<{ vendor: Vendor }>();
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  useEffect(() => {
    Promise.all([marketplaceService.listVendorProducts(), marketplaceService.listCategories()])
      .then(([result, categoryRows]) => {
        setMyProducts((result.items ?? []).map((row: any) => ({
          id: row.id,
          slug: row.slug,
          vendorId: vendor.id,
          categoryId: row.categoryId,
          name: row.name,
          brand: row.brand,
          description: row.description,
          highlights: row.highlights ?? [],
          price: row.price,
          compareAtPrice: row.compareAtPrice ?? undefined,
          stock: row.stock,
          sku: row.sku,
          images: (row.images ?? []).map((image: any) => image.url ?? image),
          rating: Number(row.rating ?? 0),
          reviewCount: Number(row.reviewCount ?? 0),
          status: row.status === 'ACTIVE' ? 'Active' : row.status === 'DRAFT' ? 'Draft' : row.status === 'PENDING_REVIEW' ? 'Pending Review' : 'Archived',
          featured: row.featured,
          trending: row.trending,
          bestSeller: row.bestSeller,
          createdAt: row.createdAt,
        })));
        setCategories(categoryRows);
      })
      .catch(() => toast.error('Could not load vendor products.'));
  }, [vendor?.id]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-textiles');
  const [brand, setBrand] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [status, setStatus] = useState<ProductStatus>('Active');
  const [description, setDescription] = useState('');
  const [highlights, setHighlights] = useState('');
  const [images, setImages] = useState<string[]>([]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCategoryId(categories[0]?.id || 'cat-textiles');
    setBrand(vendor?.name || '');
    setSku(`SKU-${Math.floor(100 + Math.random() * 900)}`);
    setPrice('');
    setCompareAtPrice('');
    setStock('10');
    setStatus('Active');
    setDescription('');
    setHighlights('');
    setImages([]);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCategoryId(p.categoryId);
    setBrand(p.brand);
    setSku(p.sku);
    setPrice(String(p.price));
    setCompareAtPrice(p.compareAtPrice ? String(p.compareAtPrice) : '');
    setStock(String(p.stock));
    setStatus(p.status);
    setDescription(p.description);
    setHighlights(p.highlights.join('\n'));
    setImages(p.images);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const urls = await Promise.all(files.map((f) => fileToDataUrl(f)));
    setImages((prev) => [...prev, ...urls]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price || Number(price) <= 0) {
      toast.error('Please enter a valid product name and NPR price.');
      return;
    }
    const priceNumber = Number(price);
    const compareNumber = compareAtPrice ? Number(compareAtPrice) : undefined;
    const payload = {
      categoryId,
      name: name.trim(),
      brand: brand.trim() || vendor.name,
      sku: sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      price: priceNumber,
      discountPercent: compareNumber && compareNumber > priceNumber
        ? Math.round(((compareNumber - priceNumber) / compareNumber) * 100)
        : 0,
      stock: Math.max(0, Number(stock) || 0),
      status: status === 'Active' ? 'ACTIVE' : status === 'Draft' ? 'DRAFT' : status === 'Pending Review' ? 'PENDING_REVIEW' : 'ARCHIVED',
      description: description.trim() || 'Handcrafted quality item from Nepal.',
      highlights: highlights
        .split('\n')
        .map((h) => h.trim())
        .filter(Boolean),
      images: [],
      variants: [],
    };

    try {
      if (editing) {
        await marketplaceService.updateVendorProduct(editing.id, payload);
        toast.success('Product updated');
      } else {
        await marketplaceService.createVendorProduct(payload);
        toast.success('Product added to your store catalog');
      }
      setModalOpen(false);
      const result = await marketplaceService.listVendorProducts();
      setMyProducts((result.items ?? []).map((row: any) => ({
        id: row.id,
        slug: row.slug,
        vendorId: vendor.id,
        categoryId: row.categoryId,
        name: row.name,
        brand: row.brand,
        description: row.description,
        highlights: row.highlights ?? [],
        price: row.price,
        compareAtPrice: row.compareAtPrice ?? undefined,
        stock: row.stock,
        sku: row.sku,
        images: (row.images ?? []).map((image: any) => image.url ?? image),
        rating: Number(row.rating ?? 0),
        reviewCount: Number(row.reviewCount ?? 0),
        status: row.status === 'ACTIVE' ? 'Active' : row.status === 'DRAFT' ? 'Draft' : row.status === 'PENDING_REVIEW' ? 'Pending Review' : 'Archived',
        createdAt: row.createdAt,
      })));
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Could not save product.');
    }
  };

  const columns: Column<Product>[] = [
    {
      key: 'product',
      header: 'Product',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg overflow-hidden border border-zinc-200 shrink-0">
            <ProductMedia src={r.images[0]} alt={r.name} />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-zinc-900 truncate max-w-[240px]">
              {r.name}
            </p>
            <p className="text-xs text-zinc-500 font-mono">{r.sku}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (r) => (
        <span className="text-xs text-zinc-600">
          {categories.find((c) => c.id === r.categoryId)?.name || '—'}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      render: (r) => (
        <span className="font-mono font-medium tabular-nums">
          {formatNPR(r.price)}
        </span>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      align: 'right',
      render: (r) => (
        <span
          className={`font-mono tabular-nums text-xs ${
            r.stock <= 5 ? 'text-amber-700 font-semibold' : 'text-zinc-700'
          }`}
        >
          {r.stock}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <OrderStatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-md"
            aria-label="Edit product"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            className="p-1.5 text-zinc-500 hover:text-red-600 hover:bg-red-50 rounded-md"
            aria-label="Delete product"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-600 tabular-nums">
          {myProducts.length} products in {vendor?.name}
        </p>
        <Button size="sm" onClick={openAdd}>
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={myProducts}
        rowKey={(r) => r.id}
        emptyTitle="No products added yet"
        emptyDescription="Add your first product with photos, stock, and NPR pricing."
        emptyAction={
          <Button size="sm" onClick={openAdd}>
            Add Product
          </Button>
        }
      />

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-zinc-200 rounded-2xl shadow-xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold font-display text-zinc-900">
                {editing ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-zinc-400 hover:text-zinc-900 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Product Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <Select
                  label="Category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <Input
                  label="Price (NPR)"
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
                <Input
                  label="Compare Price"
                  type="number"
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                />
                <Input
                  label="Stock Qty"
                  type="number"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  required
                />
                <Select
                  label="Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                >
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                  <option value="Archived">Archived</option>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                />
                <Input
                  label="SKU"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                />
              </div>
              <Textarea
                label="Description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Textarea
                label="Highlights (one per line)"
                rows={2}
                placeholder="100% wool&#10;Ships within 24 hours"
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
              />

              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-700">
                  Product Images (Multiple supported)
                </label>
                <div className="flex flex-wrap gap-3">
                  {images.map((src, idx) => (
                    <div
                      key={idx}
                      className="relative w-20 h-20 rounded-lg overflow-hidden border border-zinc-200"
                    >
                      <img src={src} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1 right-1 bg-white/90 rounded-full p-0.5 text-zinc-700 hover:text-red-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <label className="w-20 h-20 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 flex flex-col items-center justify-center text-zinc-500 cursor-pointer text-[11px] gap-1">
                    <Upload className="w-4 h-4" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-100 flex justify-end gap-2.5">
                <Button
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editing ? 'Save Changes' : 'Create Product'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        description={`Are you sure you want to remove "${deleteTarget?.name}" from your store catalog?`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={async () => {
          if (deleteTarget) {
            try {
              await marketplaceService.archiveVendorProduct(deleteTarget.id);
              setMyProducts((rows) => rows.filter((row) => row.id !== deleteTarget.id));
              toast.success('Product archived');
            } catch (error: any) {
              toast.error(error?.response?.data?.error?.message || 'Could not archive product.');
            }
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
