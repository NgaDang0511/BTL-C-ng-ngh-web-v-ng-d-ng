import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ReactNode } from 'react';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
  requireCustomer?: boolean;
}

const ProtectedRoute = ({ children, requireAdmin, requireCustomer }: ProtectedRouteProps) => {
  const { isAuthenticated, isAdmin, isCustomer, loading } = useAuth();

  if (loading) {
    return <div className="loading-container">Đang tải...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (requireCustomer && !isCustomer) {
    return <Navigate to="/" replace />;
  }

  // Cho phép mọi role đã đăng nhập vào các tính năng giỏ hàng

  return <>{children}</>;
};

export default ProtectedRoute;
