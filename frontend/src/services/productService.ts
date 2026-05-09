import api from './api';

export interface Product {
  id: number;
  name: string;
  description?: string;
  price: number;
  stock_quantity: number;
  category_id: number;
  category_name?: string;
  image_url?: string;
  images?: string[];
  is_available: boolean;
  average_rating?: number;
  review_count?: number;
  created_at: string;
  sku?: string;
  slug?: string;
  stock_qty?: number;
  is_active?: boolean;
}

export interface ProductFilters {
  search?: string;
  category_id?: number;
  min_price?: number;
  max_price?: number;
  is_available?: boolean;
  sort_by?: string;
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export const productService = {
  getAll: async (filters?: ProductFilters) => {
    const response = await api.get('/products', { params: filters });
    const payload = response.data;
    const rawProducts = payload.data || payload.products || [];
    const products = Array.isArray(rawProducts)
      ? rawProducts.map((p: any) => ({
          ...p,
          stock_quantity: p.stock_quantity ?? p.stock_qty ?? 0,
          is_available: p.is_available ?? p.is_active ?? true,
        }))
      : [];
    return {
      ...payload,
      data: products,
      products,
    };
  },

  getById: async (id: number) => {
    const response = await api.get(`/products/${id}`);
    const payload = response.data;
    const product = payload.data || payload.product || payload;
    return {
      ...payload,
      data: {
        ...product,
        stock_quantity: product.stock_quantity ?? product.stock_qty ?? 0,
        is_available: product.is_available ?? product.is_active ?? true,
      },
    };
  },

  create: async (data: any) => {
    const response = await api.post('/products', data);
    return response.data;
  },

  update: async (id: number, data: any) => {
    const response = await api.put(`/products/${id}`, data);
    return response.data;
  },

  delete: async (id: number) => {
    const response = await api.delete(`/products/${id}`);
    return response.data;
  },

  getReviews: async (id: number, params?: { page?: number; limit?: number }) => {
    const response = await api.get(`/products/${id}/reviews`, { params });
    return response.data;
  },
};
