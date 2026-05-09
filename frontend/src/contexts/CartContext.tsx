import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Product } from '../services/productService';
import { useAuth } from './AuthContext';

export interface LocalCartItem {
  id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  price: number;
  image_url?: string;
  subtotal: number;
}

interface CartState {
  items: LocalCartItem[];
  total: number;
  total_items: number;
}

interface CartContextType {
  cart: CartState;
  loading: boolean;
  addToCart: (product: Product, quantity?: number) => Promise<void>;
  updateQuantity: (itemId: number, quantity: number) => Promise<void>;
  removeFromCart: (itemId: number) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  itemCount: number;
  total: number;
}

const CART_STORAGE_KEY = 'local_cart_items';

const CartContext = createContext<CartContextType | undefined>(undefined);

const normalizeNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const readStoredCart = (): CartState => {
  if (typeof window === 'undefined') return { items: [], total: 0, total_items: 0 };
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return { items: [], total: 0, total_items: 0 };
    const parsed = JSON.parse(raw);
    const items: LocalCartItem[] = Array.isArray(parsed)
      ? parsed.map((item) => ({
          id: normalizeNumber(item?.id || Date.now()),
          product_id: normalizeNumber(item?.product_id),
          product_name: String(item?.product_name || ''),
          quantity: normalizeNumber(item?.quantity) || 1,
          price: normalizeNumber(item?.price),
          image_url: item?.image_url,
          subtotal: normalizeNumber(item?.subtotal) || normalizeNumber(item?.price) * (normalizeNumber(item?.quantity) || 1),
        }))
      : [];
    const total = items.reduce((sum, item) => sum + normalizeNumber(item.subtotal), 0);
    const total_items = items.reduce((sum, item) => sum + normalizeNumber(item.quantity), 0);
    return { items, total, total_items };
  } catch {
    return { items: [], total: 0, total_items: 0 };
  }
};

const saveStoredCart = (items: LocalCartItem[]) => {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
};

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartState>(() => readStoredCart());
  const [loading, setLoading] = useState(false);
  const { isAuthenticated } = useAuth();

  const refreshCart = async () => {
    setCart(readStoredCart());
  };

  useEffect(() => {
    refreshCart();
  }, []);

  const addToCart = async (product: Product, quantity: number = 1) => {
    const currentItems = readStoredCart().items;
    const existing = currentItems.find((item) => item.product_id === product.id);
    let nextItems: LocalCartItem[];

    if (existing) {
      nextItems = currentItems.map((item) => 
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + quantity, subtotal: (item.quantity + quantity) * item.price }
          : item
      );
    } else {
      const newItem: LocalCartItem = {
        id: Date.now(),
        product_id: product.id,
        product_name: product.name,
        quantity,
        price: product.price,
        image_url: product.image_url,
        subtotal: product.price * quantity,
      };
      nextItems = [...currentItems, newItem];
    }

    saveStoredCart(nextItems);
    await refreshCart();
    window.dispatchEvent(new CustomEvent('app:toast', {
      detail: { message: 'Đã thêm sản phẩm vào giỏ hàng!', type: 'success' },
    }));
  };

  const updateQuantity = async (itemId: number, quantity: number) => {
    const currentItems = readStoredCart().items;
    const nextItems = currentItems
      .map((item) => item.id === itemId ? { ...item, quantity, subtotal: quantity * item.price } : item)
      .filter((item) => item.quantity > 0);
    saveStoredCart(nextItems);
    await refreshCart();
    window.dispatchEvent(new CustomEvent('app:toast', {
      detail: { message: 'Đã cập nhật số lượng sản phẩm!', type: 'success' },
    }));
  };

  const removeFromCart = async (itemId: number) => {
    const currentItems = readStoredCart().items;
    const nextItems = currentItems.filter((item) => item.id !== itemId);
    saveStoredCart(nextItems);
    await refreshCart();
    window.dispatchEvent(new CustomEvent('app:toast', {
      detail: { message: 'Đã xóa sản phẩm khỏi giỏ hàng!', type: 'success' },
    }));
  };

  const clearCart = async () => {
    saveStoredCart([]);
    await refreshCart();
    window.dispatchEvent(new CustomEvent('app:toast', {
      detail: { message: 'Đã xóa toàn bộ giỏ hàng!', type: 'success' },
    }));
  };

  const value = {
    cart,
    loading,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    refreshCart,
    itemCount: cart?.total_items || 0,
    total: cart?.total || 0,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
