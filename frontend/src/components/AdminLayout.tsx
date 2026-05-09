import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="logo-mark">🍰</span>
          <div>
            <strong>SweetCake</strong>
            <small>Admin Panel</small>
          </div>
        </div>

        <nav className="admin-nav">
          <Link to="/admin" className={`admin-nav-link ${isActive('/admin') ? 'active' : ''}`}>📊 Dashboard</Link>
          <Link to="/admin/products" className={`admin-nav-link ${isActive('/admin/products') ? 'active' : ''}`}>🎂 Sản phẩm</Link>
          <Link to="/admin/orders" className={`admin-nav-link ${isActive('/admin/orders') ? 'active' : ''}`}>📦 Đơn hàng</Link>
          <Link to="/admin/customers" className={`admin-nav-link ${isActive('/admin/customers') ? 'active' : ''}`}>👥 Khách hàng</Link>
          <Link to="/admin/categories" className={`admin-nav-link ${isActive('/admin/categories') ? 'active' : ''}`}>📁 Danh mục</Link>
          <Link to="/" className="admin-nav-link admin-back-link">🏠 Về trang chủ</Link>
        </nav>

        <div className="admin-sidebar-footer">
          <span>{user?.full_name}</span>
          <button onClick={logout} className="btn-secondary btn-sm">Đăng xuất</button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="page-kicker">Quản trị hệ thống</p>
            <h1>Bảng điều khiển</h1>
          </div>
          <div className="status-pill">Xin chào, {user?.full_name}</div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
