import { useEffect, useState } from 'react';
import api from '../../services/api';

const AdminDashboard = () => {
  const [stats, setStats] = useState({ products: 0, orders: 0, customers: 0, revenue: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [productsRes, ordersRes, customersRes] = await Promise.all([
          api.get('/products', { params: { limit: 1 } }),
          api.get('/orders', { params: { limit: 1 } }),
          api.get('/customers', { params: { limit: 1 } }),
        ]);

        setStats({
          products: productsRes.data?.pagination?.total || productsRes.data?.data?.pagination?.total || productsRes.data?.data?.length || 0,
          orders: ordersRes.data?.pagination?.total || ordersRes.data?.data?.pagination?.total || ordersRes.data?.data?.length || 0,
          customers: customersRes.data?.pagination?.total || customersRes.data?.data?.pagination?.total || customersRes.data?.data?.length || 0,
          revenue: ordersRes.data?.revenue || 0,
        });
      } catch (error) {
        console.error('Load dashboard stats failed', error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Tổng quan hoạt động cửa hàng</p>
        </div>
        <div className="status-pill">Quản trị viên</div>
      </div>

      <div className="admin-stats-grid">
        <div className="card admin-stat-card"><span>Tổng đơn hàng</span><strong>{loading ? '...' : stats.orders}</strong></div>
        <div className="card admin-stat-card"><span>Doanh thu</span><strong>{loading ? '...' : `${stats.revenue.toLocaleString('vi-VN')} đ`}</strong></div>
        <div className="card admin-stat-card"><span>Sản phẩm</span><strong>{loading ? '...' : stats.products}</strong></div>
        <div className="card admin-stat-card"><span>Khách hàng</span><strong>{loading ? '...' : stats.customers}</strong></div>
      </div>

      <div className="card elevated-card" style={{ marginTop: '20px' }}>
        <h2 className="card-title">Chào mừng đến Admin Panel</h2>
        <p className="card-subtitle" style={{ marginTop: '8px' }}>
          Dùng menu bên trái để quản lý sản phẩm, đơn hàng, khách hàng và danh mục. Các trang bên dưới đã được hoàn thiện lại để hiển thị dữ liệu thật từ API.
        </p>
      </div>
    </div>
  );
};

export default AdminDashboard;
