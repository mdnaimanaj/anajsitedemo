import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { BusinessType, CartItem, Product } from '../types/index.ts';

const GROCERY_STORAGE_KEY = 'sundarban_grocery_cart_v1';
const WHOLESALE_STORAGE_KEY = 'sundarban_wholesale_cart_v1';

interface CartContextValue {
  groceryCart: CartItem[];
  wholesaleCart: CartItem[];
  activeDrawer: BusinessType | null;
  openDrawer: (type: BusinessType) => void;
  closeDrawer: () => void;
  addToCart: (product: Product, quantity?: number) => void;
  updateQuantity: (businessType: BusinessType, productId: number, quantity: number) => void;
  removeItem: (businessType: BusinessType, productId: number) => void;
  clearCart: (businessType: BusinessType) => void;
  getItemQuantity: (businessType: BusinessType, productId: number) => number;
  groceryTotalItems: number;
  wholesaleTotalItems: number;
}

const CartContext = createContext<CartContextValue | null>(null);

function readStoredCart(key: string, expectedType: BusinessType): CartItem[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item.productId === 'number' &&
        typeof item.name === 'string' &&
        typeof item.unit === 'string' &&
        item.businessType === expectedType &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [groceryCart, setGroceryCart] = useState<CartItem[]>(() =>
    readStoredCart(GROCERY_STORAGE_KEY, 'grocery')
  );
  const [wholesaleCart, setWholesaleCart] = useState<CartItem[]>(() =>
    readStoredCart(WHOLESALE_STORAGE_KEY, 'wholesale')
  );
  const [activeDrawer, setActiveDrawer] = useState<BusinessType | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(GROCERY_STORAGE_KEY, JSON.stringify(groceryCart));
    } catch {
      // Ignore storage quota errors
    }
  }, [groceryCart]);

  useEffect(() => {
    try {
      localStorage.setItem(WHOLESALE_STORAGE_KEY, JSON.stringify(wholesaleCart));
    } catch {
      // Ignore storage quota errors
    }
  }, [wholesaleCart]);

  const openDrawer = useCallback((type: BusinessType) => setActiveDrawer(type), []);
  const closeDrawer = useCallback(() => setActiveDrawer(null), []);

  const addToCart = useCallback((product: Product, quantity = 1) => {
    if (product.availability === 'out_of_stock') return;
    const safeQty = Math.max(1, Math.min(10000, Math.floor(quantity)));
    const setter = product.businessType === 'grocery' ? setGroceryCart : setWholesaleCart;

    setter((prev) => {
      const existingIdx = prev.findIndex((i) => i.productId === product.id);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: Math.min(10000, next[existingIdx].quantity + safeQty),
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          brand: product.brand,
          unit: product.unit,
          image: product.image,
          businessType: product.businessType,
          quantity: safeQty,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback(
    (businessType: BusinessType, productId: number, quantity: number) => {
      const setter = businessType === 'grocery' ? setGroceryCart : setWholesaleCart;
      if (quantity <= 0) {
        setter((prev) => prev.filter((item) => item.productId !== productId));
        return;
      }
      const safeQty = Math.min(10000, Math.floor(quantity));
      setter((prev) =>
        prev.map((item) => (item.productId === productId ? { ...item, quantity: safeQty } : item))
      );
    },
    []
  );

  const removeItem = useCallback((businessType: BusinessType, productId: number) => {
    const setter = businessType === 'grocery' ? setGroceryCart : setWholesaleCart;
    setter((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback((businessType: BusinessType) => {
    const setter = businessType === 'grocery' ? setGroceryCart : setWholesaleCart;
    setter([]);
  }, []);

  const getItemQuantity = useCallback(
    (businessType: BusinessType, productId: number) => {
      const list = businessType === 'grocery' ? groceryCart : wholesaleCart;
      return list.find((i) => i.productId === productId)?.quantity ?? 0;
    },
    [groceryCart, wholesaleCart]
  );

  const groceryTotalItems = groceryCart.reduce((sum, item) => sum + item.quantity, 0);
  const wholesaleTotalItems = wholesaleCart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        groceryCart,
        wholesaleCart,
        activeDrawer,
        openDrawer,
        closeDrawer,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        getItemQuantity,
        groceryTotalItems,
        wholesaleTotalItems,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
