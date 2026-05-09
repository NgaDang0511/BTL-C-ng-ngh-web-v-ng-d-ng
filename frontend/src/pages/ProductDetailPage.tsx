import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { productService, Product } from '../services/productService';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';

const ProductDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const { addToCart } = useCart();
  const { isAuthenticated, isCustomer } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (id) {
      loadProduct(parseInt(id));
    }
  }, [id]);

  const loadProduct = async (productId: number) => {
    try {
      const response = await productService.getById(productId);
      setProduct(response.data || response.product || response);
    } catch (error) {
      console.error('Error loading product:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (!isCustomer) {
      alert('Chỉ khách hàng mới có thể thêm sản phẩm vào giỏ hàng');
      return;
    }

    try {
      await addToCart(product!.id, quantity);
      alert('Đã thêm vào giỏ hàng!');
    } catch (error: any) {
      alert(error.response?.data?.message || 'Không thể thêm vào giỏ hàng');
    }
  };

  if (loading) {
    return <div className="container mx-auto px-4 py-8">Đang tải...</div>;
  }

  if (!product) {
    return <div className="container mx-auto px-4 py-8">Không tìm thấy sản phẩm</div>;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Product Image */}
        <div>
          <img
            src={product.image_url || product.images?.[0] || 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=800&h=800&fit=crop'}
            alt={product.name}
            className="w-full rounded-lg shadow-lg"
          />
        </div>

        {/* Product Info */}
        <div>
          <h1 className="text-4xl font-bold mb-4">{product.name}</h1>
          
          {product.average_rating && (
            <div className="flex items-center mb-4">
              <span className="text-yellow-500 text-2xl">⭐</span>
              <span className="ml-2 text-xl">{product.average_rating.toFixed(1)}</span>
              <span className="ml-2 text-gray-600">({product.review_count} đánh giá)</span>
            </div>
          )}

          <p className="text-3xl text-pink-600 font-bold mb-6">
            {product.price.toLocaleString('vi-VN')} đ
          </p>

          <div className="mb-6">
            <h3 className="font-semibold text-lg mb-2">Mô tả</h3>
            <p className="text-gray-700">{product.description}</p>
          </div>

          <div className="mb-6">
            <p className={`text-lg ${product.stock_quantity > 0 ? 'text-green-600' : 'text-red-600'}`}>
              {product.stock_quantity > 0 ? `Còn ${product.stock_quantity} sản phẩm` : 'Hết hàng'}
            </p>
          </div>

          <button
            onClick={handleAddToCart}
            className="w-full bg-pink-600 text-white py-3 rounded-lg font-semibold hover:bg-pink-700"
            disabled={!product.is_available || product.stock_quantity === 0}
          >
            Thêm vào giỏ hàng
          </button>

          {product.stock_quantity > 0 && (
            <>
              <div className="mb-6">
                <label className="block text-gray-700 mb-2">Số lượng</label>
                <div className="flex items-center">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="bg-gray-200 px-4 py-2 rounded-l"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-20 text-center border-t border-b py-2"
                    min="1"
                    max={product.stock_quantity}
                  />
                  <button
                    onClick={() => setQuantity(Math.min(product.stock_quantity, quantity + 1))}
                    className="bg-gray-200 px-4 py-2 rounded-r"
                  >
                    +
                  </button>
                </div>
              </div>

            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductDetailPage;
