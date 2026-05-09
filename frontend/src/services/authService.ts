import api from './api';

export interface LoginData {
  email: string;
  password: string;
  two_factor_code?: string;
}

export interface RegisterData {
  full_name: string;
  email: string;
  phone?: string;
  password: string;
  address?: string;
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: string;
  phone?: string;
  address?: string;
  avatar_url?: string;
  customer_id?: number;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export const authService = {
  login: async (data: LoginData) => {
    const response = await api.post<{ success: boolean; data: AuthResponse; message: string }>('/auth/login', data);
    return response.data;
  },

  register: async (data: RegisterData) => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },

  logout: async () => {
    const response = await api.post('/auth/logout');
    return response.data;
  },

  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  updateProfile: async (data: { full_name: string; phone?: string; address?: string }) => {
    const response = await api.put('/auth/me', data);
    return response.data;
  },

  changePassword: async (data: { current_password: string; new_password: string }) => {
    const response = await api.post('/auth/change-password', data);
    return response.data;
  },

  forgotPassword: async (email: string) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  resetPassword: async (token: string, password: string) => {
    const response = await api.post('/auth/reset-password', { token, password });
    return response.data;
  },
};
