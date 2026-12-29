import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem } from '@/src/types';

interface CartState {
  items: CartItem[];
  wishlistIds: string[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: CartItem) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => boolean;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [
        {
          productId: 'prd-2',
          vendorId: 'vnd-2',
          quantity: 1,
          unitPrice: 9450,
        },
        {
          productId: 'prd-3',
          vendorId: 'vnd-3',
          quantity: 1,
          unitPrice: 4650,
        },
      ],
      wishlistIds: ['prd-1', 'prd-5'],
      isDrawerOpen: false,

      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),

      addItem: (incoming) => {
        set((state) => {
          const existing = state.items.find((i) => i.productId === incoming.productId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.productId === incoming.productId
                  ? { ...i, quantity: i.quantity + incoming.quantity }
                  : i
              ),
            };
          }
          return { items: [...state.items, incoming] };
        });
      },

      updateQuantity: (productId, quantity) => {
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.productId !== productId) };
          }
          return {
            items: state.items.map((i) =>
              i.productId === productId ? { ...i, quantity } : i
            ),
          };
        });
      },

      removeItem: (productId) => {
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        }));
      },

      clearCart: () => set({ items: [] }),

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
      partialize: (state) => ({
        items: state.items,
        wishlistIds: state.wishlistIds,
      }),
    }
  )
);
