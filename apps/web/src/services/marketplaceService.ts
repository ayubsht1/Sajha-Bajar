import type { Category, PaymentStatus, Product, Vendor } from '@/src/types';
import { api } from './api';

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

export function paymentStatusLabel(status: string): PaymentStatus {
  const labels: Record<string, PaymentStatus> = {
    UNPAID: 'Awaiting Payment',
    PENDING_VERIFICATION: 'Verification Pending',
    VERIFIED: 'Verified',
    REJECTED: 'Rejected',
    REFUNDED: 'Refunded',
  };
  return labels[status] ?? 'Awaiting Payment';
}

function mapProduct(raw: Record<string, any>): Product {
  return {
    id: raw.id,
    slug: raw.slug,
    vendorId: raw.vendorId ?? raw.vendor?.id,
    categoryId: raw.categoryId ?? raw.category?.id,
    name: raw.name,
    brand: raw.brand,
    description: raw.description,
    highlights: raw.highlights ?? [],
    price: Number(raw.price),
    compareAtPrice: raw.compareAtPrice == null ? undefined : Number(raw.compareAtPrice),
    stock: Number(raw.stock ?? 0),
    sku: raw.sku,
    images: Array.isArray(raw.images)
      ? raw.images.map((image: any) => typeof image === 'string' ? image : image.url)
      : [],
    artworkVariant: raw.artworkVariant?.toLowerCase(),
    rating: Number(raw.rating ?? 0),
    reviewCount: Number(raw.reviewCount ?? 0),
    status: raw.status === 'ACTIVE' ? 'Active' : raw.status === 'DRAFT' ? 'Draft' : raw.status === 'PENDING_REVIEW' ? 'Pending Review' : 'Archived',
    featured: Boolean(raw.featured),
    trending: Boolean(raw.trending),
    bestSeller: Boolean(raw.bestSeller),
    createdAt: raw.createdAt,
    vendorName: raw.vendor?.name,
    vendorSlug: raw.vendor?.slug,
    categoryName: raw.category?.name,
    variants: Array.isArray(raw.variants) ? raw.variants.map((variant: any) => ({
      id: variant.id,
      sku: variant.sku,
      attributes: variant.attributes ?? {},
      price: Number(variant.price),
      compareAtPrice: variant.compareAtPrice == null ? undefined : Number(variant.compareAtPrice),
      stock: Number(variant.stock ?? 0),
      active: Boolean(variant.active),
    })) : [],
  };
}

function mapCategory(raw: Record<string, any>): Category {
  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    description: raw.description,
    image: raw.image ?? undefined,
    accentTone: raw.accentTone ?? 'bg-zinc-100 text-zinc-900',
  };
}

function mapVendor(raw: Record<string, any>): Vendor {
  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    tagline: raw.tagline,
    description: raw.description,
    city: raw.city,
    logoInitials: raw.logoInitials,
    logoUrl: raw.logoUrl ?? undefined,
    email: raw.email,
    phone: raw.phone,
    status: raw.status === 'ACTIVE' ? 'Active' : raw.status === 'SUSPENDED' ? 'Suspended' : 'Pending Approval',
    rating: Number(raw.rating ?? 0),
    reviewCount: Number(raw.reviewCount ?? 0),
    joinedDate: raw.createdAt ?? '',
    featured: Boolean(raw.featured),
    commissionRate: Number(raw.commissionRate ?? 0),
    bankDetails: raw.bankDetails ?? {
      bankName: '',
      accountHolderName: '',
      accountNumber: '',
      branchName: '',
    },
    ownerId: raw.ownerId,
  };
}

export const marketplaceService = {
  async listCategories(): Promise<Category[]> {
    const response = await api.get('/categories');
    return response.data.data.map(mapCategory);
  },

  async listStores(): Promise<Vendor[]> {
    const response = await api.get('/stores');
    return response.data.data.map(mapVendor);
  },

  async getStoreBySlug(slug: string): Promise<{ vendor: Vendor; products: Product[] } | null> {
    try {
      const response = await api.get(`/stores/${encodeURIComponent(slug)}`);
      const raw = response.data.data;
      return {
        vendor: mapVendor(raw),
        products: (raw.products ?? []).map(mapProduct),
      };
    } catch {
      return null;
    }
  },

  async listProducts(params: ProductQueryParams = {}) {
    const sortBy = params.sortBy === 'popular' || !params.sortBy ? 'newest' : params.sortBy;
    const response = await api.get('/products', {
      params: {
        search: params.search || undefined,
        categoryId: params.categoryId && params.categoryId !== 'all' ? params.categoryId : undefined,
        vendorId: params.vendorId && params.vendorId !== 'all' ? params.vendorId : undefined,
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
        sortBy: sortBy === 'price-asc' ? 'price_asc' : sortBy === 'price-desc' ? 'price_desc' : 'newest',
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 9,
        availability: 'available',
      },
    });
    const data = response.data.data;
    return {
      items: data.items.map(mapProduct) as Product[],
      total: data.total,
      page: data.page,
      totalPages: data.totalPages,
    };
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    try {
      const response = await api.get(`/products/${encodeURIComponent(slug)}`);
      return mapProduct(response.data.data);
    } catch {
      return null;
    }
  },

  async getCategoriesAdmin() {
    const response = await api.get('/admin/categories');
    return response.data.data;
  },

  async createCategory(payload: Record<string, unknown>) {
    const response = await api.post('/admin/categories', payload);
    return response.data.data;
  },

  async updateCategory(categoryId: string, payload: Record<string, unknown>) {
    const response = await api.patch(`/admin/categories/${categoryId}`, payload);
    return response.data.data;
  },

  async deleteCategory(categoryId: string) {
    await api.delete(`/admin/categories/${categoryId}`);
  },

  async getCart() {
    const response = await api.get('/cart');
    return response.data.data;
  },

  async addCartItem(productId: string, quantity: number, variantId?: string) {
    const response = await api.post('/cart/items', { productId, quantity, variantId });
    return response.data.data;
  },

  async updateCartItem(itemId: string, quantity: number) {
    const response = await api.patch(`/cart/items/${itemId}`, { quantity });
    return response.data.data;
  },

  async removeCartItem(itemId: string) {
    await api.delete(`/cart/items/${itemId}`);
  },

  async clearCart() {
    await api.delete('/cart');
  },

  async checkout(addressId: string, notes?: string) {
    const idempotencyKey = crypto.randomUUID();
    const response = await api.post('/cart/checkout', { addressId, notes }, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return response.data.data;
  },

  async listAddresses() {
    const response = await api.get('/account/addresses');
    return response.data.data;
  },

  async createAddress(payload: Record<string, unknown>) {
    const response = await api.post('/account/addresses', payload);
    return response.data.data;
  },

  async updateAddress(addressId: string, payload: Record<string, unknown>) {
    const response = await api.patch(`/account/addresses/${addressId}`, payload);
    return response.data.data;
  },

  async deleteAddress(addressId: string) {
    await api.delete(`/account/addresses/${addressId}`);
  },

  async listCustomerOrders(page = 1, pageSize = 20) {
    const response = await api.get('/orders', { params: { page, pageSize } });
    return response.data.data;
  },

  async getCustomerOrder(orderId: string) {
    const response = await api.get(`/orders/${orderId}`);
    return response.data.data;
  },

  async cancelCustomerOrder(orderId: string) {
    const response = await api.post(`/orders/${orderId}/cancel`);
    return response.data.data;
  },

  async listVendorProducts() {
    const response = await api.get('/vendor/products');
    return response.data.data;
  },

  async getVendorProduct(productId: string) {
    const response = await api.get(`/vendor/products/${productId}`);
    return response.data.data;
  },

  async createVendorProduct(payload: Record<string, unknown>) {
    const response = await api.post('/vendor/products', payload);
    return response.data.data;
  },

  async updateVendorProduct(productId: string, payload: Record<string, unknown>) {
    const response = await api.patch(`/vendor/products/${productId}`, payload);
    return response.data.data;
  },

  async archiveVendorProduct(productId: string) {
    await api.delete(`/vendor/products/${productId}`);
  },

  async adjustInventory(productId: string, payload: { delta: number; variantId?: string; reason: string }) {
    const response = await api.post(`/vendor/products/${productId}/inventory-adjustments`, payload);
    return response.data.data;
  },

  async getVendorStore() {
    const response = await api.get('/vendor/me');
    return response.data.data;
  },

  async updateVendorStore(payload: Record<string, unknown>) {
    const response = await api.patch('/vendor/me', payload);
    return response.data.data;
  },

  async getVendorBankDetails() {
    const response = await api.get('/vendor/me/bank-details');
    return response.data.data;
  },

  async updateVendorBankDetails(payload: {
    bankName: string;
    accountHolderName: string;
    accountNumber: string;
    branchName: string;
    paymentNote: string | null;
    enabled: boolean;
  }) {
    const response = await api.put('/vendor/me/bank-details', payload);
    return response.data.data;
  },

  async uploadVendorBankQr(file: File) {
    const response = await api.put('/vendor/me/bank-details/qr', file, {
      headers: { 'Content-Type': file.type },
    });
    return response.data.data;
  },

  async removeVendorBankQr() {
    await api.delete('/vendor/me/bank-details/qr');
  },

  async getVendorApplication() {
    const response = await api.get('/vendor/applications/me');
    return response.data.data;
  },

  async submitVendorApplication(payload: Record<string, unknown>) {
    const response = await api.post('/vendor/applications', payload);
    return response.data.data;
  },

  async listVendorOrders(page = 1, pageSize = 20) {
    const response = await api.get('/vendor/orders', { params: { page, pageSize } });
    return response.data.data;
  },

  async updateVendorOrderStatus(vendorOrderId: string, status: string, trackingNumber?: string) {
    const response = await api.patch(`/vendor/orders/${vendorOrderId}/status`, { status, trackingNumber });
    return response.data.data;
  },

  async submitPaymentReceipt(
    vendorOrderId: string,
    input: { file: File; referenceNumber: string; paymentAmount: number; transactionDate: string; note?: string }
  ) {
    const response = await api.post(`/orders/${vendorOrderId}/payment-receipts`, input.file, {
      headers: {
        'Content-Type': input.file.type,
        'X-Transaction-Reference': input.referenceNumber,
        'X-Payment-Amount': String(input.paymentAmount),
        'X-Transaction-Date': input.transactionDate,
        'X-Payment-Note': input.note ?? '',
        'X-File-Name': encodeURIComponent(input.file.name),
      },
    });
    return response.data.data;
  },

  async getCustomerPaymentReceiptFile(receiptId: string): Promise<string> {
    const response = await api.get(`/orders/payment-receipts/${receiptId}/file`, { responseType: 'blob' });
    return URL.createObjectURL(response.data);
  },

  async listVendorPayments(page = 1, pageSize = 50) {
    const response = await api.get('/vendor/payments', { params: { page, pageSize } });
    return response.data.data;
  },

  async getVendorPaymentReceiptFile(receiptId: string): Promise<string> {
    const response = await api.get(`/vendor/payments/${receiptId}/file`, { responseType: 'blob' });
    return URL.createObjectURL(response.data);
  },

  async reviewVendorPayment(receiptId: string, action: 'verify' | 'reject', reason?: string) {
    const response = await api.post(`/vendor/payments/${receiptId}/review`, { action, reason });
    return response.data.data;
  },

  async listAdminPayments(page = 1, pageSize = 50) {
    const response = await api.get('/admin/payments', { params: { page, pageSize } });
    return response.data.data;
  },

  async getAdminPaymentReceiptFile(receiptId: string): Promise<string> {
    const response = await api.get(`/admin/payments/${receiptId}/file`, { responseType: 'blob' });
    return URL.createObjectURL(response.data);
  },

  async reviewAdminPayment(receiptId: string, action: 'verify' | 'reject', reason?: string) {
    const response = await api.post(`/admin/payments/${receiptId}/review`, { action, reason });
    return response.data.data;
  },

  async refundAdminVendorOrder(vendorOrderId: string, reason: string) {
    const response = await api.post(`/admin/payments/vendor-orders/${vendorOrderId}/refund`, { reason });
    return response.data.data;
  },

  async listAdminVendors(applicationStatus?: string) {
    const response = await api.get('/admin/vendors', { params: applicationStatus ? { applicationStatus } : undefined });
    return response.data.data;
  },

  async approveVendor(vendorId: string) {
    const response = await api.post(`/admin/vendors/${vendorId}/approve`);
    return response.data.data;
  },

  async rejectVendor(vendorId: string, reason: string) {
    const response = await api.post(`/admin/vendors/${vendorId}/reject`, { reason });
    return response.data.data;
  },

  async getAdminSettings() {
    const response = await api.get('/admin/settings');
    return response.data.data;
  },

  async updateAdminSettings(payload: Record<string, unknown>) {
    const response = await api.put('/admin/settings', payload);
    return response.data.data;
  },

  async listAdminOrders(page = 1, pageSize = 20) {
    const response = await api.get('/admin/orders', { params: { page, pageSize } });
    return response.data.data;
  },

  async listAdminCustomers() {
    const response = await api.get('/admin/customers');
    return response.data.data;
  },

  async updateAdminCustomerStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED') {
    const response = await api.patch(`/admin/customers/${userId}/status`, { status });
    return response.data.data;
  },
};
