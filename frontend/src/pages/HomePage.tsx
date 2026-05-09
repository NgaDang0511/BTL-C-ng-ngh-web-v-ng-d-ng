import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { productService, Product } from '../services/productService';
import { useCart } from '../contexts/CartContext';
import { LoadingSkeleton } from '../components/LoadingSkeleton';

const HomePage = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentBanner, setCurrentBanner] = useState(0);
  const { addToCart } = useCart();

  const banners = [
    {
      title: 'Chào mừng đến Tiệm Bánh Ngọt Viên',
      subtitle: 'Bánh ngọt thơm ngon, được làm từ trái tim',
      image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=1200&h=400&fit=crop'
    },
    {
      title: 'Bánh Sinh Nhật Đặc Biệt',
      subtitle: 'Tạo nên khoảnh khắc ngọt ngào cho ngày đặc biệt',
      image: 'https://images.unsplash.com/photo-1558636508-e0db3814bd1d?w=1200&h=400&fit=crop'
    },
    {
      title: 'Ưu Đãi Hấp Dẫn',
      subtitle: 'Giảm giá lên đến 30% cho đơn hàng đầu tiên',
      image: 'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=1200&h=400&fit=crop'
    }
  ];

  useEffect(() => {
    loadProducts();
    const interval = setInterval(() => {
      setCurrentBanner((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadProducts = async () => {
    try {
      const response = await productService.getAll({ limit: 8, is_available: true });
      setProducts(response.products || response.data || []);
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = async (product: Product, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await addToCart(product.id, 1);
    } catch (error) {
      console.error('Error adding to cart:', error);
    }
  };

  const nextBanner = () => {
    setCurrentBanner((prev) => (prev + 1) % banners.length);
  };

  const prevBanner = () => {
    setCurrentBanner((prev) => (prev - 1 + banners.length) % banners.length);
  };

  if (loading) return <LoadingSkeleton count={8} />;

  return (
    <div className="page-container fade-in">
      <section className="hero-banner hero-banner-modern">
        <img
          src={banners[currentBanner].image}
          alt={banners[currentBanner].title}
          className="hero-image"
        />
        <div className="hero-overlay" />
        <div className="hero-content">
          <span className="hero-badge">Tiệm bánh ngọt cao cấp</span>
          <h1 className="hero-title">{banners[currentBanner].title}</h1>
          <p className="hero-subtitle">{banners[currentBanner].subtitle}</p>
          <div className="hero-cta-row">
            <Link to="/products" className="btn-primary btn-rounded btn-icon">
              <span>🍰</span>
              <span>Khám phá ngay</span>
            </Link>
          </div>
        </div>
        <div className="hero-controls">
          <button onClick={prevBanner} className="control-btn" aria-label="Previous">←</button>
          <button onClick={nextBanner} className="control-btn" aria-label="Next">→</button>
        </div>
      </section>

      <section className="section-spacing">
        <div className="section-header">
          <div>
            <h2 className="section-title">
              <span className="decorative-icon">🎂</span>
              Sản phẩm nổi bật
              <span className="decorative-icon">🧁</span>
            </h2>
            <p className="section-subtitle">Những chiếc bánh được yêu thích nhất tại cửa hàng</p>
          </div>
          <Link to="/products" className="button-link secondary-button">Xem toàn bộ</Link>
        </div>

        <div className="responsive-grid">
          {products.map((product) => (
            <Link key={product.id} to={`/products/${product.id}`} className="product-card">
              <div className="product-image">
                <img src={product.image_url || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'} alt={product.name} />
                {!product.is_available && <span className="product-badge" style={{ background: '#999' }}>Hết hàng</span>}
              </div>
              <div className="product-info">
                <h3 className="product-name">{product.name}</h3>
                <div className="product-meta-row">
                  <div className="product-price">{product.price.toLocaleString('vi-VN')} đ</div>
                  {product.average_rating && (
                    <div className="product-rating"><span>⭐</span><span>{product.average_rating.toFixed(1)}</span></div>
                  )}
                </div>
                <div className="product-actions">
                  <button onClick={(e) => handleAddToCart(product, e)} className="btn-add-cart" disabled={!product.is_available || product.stock_quantity <= 0}>
                    <span>🛒</span><span>Thêm vào giỏ hàng</span>
                  </button>
                  <button className="btn-wishlist" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>❤️</button>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section-spacing">
        <div className="section-header">
          <div>
            <h2 className="section-title">Ưu điểm của SweetCake</h2>
            <p className="section-subtitle">Sắp xếp gọn gàng, tập trung vào trải nghiệm và chất lượng</p>
          </div>
        </div>
        <div className="grid grid-3 feature-grid">
          <div className="card text-center">
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🎂</div>
            <h3 className="card-title">Chất lượng cao</h3>
            <p className="card-subtitle">Nguyên liệu tươi ngon, được chọn lọc kỹ càng</p>
          </div>
          <div className="card text-center">
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>🚚</div>
            <h3 className="card-title">Giao hàng nhanh</h3>
            <p className="card-subtitle">Miễn phí giao hàng cho đơn từ 200.000đ</p>
          </div>
          <div className="card text-center">
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>💝</div>
            <h3 className="card-title">Đóng gói đẹp</h3>
            <p className="card-subtitle">Hộp quà sang trọng, phù hợp làm quà tặng</p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
