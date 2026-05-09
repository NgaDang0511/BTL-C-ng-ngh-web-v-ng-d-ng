import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const RegisterPage = () => {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  const bannerImage = 'https://images.unsplash.com/photo-1486427944299-d1955d23e34d?auto=format&fit=crop&w=1200&q=80';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Mật khẩu không khớp');
      return;
    }

    if (formData.password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }

    setLoading(true);
    try {
      await register({
        full_name: formData.full_name,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        address: formData.address,
      });
      alert('Đăng ký thành công! Vui lòng đăng nhập.');
      navigate('/login');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Đăng ký thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-brand-panel">
        <div className="auth-banner">
          <img src={bannerImage} alt="SweetCake registration banner" className="auth-banner-image" />
          <div className="auth-banner-overlay" />
        </div>
        <div className="auth-brand-content">
          <span className="hero-badge hero-badge-dark">Tạo tài khoản mới</span>
          <h1>Tạo tài khoản mới</h1>
          <p>Chỉ vài thông tin là bạn đã có thể dễ dàng đặt bánh.</p>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card card elevated-card">
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <h2 style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>Đăng ký</h2>
            <p style={{ color: '#6b7280' }}>Điền thông tin để tạo tài khoản</p>
          </div>

          {error && <div className="alert-error" style={{ marginBottom: '24px' }}>⚠️ {error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Họ tên *</label>
              <input type="text" name="full_name" value={formData.full_name} onChange={handleChange} className="form-input" placeholder="Nguyễn Văn A" autoComplete="name" required />
            </div>

            <div className="form-group">
              <label className="form-label">Email *</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange} className="form-input" placeholder="example@email.com" autoComplete="email" required />
            </div>

            <div className="form-group">
              <label className="form-label">Số điện thoại</label>
              <input type="tel" name="phone" value={formData.phone} onChange={handleChange} className="form-input" placeholder="09xxxxxxxx" autoComplete="tel" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Mật khẩu *</label>
                <input type="password" name="password" value={formData.password} onChange={handleChange} className="form-input" placeholder="••••••••" autoComplete="new-password" required minLength={6} />
              </div>
              <div className="form-group">
                <label className="form-label">Xác nhận mật khẩu *</label>
                <input type="password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} className="form-input" placeholder="••••••••" autoComplete="new-password" required />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Địa chỉ</label>
              <textarea name="address" value={formData.address} onChange={handleChange} className="form-input" placeholder="Số nhà, đường, phường/xã, quận/huyện..." rows={3} style={{ resize: 'vertical' }} />
            </div>

            <button type="submit" disabled={loading} className="btn-primary" style={{ width: '100%', marginTop: '24px' }}>
              {loading ? 'Đang đăng ký...' : 'Đăng ký'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '24px', color: '#6b7280' }}>
            Đã có tài khoản?{' '}
            <Link to="/login" style={{ color: '#8a623f', fontWeight: '600', textDecoration: 'none' }}>
              Đăng nhập
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
