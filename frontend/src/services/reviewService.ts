import api from './api';

export interface Review {
  id: number;
  product_id: number;
  customer_id: number;
  customer_name?: string;
  rating: number;
  comment: string;
  images?: string[];
  is_approved: boolean;
  created_at: string;
}

export interface ReviewStats {
  total_reviews: number;
  average_rating: number;
  five_star: number;
  four_star: number;
  three_star: number;
  two_star: number;
  one_star: number;
}

export const reviewService = {
  // Lấy danh sách reviews
  getAll: async (params?: { product_id?: number; is_approved?: boolean; limit?: number }) => {
    const response = await api.get<{ success: boolean; data: Review[] }>('/reviews', { params });
    return response.data;
  },

  // Lấy reviews của một sản phẩm
  getByProduct: async (productId: number) => {
    const response = await api.get<{ success: boolean; data: Review[] }>(`/reviews?product_id=${productId}&is_approved=true`);
    return response.data;
  },

  // Lấy thống kê reviews của sản phẩm
  getStats: async (productId: number) => {
    const response = await api.get<{ success: boolean; data: ReviewStats }>(`/reviews/products/${productId}/stats`);
    return response.data;
  },

  // Tạo review mới
  create: async (data: { product_id: number; rating: number; comment: string; images?: string[] }) => {
    const response = await api.post('/reviews', data);
    return response.data;
  },

  // Cập nhật review
  update: async (id: number, data: { rating?: number; comment?: string; images?: string[] }) => {
    const response = await api.put(`/reviews/${id}`, data);
    return response.data;
  },

  // Xóa review
  delete: async (id: number) => {
    const response = await api.delete(`/reviews/${id}`);
    return response.data;
  },

  // Admin duyệt review
  approve: async (id: number) => {
    const response = await api.patch(`/reviews/${id}/approve`);
    return response.data;
  },

  // Admin từ chối review
  reject: async (id: number) => {
    const response = await api.patch(`/reviews/${id}/reject`);
    return response.data;
  },
};
