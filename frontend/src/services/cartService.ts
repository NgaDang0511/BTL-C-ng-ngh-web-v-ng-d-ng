import api from './api';

export interface CartItem {
  id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  price: number;
  image_url?: string;
  subtotal: number;
}

export interface Cart {
  cart_id: number;
  items: CartItem[];
  total: number;
  total_items: number;
}

export const cartService = {
  getCart: async () => {
    const response = await api.get<{ success: boolean; data: Cart }>('/cart');
    return response.data;
  },

  addItem: async (product_id: number, quantity: number = 1) => {
    const response = await api.post('/cart/items', { product_id, quantity });
    return response.data;
  },

  updateItem: async (id: number, quantity: number) => {
    const response = await api.put(`/cart/items/${id}`, { quantity });
    return response.data;
  },

  removeItem: async (id: number) => {
    const response = await api.delete(`/cart/items/${id}`);
    return response.data;
  },

  clearCart: async () => {
    const response = await api.delete('/cart');
    return response.data;
  },
};
