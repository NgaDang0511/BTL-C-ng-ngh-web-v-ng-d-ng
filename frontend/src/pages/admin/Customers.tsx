import { useEffect, useState } from 'react';
import api from '../../services/api';
import { TableLoadingSkeleton } from '../../components/LoadingSkeleton';

interface Customer {
  id: number;
  full_name: string;
  email: string;
  phone?: string;
  address?: string;
  created_at?: string;
  total_orders?: number;
  total_spent?: number;
}

const AdminCustomers = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const response = await api.get('/customers', { params: { limit: 100 } });
      const data = response.data?.data || response.data || {};
      setCustomers(data.customers || data || []);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không tải được khách hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filteredCustomers = customers.filter(c =>
    c.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phone?.includes(searchTerm)
  );

  const viewDetails = (customer: Customer) => {
    setSelectedCustomer(customer);
  };

  const closeModal = () => {
    setSelectedCustomer(null);
  };

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Quản lý khách hàng</h1>
          <p className="page-subtitle">Danh sách tài khoản khách hàng và thống kê</p>
        </div>
        <div className="status-pill">{customers.length} khách hàng</div>
      </div>

      <div className="card elevated-card">
        <div className="section-header" style={{ marginBottom: '1.5rem' }}>
          <div className="form-field" style={{ maxWidth: '400px', margin: 0 }}>
            <input
              type="text"
              placeholder="🔍 Tìm kiếm theo tên, email, số điện thoại..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>
          <button className="btn-secondary" onClick={load}>🔄 Làm mới</button>
        </div>

        {loading ? (
          <TableLoadingSkeleton />
        ) : error ? (
          <div className="alert-error">⚠️ {error}</div>
        ) : filteredCustomers.length === 0 ? (
          <div className="empty-state">
            <div style={{ fontSize: '52px' }}>👥</div>
            <h3>{searchTerm ? 'Không tìm thấy khách hàng' : 'Chưa có khách hàng'}</h3>
            <p>{searchTerm ? 'Thử tìm kiếm với từ khóa khác' : 'Hệ thống chưa có dữ liệu khách hàng.'}</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Họ tên</th>
                  <th>Email</th>
                  <th>Số điện thoại</th>
                  <th>Địa chỉ</th>
                  <th>Ngày đăng ký</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => (
                  <tr key={c.id}>
                    <td>#{c.id}</td>
                    <td>{c.full_name}</td>
                    <td>{c.email}</td>
                    <td>{c.phone || '-'}</td>
                    <td>{c.address ? (c.address.length > 30 ? c.address.substring(0, 30) + '...' : c.address) : '-'}</td>
                    <td>{c.created_at ? new Date(c.created_at).toLocaleDateString('vi-VN') : '-'}</td>
                    <td>
                      <button className="btn-secondary btn-sm" onClick={() => viewDetails(c)}>
                        👁️ Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal chi tiết khách hàng */}
      {selectedCustomer && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h2>Chi tiết khách hàng</h2>
              <button className="modal-close" onClick={closeModal}>×</button>
            </div>
            <div className="modal-body">
              <div className="profile-form-grid">
                <div className="form-field profile-form-full">
                  <label>ID khách hàng</label>
                  <div style={{ padding: '0.75rem', background: '#f5f5f5', borderRadius: '4px' }}>
                    #{selectedCustomer.id}
                  </div>
                </div>
                <div className="form-field profile-form-full">
                  <label>Họ và tên</label>
                  <div style={{ padding: '0.75rem', background: '#f5f5f5', borderRadius: '4px' }}>
                    {selectedCustomer.full_name}
                  </div>
                </div>
                <div className="form-field profile-form-full">
                  <label>Email</label>
                  <div style={{ padding: '0.75rem', background: '#f5f5f5', borderRadius: '4px' }}>
                    {selectedCustomer.email}
                  </div>
                </div>
                <div className="form-field">
                  <label>Số điện thoại</label>
                  <div style={{ padding: '0.75rem', background: '#f5f5f5', borderRadius: '4px' }}>
                    {selectedCustomer.phone || 'Chưa cập nhật'}
                  </div>
                </div>
                <div className="form-field">
                  <label>Ngày đăng ký</label>
                  <div style={{ padding: '0.75rem', background: '#f5f5f5', borderRadius: '4px' }}>
                    {selectedCustomer.created_at ? new Date(selectedCustomer.created_at).toLocaleDateString('vi-VN') : '-'}
                  </div>
                </div>
                <div className="form-field profile-form-full">
                  <label>Địa chỉ</label>
                  <div style={{ padding: '0.75rem', background: '#f5f5f5', borderRadius: '4px' }}>
                    {selectedCustomer.address || 'Chưa cập nhật'}
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={closeModal}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }
        .modal-content {
          background: white;
          border-radius: 8px;
          width: 90%;
          max-height: 90vh;
          overflow-y: auto;
        }
        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1.5rem;
          border-bottom: 1px solid #e5e7eb;
        }
        .modal-header h2 {
          margin: 0;
          font-size: 1.5rem;
        }
        .modal-close {
          background: none;
          border: none;
          font-size: 2rem;
          cursor: pointer;
          color: #6b7280;
          line-height: 1;
        }
        .modal-close:hover {
          color: #111827;
        }
        .modal-body {
          padding: 1.5rem;
        }
        .modal-footer {
          padding: 1.5rem;
          border-top: 1px solid #e5e7eb;
          display: flex;
          justify-content: flex-end;
          gap: 0.5rem;
        }
      `}</style>
    </div>
  );
};

export default AdminCustomers;
