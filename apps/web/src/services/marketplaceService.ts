import type { Product, Vendor } from '@/src/types';
import { simulateLatency } from './api';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';

export interface ProductQueryParams {
  search?: string;
  categoryId?: string;
  vendorId?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'popular' | 'price-asc' | 'price-desc' | 'newest';
  page?: number;
  pageSize?: number;
}

export const marketplaceService = {
  async listProducts(params: ProductQueryParams = {}) {
    const {
      search = '',
      categoryId,
      vendorId,
      minPrice,
      maxPrice,
      sortBy = 'popular',
      page = 1,
      pageSize = 9,
    } = params;

    const { products, vendors } = useMarketplaceStore.getState();
    const activeVendorIds = new Set(
      vendors.filter((v) => v.status === 'Active').map((v) => v.id)
    );

    let filtered = products.filter(
      (p) => p.status === 'Active' && activeVendorIds.has(p.vendorId)
    );

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter((p) => {
        const vendor = vendors.find((v) => v.id === p.vendorId);
        return (
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          vendor?.name.toLowerCase().includes(q)
        );
      });
    }

    if (categoryId && categoryId !== 'all') {
      filtered = filtered.filter((p) => p.categoryId === categoryId);
    }

    if (vendorId && vendorId !== 'all') {
      filtered = filtered.filter((p) => p.vendorId === vendorId);
    }

    if (minPrice !== undefined && minPrice > 0) {
      filtered = filtered.filter((p) => p.price >= minPrice);
    }

    if (maxPrice !== undefined && maxPrice > 0) {
      filtered = filtered.filter((p) => p.price <= maxPrice);
    }

    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return a.price - b.price;
        case 'price-desc':
          return b.price - a.price;
        case 'newest':
          return b.createdAt.localeCompare(a.createdAt);
        case 'popular':
        default:
          return b.reviewCount * b.rating - a.reviewCount * a.rating;
      }
    });

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const items = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

    return simulateLatency({ items, total, page: safePage, totalPages }, 100);
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    const { products } = useMarketplaceStore.getState();
    const match = products.find((p) => p.slug === slug || p.id === slug) || null;
    return simulateLatency(match, 80);
  },

  async getVendorBySlug(slug: string): Promise<Vendor | null> {
    const { vendors } = useMarketplaceStore.getState();
    const match = vendors.find((v) => v.slug === slug || v.id === slug) || null;
    return simulateLatency(match, 80);
  },
};
