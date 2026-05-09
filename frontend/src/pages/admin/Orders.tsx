import { useEffect, useState } from 'react';
import { orderService, Order } from '../../services/orderService';

const statusLabels: Record<string, string> = {
  pending: 'Chờ xử lý', confirmed: 'Đã xác nhận', processing: 'Đang chuẩn bị', ready: 'Sẵn sàng giao',
  delivering: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã hủy', refunded: 'Đã hoàn tiền',
};

const statusOptions = Object.keys(statusLabels);

const AdminOrders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  const load = async (status?: string) => {
    try {
      setLoading(true);
      const response = await orderService.getAll({ limit: 50, status: status || undefined });
      setOrders(response.orders || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không tải được đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(statusFilter); }, [statusFilter]);

  const handleUpdate = async (id: number, status: string) => {
    try {
      setUpdatingId(id);
      await orderService.updateStatus(id, status);
      await load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không cập nhật được trạng thái');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Quản lý đơn hàng</h1>
          <p className="page-subtitle">Theo dõi và thay đổi trạng thái đơn hàng</p>
        </div>
        <div className="status-pill">{orders.length} đơn hàng</div>
      </div>

      <div className="card elevated-card" style={{ marginBottom: '16px' }}>
        <div className="filter-bar" style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ fontWeight: 600 }}>Lọc trạng thái:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="form-select"
            style={{ minWidth: '220px' }}
          >
            <option value="">Tất cả trạng thái</option>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{statusLabels[s]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card elevated-card">
        {loading ? <div className="empty-state">Đang tải dữ liệu đơn hàng...</div> : error ? <div className="alert-error">⚠️ {error}</div> : orders.length === 0 ? <div className="empty-state"><div style={{ fontSize: '52px' }}>📦</div><h3>Chưa có đơn hàng</h3><p>Hệ thống chưa trả về dữ liệu đơn hàng.</p></div> : <div className="table-wrap"><table className="table admin-table"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Tổng tiền</th><th>Trạng thái</th><th>Cập nhật trạng thái</th><th>Ngày tạo</th></tr></thead><tbody>{orders.map((o) => (<tr key={o.id}><td>#{o.id}</td><td>{o.customer_name || 'Khách hàng'}</td><td>{o.total_amount.toLocaleString('vi-VN')} đ</td><td>{statusLabels[o.status] || o.status}</td><td><select value={o.status} onChange={(e) => handleUpdate(o.id, e.target.value)} disabled={updatingId === o.id} className="form-select"><option value="">Chọn trạng thái</option>{statusOptions.map((s) => <option key={s} value={s}>{statusLabels[s]}</option>)}</select></td><td>{new Date(o.created_at).toLocaleString('vi-VN')}</td></tr>))}</tbody></table></div>}
      </div>
    </div>
  );
};

export default AdminOrders;
