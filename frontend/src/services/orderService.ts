import api from './api';

export interface OrderItem {
  product_id: number;
  product_name?: string;
  quantity: number;
  price: number;
  subtotal?: number;
}

export interface Order {
  id: number;
  customer_id: number;
  customer_name?: string;
  total_amount: number;
  status: string;
  payment_method?: string;
  shipping_address?: string;
  notes?: string;
  items?: OrderItem[];
  created_at: string;
}

export interface CreateOrderData {
  customer_id?: number;
  items: OrderItem[];
  payment_method?: string;
  shipping_address?: string;
  notes?: string;
}

export const orderService = {
  getAll: async (params?: { page?: number; limit?: number; status?: string }) => {
    const response = await api.get('/orders', { params });
    const payload = response.data;
    return {
      ...payload,
      data: payload.data || payload.orders || [],
      orders: payload.orders || payload.data || [],
    };
  },

  getById: async (id: number) => {
    const response = await api.get(`/orders/${id}`);
    return response.data;
  },

  create: async (data: CreateOrderData) => {
    const response = await api.post('/orders', data);
    return response.data;
  },

  updateStatus: async (id: number, status: string) => {
    const response = await api.put(`/orders/${id}/status`, { status });
    return response.data;
  },

  cancel: async (id: number) => {
    const response = await api.delete(`/orders/${id}`);
    return response.data;
  },

  getMyOrders: async (params?: { page?: number; limit?: number }) => {
    const response = await api.get('/orders/my-orders', { params });
    return response.data;
  },
};
