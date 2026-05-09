import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });

  useEffect(() => {
    if (user) {
      setFormData({
        full_name: user.full_name || '',
        phone: user.phone || '',
        address: user.address || '',
      });
    }
  }, [user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await api.put('/customers/profile', formData);
      updateUser(response.data.data);
      setEditing(false);
      alert('Cập nhật thông tin thành công!');
    } catch (error: any) {
      alert(error.response?.data?.message || 'Cập nhật thất bại');
    } finally {
      setLoading(false);
    }
  };

  const profileInitial = user?.full_name?.trim()?.charAt(0)?.toUpperCase() || 'U';

  return (
    <div className="page-container fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Thông tin cá nhân</h1>
          <p className="page-subtitle">Quản lý hồ sơ, liên hệ và địa chỉ nhận hàng của bạn</p>
        </div>
        <div className="status-pill">{editing ? 'Đang chỉnh sửa' : 'Đang xem hồ sơ'}</div>
      </div>

      <div className="profile-layout">
        <aside className="profile-card profile-summary card elevated-card">
          <div className="profile-avatar">{profileInitial}</div>
          <h2>{user?.full_name}</h2>
          <p>{user?.email}</p>
          <div className="profile-meta-list">
            <div>
              <span>Điện thoại</span>
              <strong>{user?.phone || 'Chưa cập nhật'}</strong>
            </div>
            <div>
              <span>Địa chỉ</span>
              <strong>{user?.address || 'Chưa cập nhật'}</strong>
            </div>
          </div>
          {!editing && (
            <button onClick={() => setEditing(true)} className="auth-primary-button">Chỉnh sửa thông tin</button>
          )}
        </aside>

        <section className="profile-card card elevated-card">
          <div className="section-header" style={{ marginBottom: '18px' }}>
            <div>
              <h3 className="section-title" style={{ fontSize: '22px' }}>{editing ? 'Chỉnh sửa hồ sơ' : 'Thông tin chi tiết'}</h3>
              <p className="section-subtitle">{editing ? 'Cập nhật thông tin của bạn một cách nhanh chóng' : 'Thông tin hồ sơ hiện tại'}</p>
            </div>
          </div>

          {!editing ? (
            <div className="profile-detail-grid">
              <div className="profile-detail-item">
                <label>Họ tên</label>
                <p>{user?.full_name || 'Chưa cập nhật'}</p>
              </div>
              <div className="profile-detail-item">
                <label>Email</label>
                <p>{user?.email}</p>
              </div>
              <div className="profile-detail-item">
                <label>Số điện thoại</label>
                <p>{user?.phone || 'Chưa cập nhật'}</p>
              </div>
              <div className="profile-detail-item profile-detail-full">
                <label>Địa chỉ</label>
                <p>{user?.address || 'Chưa cập nhật'}</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="form-card profile-form">
              <div className="profile-form-grid">
                <div className="form-field">
                  <label>Họ tên *</label>
                  <input
                    type="text"
                    name="full_name"
                    value={formData.full_name}
                    onChange={handleChange}
                    placeholder="Nhập họ tên"
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Email</label>
                  <input
                    type="email"
                    value={user?.email}
                    disabled
                    className="profile-disabled-input"
                  />
                  <small>Email không thể thay đổi</small>
                </div>
                <div className="form-field">
                  <label>Số điện thoại</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="Nhập số điện thoại"
                  />
                </div>
                <div className="form-field profile-form-full">
                  <label>Địa chỉ</label>
                  <textarea
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="Nhập địa chỉ nhận hàng"
                    rows={4}
                  />
                </div>
              </div>

              <div className="profile-form-actions">
                <button type="submit" disabled={loading} className="auth-primary-button">
                  {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};

export default ProfilePage;
