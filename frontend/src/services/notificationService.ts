import api from './api';

export interface Notification {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  data?: any;
  is_read: boolean;
  created_at: string;
}

export const notificationService = {
  // Lấy danh sách thông báo của user hiện tại
  getMyNotifications: async (params?: { is_read?: boolean; limit?: number }) => {
    const response = await api.get<{ success: boolean; data: { notifications: Notification[]; unread_count: number } }>('/notifications', { params });
    return response.data;
  },

  // Đánh dấu đã đọc một thông báo
  markAsRead: async (id: number) => {
    const response = await api.patch(`/notifications/${id}/read`);
    return response.data;
  },

  // Đánh dấu đã đọc tất cả thông báo
  markAllAsRead: async () => {
    const response = await api.patch('/notifications/read-all');
    return response.data;
  },

  // Xóa thông báo
  delete: async (id: number) => {
    const response = await api.delete(`/notifications/${id}`);
    return response.data;
  },

  // Lấy số lượng thông báo chưa đọc
  getUnreadCount: async () => {
    const response = await api.get<{ success: boolean; data: { count: number } }>('/notifications/unread-count');
    return response.data;
  },
};
