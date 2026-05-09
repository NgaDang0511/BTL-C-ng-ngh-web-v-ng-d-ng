import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { productService, Product } from '../services/productService';
import { categoryService, Category } from '../services/categoryService';
import { useCart } from '../contexts/CartContext';
import { LoadingSkeleton } from '../components/LoadingSkeleton';

const PRODUCTS_PER_PAGE = 15;

const ProductsPage = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalProducts, setTotalProducts] = useState(0);
  const { addToCart } = useCart();
  const [currentPage, setCurrentPage] = useState(1);
  const [filters, setFilters] = useState({
    search: '',
    category_id: '',
    min_price: '',
    max_price: '',
    sort_by: 'created_at',
    order: 'desc' as 'asc' | 'desc',
  });

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [filters.search, filters.category_id, filters.min_price, filters.max_price, filters.sort_by, filters.order]);

  useEffect(() => {
    loadProducts();
  }, [filters, currentPage]);

  const loadCategories = async () => {
    try {
      const response = await categoryService.getAll();
      setCategories(response.data || []);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const loadProducts = async () => {
    try {
      setLoading(true);
      const params: any = { ...filters, is_available: true, page: currentPage, limit: PRODUCTS_PER_PAGE };
      if (filters.category_id) params.category_id = parseInt(filters.category_id);
      if (filters.min_price) params.min_price = parseFloat(filters.min_price);
      if (filters.max_price) params.max_price = parseFloat(filters.max_price);
      
      const response = await productService.getAll(params);
      const fetchedProducts = response.products || response.data || [];
      setProducts(fetchedProducts);
      setTotalProducts(typeof response.total === 'number' ? response.total : fetchedProducts.length);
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
      await addToCart(product, 1);
    } catch (error) {
      console.error('Error adding to cart:', error);
      window.dispatchEvent(new CustomEvent('app:toast', {
        detail: { message: 'Không thể thêm sản phẩm vào giỏ hàng', type: 'error' },
      }));
    }
  };

  return (
    <div className="page-container fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title"><span className="decorative-icon">🍰</span>Sản phẩm của chúng tôi</h1>
          <p className="page-subtitle">Khám phá bộ sưu tập bánh ngọt thơm ngon</p>
        </div>
        <div className="status-pill">{products.length} sản phẩm</div>
      </div>

      <div className="products-layout">
        <aside className="filters-sidebar">
          <div className="card">
            <div className="section-header">
              <h3 className="card-title">🔍 Bộ lọc</h3>
            </div>
            <div className="form-group form-field">
              <label className="form-label">Tìm kiếm</label>
              <input type="text" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} className="form-input" placeholder="Tên sản phẩm..." />
            </div>
            <div className="form-group form-field">
              <label className="form-label">Danh mục</label>
              <select value={filters.category_id} onChange={(e) => setFilters({ ...filters, category_id: e.target.value })} className="form-select">
                <option value="">Tất cả danh mục</option>
                {categories.map((cat) => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
              </select>
            </div>
            <div className="form-group form-field">
              <label className="form-label">Khoảng giá</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '8px', alignItems: 'center' }}>
                <input type="number" value={filters.min_price} onChange={(e) => setFilters({ ...filters, min_price: e.target.value })} className="form-input" placeholder="Từ" />
                <span>-</span>
                <input type="number" value={filters.max_price} onChange={(e) => setFilters({ ...filters, max_price: e.target.value })} className="form-input" placeholder="Đến" />
              </div>
            </div>
            <div className="form-group form-field">
              <label className="form-label">Sắp xếp theo</label>
              <select value={filters.sort_by} onChange={(e) => setFilters({ ...filters, sort_by: e.target.value })} className="form-select">
                <option value="created_at">Mới nhất</option>
                <option value="price">Giá thấp đến cao</option>
                <option value="name">Tên A-Z</option>
              </select>
            </div>
            <button onClick={() => {
              setFilters({ search: '', category_id: '', min_price: '', max_price: '', sort_by: 'created_at', order: 'desc' });
              setCurrentPage(1);
            }} className="btn-secondary" style={{ width: '100%', marginTop: '16px' }}>Xóa bộ lọc</button>
          </div>
        </aside>

        <div className="products-content">
          <div className="products-header">
            <p className="muted-text">Tìm thấy <strong>{totalProducts || products.length}</strong> sản phẩm</p>
          </div>

          {loading ? (
            <LoadingSkeleton />
          ) : products.length === 0 ? (
            <div className="empty-state">
              <div style={{ fontSize: '64px', marginBottom: '16px' }}>🔍</div>
              <h3 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '8px' }}>Không tìm thấy sản phẩm</h3>
              <p style={{ color: '#6b7280' }}>Thử thay đổi bộ lọc hoặc tìm kiếm khác</p>
            </div>
          ) : (
            <div className="products-grid">
              {products.map((product) => (
                <Link key={product.id} to={`/products/${product.id}`} className="product-card">
                  <div className="product-image">
                    <img src={product.image_url || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'} alt={product.name} />
                    {!product.is_available && <span className="product-badge" style={{ background: '#999' }}>Hết hàng</span>}
                  </div>
                  <div className="product-info">
                    <h3 className="product-name">{product.name}</h3>
                    {product.description && <p className="product-description">{product.description}</p>}
                    <div className="product-meta-row">
                      <div className="product-price">{product.price.toLocaleString('vi-VN')} đ</div>
                      {product.average_rating && (<div className="product-rating"><span>⭐</span><span>{product.average_rating.toFixed(1)}</span></div>)}
                    </div>
                    <div className="product-stock">{product.stock_quantity > 0 ? <span style={{ color: '#10b981' }}>✓ Còn {product.stock_quantity} sản phẩm</span> : <span style={{ color: '#ef4444' }}>✗ Hết hàng</span>}</div>
                    <div className="product-actions">
                      <button
                        onClick={(e) => handleAddToCart(product, e)}
                        className="btn-add-cart"
                        disabled={!product.is_available || product.stock_quantity === 0}
                      >
                        <span>🛒</span>
                        <span>Thêm vào giỏ hàng</span>
                      </button>
                      <button className="btn-wishlist" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>❤️</button>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {!loading && totalProducts > PRODUCTS_PER_PAGE && (
            <div className="pagination-bar">
              <button
                className="btn-secondary"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={currentPage === 1}
              >
                Trang trước
              </button>
              <div className="pagination-info">
                Trang <strong>{currentPage}</strong> / <strong>{Math.ceil(totalProducts / PRODUCTS_PER_PAGE)}</strong>
              </div>
              <button
                className="btn-secondary"
                onClick={() => setCurrentPage((page) => Math.min(Math.ceil(totalProducts / PRODUCTS_PER_PAGE), page + 1))}
                disabled={currentPage >= Math.ceil(totalProducts / PRODUCTS_PER_PAGE)}
              >
                Trang sau
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductsPage;
