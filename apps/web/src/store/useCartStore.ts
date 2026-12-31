import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem } from '@/src/types';
import { marketplaceService } from '@/src/services/marketplaceService';
import { getApiErrorMessage } from '@/src/services/api';

interface CartState {
  items: CartItem[];
  wishlistIds: string[];
  isDrawerOpen: boolean;
  loading: boolean;
  serverCart: any | null;
  openDrawer: () => void;
  closeDrawer: () => void;
  refreshCart: () => Promise<boolean>;
  addItem: (item: CartItem) => Promise<boolean>;
  updateQuantity: (itemId: string, quantity: number) => Promise<boolean>;
  removeItem: (itemId: string) => Promise<boolean>;
  clearCart: () => Promise<void>;
  toggleWishlist: (productId: string) => boolean;
}

function mapServerCart(state: any) {
  const items: CartItem[] = [];
  for (const vendor of state.vendors ?? []) {
    for (const item of vendor.items ?? []) {
      items.push({
        id: item.id,
        productId: item.productId,
        vendorId: vendor.vendorId,
        variantId: item.variantId ?? undefined,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      });
    }
  }
  return items;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      wishlistIds: [],
      isDrawerOpen: false,
      loading: false,
      serverCart: null,

      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),

      refreshCart: async () => {
        set({ loading: true });
        try {
          const cart = await marketplaceService.getCart();
          set({ items: mapServerCart(cart), serverCart: cart, loading: false });
          return true;
        } catch {
          set({ loading: false });
          return false;
        }
      },

      addItem: async (incoming) => {
        set({ loading: true });
        try {
          const cart = await marketplaceService.addCartItem(incoming.productId, incoming.quantity, incoming.variantId);
          set({ items: mapServerCart(cart), serverCart: cart, loading: false, isDrawerOpen: true });
          return true;
        } catch (error) {
          set({ loading: false });
          throw new Error(getApiErrorMessage(error));
        }
      },

      updateQuantity: async (itemId, quantity) => {
        set({ loading: true });
        try {
          const cart = await marketplaceService.updateCartItem(itemId, quantity);
          set({ items: mapServerCart(cart), serverCart: cart, loading: false });
          return true;
        } catch {
          set({ loading: false });
          return false;
        }
      },

      removeItem: async (itemId) => {
        set({ loading: true });
        try {
          await marketplaceService.removeCartItem(itemId);
          await get().refreshCart();
          set({ loading: false });
          return true;
        } catch {
          set({ loading: false });
          return false;
        }
      },

      clearCart: async () => {
        try {
          await marketplaceService.clearCart();
        } catch {
          // The server cart may already be empty after checkout.
        }
        set({ items: [], serverCart: null });
      },

      toggleWishlist: (productId) => {
        const exists = get().wishlistIds.includes(productId);
        set((state) => ({
          wishlistIds: exists
            ? state.wishlistIds.filter((id) => id !== productId)
            : [productId, ...state.wishlistIds],
        }));
        return !exists;
      },
    }),
    {
      name: 'sajhabazaar-cart-v1',
      partialize: (state) => ({ wishlistIds: state.wishlistIds }),
    }
  )
);
