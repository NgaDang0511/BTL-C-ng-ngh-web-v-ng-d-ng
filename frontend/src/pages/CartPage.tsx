import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../contexts/CartContext';
import { orderService } from '../services/orderService';
import { productService } from '../services/productService';

const CartPage = () => {
  const { cart, updateQuantity, removeFromCart, total, loading, clearCart } = useCart();
  const navigate = useNavigate();
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [stockMap, setStockMap] = useState<Record<number, number>>({});
  const [stockLoading, setStockLoading] = useState(false);

  if (loading) {
    return (
      <div className="page-container">
        <div className="text-center py-16">
          <div className="loading-spinner"></div>
          <p className="mt-4 text-gray-600">Đang tải giỏ hàng...</p>
        </div>
      </div>
    );
  }

  useEffect(() => {
    const loadStocks = async () => {
      if (!cart?.items?.length) return;
      setStockLoading(true);
      try {
        const results = await Promise.all(
          cart.items.map(async (item) => {
            const response = await productService.getById(item.product_id);
            const product = response.data;
            return [item.product_id, Number(product.stock_quantity ?? product.stock_qty ?? 0)] as const;
          })
        );
        setStockMap(Object.fromEntries(results));
      } catch {
        setStockMap({});
      } finally {
        setStockLoading(false);
      }
    };

    loadStocks();
  }, [cart?.items]);

  const stockViolations = useMemo(() => {
    return cart?.items?.filter((item) => {
      const available = stockMap[item.product_id];
      return typeof available === 'number' && item.quantity > available;
    }) || [];
  }, [cart?.items, stockMap]);

  const canCreateOrder = !stockLoading && stockViolations.length === 0 && cart?.items?.length > 0;

  if (!cart || !cart.items || cart.items.length === 0) {
    return (
      <div className="page-container fade-in">
        <div className="empty-state" style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ fontSize: '80px', marginBottom: '24px' }}>🛒</div>
          <h2 className="section-title" style={{ marginBottom: '16px' }}>
            Giỏ hàng trống
          </h2>
          <p className="section-subtitle" style={{ marginBottom: '32px' }}>
            Bạn chưa có sản phẩm nào trong giỏ hàng
          </p>
          <button
            onClick={() => navigate('/products')}
            className="btn-primary btn-rounded btn-icon"
          >
            <span>🍰</span>
            <span>Khám phá sản phẩm</span>
          </button>
        </div>
      </div>
    );
  }

  const handleCreateOrder = async () => {
    if (!canCreateOrder) return;
    setCreatingOrder(true);
    try {
      const payload = {
        items: cart.items.map((item) => ({
          product_id: Number(item.product_id),
          quantity: Number(item.quantity),
        })),
        customer_name: 'Khách hàng',
        customer_phone: '0000000000',
        customer_address: 'Chưa cập nhật',
        payment_method: 'cash',
        notes: '',
      };
      await orderService.create(payload);
      await clearCart();
      setSuccessMessage('Tạo đơn hàng thành công!');
      window.dispatchEvent(new CustomEvent('app:toast', {
        detail: { message: 'Tạo đơn hàng thành công!', type: 'success' },
      }));
      setTimeout(() => navigate('/my-orders'), 900);
    } catch (error: any) {
      window.dispatchEvent(new CustomEvent('app:toast', {
        detail: { message: error.response?.data?.message || 'Tạo đơn hàng thất bại', type: 'error' },
      }));
    } finally {
      setCreatingOrder(false);
    }
  };

  return (
    <div className="page-container fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title"><span className="decorative-icon">🛒</span>Giỏ hàng của bạn</h1>
          <p className="page-subtitle">Bạn có {cart.total_items} sản phẩm trong giỏ hàng</p>
        </div>
        <div className="status-pill">{total.toLocaleString('vi-VN')} đ</div>
      </div>

      <div className="cart-layout">
        <div className="cart-items">
          {cart.items.map((item) => (
            <div key={item.id} className="cart-item">
              <img src={item.image_url || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=200&h=200&fit=crop'} alt={item.product_name} className="cart-item-image" />
              <div className="cart-item-details">
                <h3 className="cart-item-name">{item.product_name}</h3>
                <p className="cart-item-price">{item.price.toLocaleString('vi-VN')} đ</p>
              </div>
              <div className="cart-item-actions">
                <div className="quantity-control">
                  <button onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))} className="quantity-btn" disabled={item.quantity <= 1}>−</button>
                  <span className="quantity-display">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="quantity-btn">+</button>
                </div>
                <div className="cart-item-subtotal">{item.subtotal.toLocaleString('vi-VN')} đ</div>
                <button onClick={() => removeFromCart(item.id)} className="btn-remove" title="Xóa sản phẩm">🗑️</button>
              </div>
            </div>
          ))}
        </div>

        <div className="cart-summary">
          <div className="card sticky-panel">
            <h3 className="card-title" style={{ marginBottom: '24px' }}>📋 Tổng đơn hàng</h3>
            <div className="summary-row"><span>Tạm tính:</span><span>{total.toLocaleString('vi-VN')} đ</span></div>
            <div className="summary-row"><span>Phí vận chuyển:</span><span className="text-success">Miễn phí</span></div>
            <div className="summary-row" style={{ fontSize: '14px', color: '#6b7280' }}><span>Giảm giá:</span><span>0 đ</span></div>
            <div className="divider"></div>
            <div className="summary-total"><span>Tổng cộng:</span><span className="total-amount">{total.toLocaleString('vi-VN')} đ</span></div>
            {stockViolations.length > 0 && (
              <div className="alert-error" style={{ marginBottom: '16px' }}>
                ⚠️ Có sản phẩm vượt số lượng tồn kho. Vui lòng giảm số lượng trước khi tạo đơn.
              </div>
            )}
            {successMessage && (
              <div className="alert-success" style={{ marginBottom: '16px' }}>
                {successMessage}
              </div>
            )}
            <button
              onClick={handleCreateOrder}
              className="btn-primary"
              style={{ width: '100%', marginTop: '24px' }}
              disabled={creatingOrder || !canCreateOrder}
            >
              {creatingOrder ? 'Đang tạo đơn hàng...' : stockLoading ? 'Đang kiểm tra tồn kho...' : 'Tạo đơn hàng'}
            </button>
            <div className="promo-box">
              <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>💝 Ưu đãi đặc biệt</p>
              <p style={{ fontSize: '13px', color: '#9ca3af' }}>Miễn phí giao hàng cho đơn từ 200.000đ</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CartPage;
