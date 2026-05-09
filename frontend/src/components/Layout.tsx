import { Outlet, Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';

const Layout = () => {
  const { isAuthenticated, user, logout, isAdmin } = useAuth();
  const { itemCount } = useCart();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className={`site-shell ${sidebarOpen ? 'sidebar-open' : 'sidebar-collapsed'}`}>
      <button
        type="button"
        className="sidebar-toggle"
        onClick={() => setSidebarOpen((prev) => !prev)}
        aria-label={sidebarOpen ? 'Đóng sidebar' : 'Mở sidebar'}
      >
        {sidebarOpen ? '☰' : '☰'}
      </button>

      {!sidebarOpen && <div className="site-overlay" onClick={() => setSidebarOpen(true)} />}
      <aside className={`site-sidebar ${sidebarOpen ? 'is-open' : 'is-collapsed'}`}>
        <div className="sidebar-top">
          <Link to="/" className="site-logo">
            <span className="logo-mark">🍰</span>
            <span>
              SweetCake
              <small>Bakery & Cafe</small>
            </span>
          </Link>
        </div>

        <nav className="sidebar-nav">
          <Link to="/" className={`sidebar-nav-link ${isActive('/') ? 'active' : ''}`}>Trang chủ</Link>
          <Link to="/products" className={`sidebar-nav-link ${isActive('/products') ? 'active' : ''}`}>Sản phẩm</Link>
          <Link to="/cart" className={`sidebar-nav-link ${isActive('/cart') ? 'active' : ''}`}>Giỏ hàng</Link>
          {isAuthenticated && (
            <>
              {isAdmin && <Link to="/admin" className={`sidebar-nav-link ${location.pathname.startsWith('/admin') ? 'active' : ''}`}>Quản trị</Link>}
            </>
          )}
        </nav>

        <div className="sidebar-footer-actions">
          {isAuthenticated ? (
            <>
              <Link to="/cart" className="cart-button sidebar-action-btn">
                <span>🛒</span>
                <span>Xem giỏ hàng</span>
                {itemCount > 0 && <span className="cart-badge">{itemCount}</span>}
              </Link>
              <Link to="/profile" className="user-button sidebar-action-btn">
                <span>👤</span>
                <span className="user-name">{user?.full_name}</span>
              </Link>
              <button onClick={logout} className="btn-secondary btn-sm sidebar-action-btn">Đăng xuất</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary btn-sm sidebar-action-btn">Đăng nhập</Link>
              <Link to="/register" className="btn-primary btn-sm sidebar-action-btn">Đăng ký</Link>
            </>
          )}
        </div>
      </aside>

      <div className="site-content-wrap">
        <main className="site-main">
          <Outlet />
        </main>

        <footer className="site-footer">
          <div className="footer-container shell-container">
            <div className="footer-grid">
              <div className="footer-section">
                <h3 className="footer-title"><span style={{ fontSize: '24px' }}>🍰</span> SweetCake</h3>
                <p>Tiệm bánh ngọt với những sản phẩm thơm ngon, được làm từ nguyên liệu tươi ngon nhất.</p>
              </div>
              <div className="footer-section">
                <h4 className="footer-heading">Liên kết</h4>
                <ul className="footer-links">
                  <li><Link to="/">Trang chủ</Link></li>
                  <li><Link to="/products">Sản phẩm</Link></li>
                  <li><Link to="/my-orders">Đơn hàng</Link></li>
                </ul>
              </div>
              <div className="footer-section">
                <h4 className="footer-heading">Hỗ trợ</h4>
                <ul className="footer-links">
                  <li><a href="#">Chính sách đổi trả</a></li>
                  <li><a href="#">Hướng dẫn đặt hàng</a></li>
                  <li><a href="#">Câu hỏi thường gặp</a></li>
                </ul>
              </div>
              <div className="footer-section">
                <h4 className="footer-heading">Liên hệ</h4>
                <ul className="footer-links">
                  <li>📞 0123 456 789</li>
                  <li>📧 contact@sweetcake.vn</li>
                  <li>📍 Hà Nội, Việt Nam</li>
                </ul>
              </div>
            </div>
            <div className="footer-bottom">
              <p>&copy; 2026 SweetCake. All rights reserved.</p>
              <p>Made with ❤️ by SweetCake Team</p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default Layout;
