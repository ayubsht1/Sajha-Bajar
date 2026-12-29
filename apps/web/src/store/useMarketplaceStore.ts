import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Address,
  BankDetails,
  CartItem,
  Category,
  DisputeStatus,
  OrderStatus,
  ParentOrder,
  PaymentDispute,
  PlatformSettings,
  Product,
  ProductStatus,
  Review,
  Vendor,
  VendorOrder,
  VendorStatus,
} from '@/src/types';
import {
  INITIAL_ADDRESSES,
  INITIAL_CATEGORIES,
  INITIAL_DISPUTES,
  INITIAL_PARENT_ORDERS,
  INITIAL_PLATFORM_SETTINGS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_VENDORS,
  INITIAL_VENDOR_ORDERS,
} from '@/src/data/mockData';
import { generateId, slugify } from '@/src/lib/utils';

interface MarketplaceState {
  vendors: Vendor[];
  categories: Category[];
  products: Product[];
  reviews: Review[];
  addresses: Address[];
  parentOrders: ParentOrder[];
  vendorOrders: VendorOrder[];
  disputes: PaymentDispute[];
  settings: PlatformSettings;

  // Checkout & multi-vendor order creation
  placeMultiVendorOrder: (payload: {
    customerId: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: Omit<Address, 'id' | 'userId' | 'isDefault'>;
    items: CartItem[];
    notes?: string;
  }) => ParentOrder;

  // Payment receipts (never auto-verifies!)
  submitPaymentReceipt: (payload: {
    vendorOrderId: string;
    imageUrl: string;
    fileName: string;
    referenceNumber: string;
    note?: string;
  }) => void;

  // Vendor order management
  approvePayment: (vendorOrderId: string, verifiedBy: string) => void;
  rejectPayment: (vendorOrderId: string, reason: string) => void;
  updateVendorOrderStatus: (
    vendorOrderId: string,
    status: OrderStatus,
    trackingNumber?: string
  ) => void;

  // Product management (Vendor & Admin)
  addProduct: (product: Omit<Product, 'id' | 'slug' | 'rating' | 'reviewCount' | 'createdAt'>) => Product;
  updateProduct: (productId: string, updates: Partial<Product>) => void;
  deleteProduct: (productId: string) => void;
  moderateProductStatus: (productId: string, status: ProductStatus) => void;

  // Vendor settings & admin moderation
  updateVendorStore: (vendorId: string, updates: Partial<Vendor>) => void;
  updateVendorBankDetails: (vendorId: string, bankDetails: BankDetails) => void;
  updateVendorStatus: (vendorId: string, status: VendorStatus) => void;
  updateVendorCommission: (vendorId: string, rate: number) => void;

  // Categories
  addCategory: (cat: Pick<Category, 'name' | 'description' | 'accentTone'>) => void;
  updateCategory: (id: string, updates: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  // Customer addresses & reviews
  addAddress: (addr: Omit<Address, 'id'>) => void;
  updateAddress: (id: string, updates: Partial<Address>) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (userId: string, addressId: string) => void;
  addReview: (review: Omit<Review, 'id' | 'createdAt'>) => void;

  // Disputes
  createDispute: (payload: {
    vendorOrderId: string;
    customerId: string;
    customerName: string;
    reason: string;
  }) => void;
  resolveDispute: (id: string, status: DisputeStatus, resolutionNote: string) => void;

  // Platform settings
  updateSettings: (updates: Partial<PlatformSettings>) => void;
}

export const useMarketplaceStore = create<MarketplaceState>()(
  persist(
    (set, get) => ({
      vendors: INITIAL_VENDORS,
      categories: INITIAL_CATEGORIES,
      products: INITIAL_PRODUCTS,
      reviews: INITIAL_REVIEWS,
      addresses: INITIAL_ADDRESSES,
      parentOrders: INITIAL_PARENT_ORDERS,
      vendorOrders: INITIAL_VENDOR_ORDERS,
      disputes: INITIAL_DISPUTES,
      settings: INITIAL_PLATFORM_SETTINGS,

      placeMultiVendorOrder: ({
        customerId,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        items,
        notes,
      }) => {
        const state = get();
        const now = new Date().toISOString();
        const seq = 1042 + state.parentOrders.length;
        const parentOrderId = `SB-2026-${seq}`;

        // Group items strictly by vendorId
        const grouped = new Map<string, CartItem[]>();
        for (const item of items) {
          const list = grouped.get(item.vendorId) || [];
          list.push(item);
          grouped.set(item.vendorId, list);
        }

        const newVendorOrders: VendorOrder[] = [];
        let vendorIndex = 1;
        let grandTotal = 0;
        let totalShipping = 0;

        for (const [vendorId, vendorItems] of grouped.entries()) {
          const vendor = state.vendors.find((v) => v.id === vendorId);
          if (!vendor) continue;

          const orderItems = vendorItems.map((ci) => {
            const product = state.products.find((p) => p.id === ci.productId);
            const unitPrice = product ? product.price : ci.unitPrice;
            return {
              productId: ci.productId,
              productName: product?.name || 'Marketplace Item',
              productImage: product?.images[0] || '',
              artworkVariant: product?.artworkVariant,
              sku: product?.sku || 'SKU-N/A',
              quantity: ci.quantity,
              unitPrice,
              lineTotal: unitPrice * ci.quantity,
            };
          });

          const subtotal = orderItems.reduce((sum, item) => sum + item.lineTotal, 0);
          const shippingFee =
            subtotal >= state.settings.freeShippingThreshold
              ? 0
              : state.settings.defaultShippingFee;
          const total = subtotal + shippingFee;
          const commissionRate = vendor.commissionRate ?? state.settings.defaultCommissionRate;
          const commissionAmount = Math.round((subtotal * commissionRate) / 100);

          const vendorOrderId = `${parentOrderId}-V${vendorIndex++}`;
          grandTotal += total;
          totalShipping += shippingFee;

          newVendorOrders.push({
            id: vendorOrderId,
            parentOrderId,
            vendorId: vendor.id,
            vendorName: vendor.name,
            customerId,
            customerName,
            customerEmail,
            customerPhone,
            shippingAddress,
            items: orderItems,
            subtotal,
            shippingFee,
            total,
            commissionRate,
            commissionAmount,
            paymentStatus: 'Awaiting Payment',
            orderStatus: 'Pending',
            bankDetailsSnapshot: { ...vendor.bankDetails },
            createdAt: now,
            updatedAt: now,
          });
        }

        const parentOrder: ParentOrder = {
          id: parentOrderId,
          customerId,
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          vendorOrderIds: newVendorOrders.map((vo) => vo.id),
          grandTotal,
          totalShipping,
          createdAt: now,
          notes,
        };

        // Reduce stock counts cleanly
        const updatedProducts = state.products.map((p) => {
          const orderedQty = items
            .filter((i) => i.productId === p.id)
            .reduce((sum, i) => sum + i.quantity, 0);
          if (orderedQty === 0) return p;
          return { ...p, stock: Math.max(0, p.stock - orderedQty) };
        });

        set({
          parentOrders: [parentOrder, ...state.parentOrders],
          vendorOrders: [...newVendorOrders, ...state.vendorOrders],
          products: updatedProducts,
        });

        return parentOrder;
      },

      submitPaymentReceipt: ({
        vendorOrderId,
        imageUrl,
        fileName,
        referenceNumber,
        note,
      }) => {
        const now = new Date().toISOString();
        set((state) => ({
          vendorOrders: state.vendorOrders.map((vo) =>
            vo.id === vendorOrderId
              ? {
                  ...vo,
                  paymentStatus: 'Verification Pending', // Never auto-mark as Verified
                  updatedAt: now,
                  paymentReceipt: {
                    id: generateId('rcp'),
                    vendorOrderId,
                    imageUrl,
                    fileName,
                    referenceNumber: referenceNumber.trim(),
                    submittedAt: now,
                    note: note?.trim(),
                  },
                }
              : vo
          ),
        }));
      },

      approvePayment: (vendorOrderId, verifiedBy) => {
        const now = new Date().toISOString();
        set((state) => ({
          vendorOrders: state.vendorOrders.map((vo) =>
            vo.id === vendorOrderId
              ? {
                  ...vo,
                  paymentStatus: 'Verified',
                  orderStatus: vo.orderStatus === 'Pending' ? 'Confirmed' : vo.orderStatus,
                  updatedAt: now,
                  paymentReceipt: vo.paymentReceipt
                    ? {
                        ...vo.paymentReceipt,
                        verifiedAt: now,
                        verifiedBy,
                        rejectionReason: undefined,
                      }
                    : undefined,
                }
              : vo
          ),
        }));
      },

      rejectPayment: (vendorOrderId, reason) => {
        const now = new Date().toISOString();
        set((state) => ({
          vendorOrders: state.vendorOrders.map((vo) =>
            vo.id === vendorOrderId
              ? {
                  ...vo,
                  paymentStatus: 'Rejected',
                  updatedAt: now,
                  paymentReceipt: vo.paymentReceipt
                    ? { ...vo.paymentReceipt, rejectionReason: reason.trim() }
                    : undefined,
                }
              : vo
          ),
        }));
      },

      updateVendorOrderStatus: (vendorOrderId, status, trackingNumber) => {
        const now = new Date().toISOString();
        set((state) => ({
          vendorOrders: state.vendorOrders.map((vo) =>
            vo.id === vendorOrderId
              ? {
                  ...vo,
                  orderStatus: status,
                  trackingNumber:
                    trackingNumber !== undefined ? trackingNumber.trim() : vo.trackingNumber,
                  updatedAt: now,
                }
              : vo
          ),
        }));
      },

      addProduct: (input) => {
        const newProduct: Product = {
          ...input,
          id: generateId('prd'),
          slug: slugify(input.name) + '-' + Date.now().toString(36).slice(-3),
          rating: 0,
          reviewCount: 0,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        set((state) => ({ products: [newProduct, ...state.products] }));
        return newProduct;
      },

      updateProduct: (productId, updates) => {
        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId ? { ...p, ...updates } : p
          ),
        }));
      },

      deleteProduct: (productId) => {
        set((state) => ({
          products: state.products.filter((p) => p.id !== productId),
        }));
      },

      moderateProductStatus: (productId, status) => {
        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId ? { ...p, status } : p
          ),
        }));
      },

      updateVendorStore: (vendorId, updates) => {
        set((state) => ({
          vendors: state.vendors.map((v) =>
            v.id === vendorId ? { ...v, ...updates } : v
          ),
        }));
      },

      updateVendorBankDetails: (vendorId, bankDetails) => {
        set((state) => ({
          vendors: state.vendors.map((v) =>
            v.id === vendorId ? { ...v, bankDetails } : v
          ),
        }));
      },

      updateVendorStatus: (vendorId, status) => {
        set((state) => ({
          vendors: state.vendors.map((v) =>
            v.id === vendorId ? { ...v, status } : v
          ),
        }));
      },

      updateVendorCommission: (vendorId, rate) => {
        set((state) => ({
          vendors: state.vendors.map((v) =>
            v.id === vendorId ? { ...v, commissionRate: rate } : v
          ),
        }));
      },

      addCategory: (cat) => {
        const newCat: Category = {
          id: generateId('cat'),
          slug: slugify(cat.name),
          name: cat.name.trim(),
          description: cat.description.trim(),
          accentTone: cat.accentTone || 'bg-zinc-100 text-zinc-900',
        };
        set((state) => ({ categories: [...state.categories, newCat] }));
      },

      updateCategory: (id, updates) => {
        set((state) => ({
          categories: state.categories.map((c) =>
            c.id === id ? { ...c, ...updates, slug: updates.name ? slugify(updates.name) : c.slug } : c
          ),
        }));
      },

      deleteCategory: (id) => {
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== id),
        }));
      },

      addAddress: (addr) => {
        const id = generateId('addr');
        set((state) => {
          const list = addr.isDefault
            ? state.addresses.map((a) =>
                a.userId === addr.userId ? { ...a, isDefault: false } : a
              )
            : state.addresses;
          return { addresses: [{ ...addr, id }, ...list] };
        });
      },

      updateAddress: (id, updates) => {
        set((state) => ({
          addresses: state.addresses.map((a) =>
            a.id === id ? { ...a, ...updates } : a
          ),
        }));
      },

      deleteAddress: (id) => {
        set((state) => ({
          addresses: state.addresses.filter((a) => a.id !== id),
        }));
      },

      setDefaultAddress: (userId, addressId) => {
        set((state) => ({
          addresses: state.addresses.map((a) =>
            a.userId === userId ? { ...a, isDefault: a.id === addressId } : a
          ),
        }));
      },

      addReview: (review) => {
        const newReview: Review = {
          ...review,
          id: generateId('rev'),
          createdAt: new Date().toISOString().slice(0, 10),
        };
        set((state) => {
          const reviews = [newReview, ...state.reviews];
          const prodReviews = reviews.filter((r) => r.productId === review.productId);
          const avg =
            prodReviews.reduce((sum, r) => sum + r.rating, 0) / prodReviews.length;
          return {
            reviews,
            products: state.products.map((p) =>
              p.id === review.productId
                ? { ...p, rating: Number(avg.toFixed(1)), reviewCount: prodReviews.length }
                : p
            ),
          };
        });
      },

      createDispute: ({ vendorOrderId, customerId, customerName, reason }) => {
        const order = get().vendorOrders.find((vo) => vo.id === vendorOrderId);
        if (!order) return;
        const now = new Date().toISOString();
        const dispute: PaymentDispute = {
          id: generateId('DSP'),
          vendorOrderId: order.id,
          parentOrderId: order.parentOrderId,
          customerId,
          customerName,
          vendorId: order.vendorId,
          vendorName: order.vendorName,
          amount: order.total,
          reason: reason.trim(),
          status: 'Open',
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({ disputes: [dispute, ...state.disputes] }));
      },

      resolveDispute: (id, status, resolutionNote) => {
        const now = new Date().toISOString();
        set((state) => ({
          disputes: state.disputes.map((d) =>
            d.id === id
              ? { ...d, status, resolutionNote: resolutionNote.trim(), updatedAt: now }
              : d
          ),
        }));
      },

      updateSettings: (updates) => {
        set((state) => ({ settings: { ...state.settings, ...updates } }));
      },
    }),
    {
      name: 'sajhabazaar-store-v1',
    }
  )
);
