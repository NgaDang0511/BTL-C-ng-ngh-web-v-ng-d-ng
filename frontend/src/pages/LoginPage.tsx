import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const bannerImage = 'https://images.unsplash.com/photo-1559620192-032c4bc4674e?auto=format&fit=crop&w=1200&q=80';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-brand-panel">
        <div className="auth-banner">
          <img src={bannerImage} alt="SweetCake bakery banner" className="auth-banner-image" />
          <div className="auth-banner-overlay" />
        </div>
        <div className="auth-brand-content">
          <span className="hero-badge hero-badge-dark">SweetCake Bakery</span>
          <h1>Chào mừng quay lại</h1>
          <p>Đăng nhập để xem đơn hàng của bạn.</p>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card card elevated-card">
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Đăng nhập</h2>
            <p style={{ color: '#6b7280' }}>Nhập email và mật khẩu để tiếp tục</p>
          </div>

          {error && <div className="alert-error" style={{ marginBottom: '24px' }}>⚠️ {error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="form-input"
                placeholder="example@email.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Mật khẩu</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="form-input"
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary" style={{ width: '100%', marginTop: '24px' }}>
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '24px', color: '#6b7280' }}>
            Chưa có tài khoản?{' '}
            <Link to="/register" style={{ color: '#8a623f', fontWeight: '600', textDecoration: 'none' }}>
              Đăng ký ngay
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
