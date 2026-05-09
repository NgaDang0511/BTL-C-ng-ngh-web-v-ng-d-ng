# 🎉 HƯỚNG DẪN SỬ DỤNG - GIAI ĐOẠN 1 HOÀN THÀNH

## ✅ Những gì đã hoàn thành

### 1. **Bổ sung Database** ✓
- ✅ Đã tạo file `backend/sql/add-missing-tables.sql`
- ✅ Bảng `thong_bao` (notifications) - đã có sẵn trong migrate.js
- ✅ Bảng `nhat_ky_hoat_dong` (audit_logs) - đã có sẵn trong migrate.js
- ✅ Bảng `reviews` - đã có sẵn trong migrate.js
- ✅ Các index để tăng hiệu suất

### 2. **Upload File Middleware** ✓
- ✅ Tạo `backend/src/middleware/upload.js`
- ✅ Hỗ trợ upload ảnh sản phẩm, avatar, category
- ✅ Validation file type và size
- ✅ Tự động tạo thư mục uploads
- ✅ Cài đặt package `multer`

### 3. **Chức năng Review/Đánh giá** ✓
- ✅ `backend/src/controllers/reviewController.js` - CRUD đầy đủ
- ✅ `backend/src/routes/reviewRoutes.js` - Routes với validation
- ✅ Tích hợp vào `backend/src/index.js`
- ✅ Thống kê đánh giá sản phẩm
- ✅ Duyệt/từ chối đánh giá (Admin)

### 4. **Tìm kiếm và Lọc Sản phẩm** ✓
- ✅ Backend đã có sẵn trong `productController.js`:
  - Tìm kiếm theo tên, SKU
  - Lọc theo category, giá, trạng thái
  - Sắp xếp theo nhiều tiêu chí
  - Pagination

### 5. **Cải thiện Frontend** ✓
- ✅ `frontend/src/components/LoadingSkeleton.tsx` - Loading đẹp
- ✅ `frontend/src/components/ErrorBoundary.tsx` - Xử lý lỗi
- ✅ `frontend/src/components/SearchFilter.tsx` - Bộ lọc nâng cao
- ✅ Styles.css đã được tối ưu sẵn

---

## 🚀 HƯỚNG DẪN CHẠY DỰ ÁN

### Bước 1: Cài đặt Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd frontend
npm install
```

### Bước 2: Cấu hình Database

1. Mở SQL Server Management Studio
2. Chạy file migration:
```bash
cd backend
node src/database/migrate.js
```

3. (Tùy chọn) Chạy file bổ sung nếu cần:
```sql
-- Mở file backend/sql/add-missing-tables.sql trong SSMS và Execute
```

4. Seed dữ liệu mẫu:
```bash
node src/database/seed.js
```

### Bước 3: Cấu hình Environment

**Backend (.env):**
```env
PORT=5000
NODE_ENV=development

# Database
DB_SERVER=localhost
DB_NAME=tiem_banh_ngot_vien
DB_USER=sa
DB_PASSWORD=your_password
DB_ENCRYPT=false

# JWT
JWT_SECRET=your-super-secret-key-change-this
JWT_EXPIRES_IN=7d

# Redis (optional)
REDIS_HOST=localhost
REDIS_PORT=6379

# Email (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Upload
MAX_FILE_SIZE=5242880
```

**Frontend (.env):**
```env
VITE_API_URL=http://localhost:5000/api/v1
```

### Bước 4: Chạy Ứng Dụng

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

### Bước 5: Truy cập

- 🌐 Frontend: http://localhost:3000
- 🔧 Backend API: http://localhost:5000
- 📚 API Docs: http://localhost:5000/api-docs
- 🏥 Health Check: http://localhost:5000/api/v1/health

---

## 📖 SỬ DỤNG CÁC TÍNH NĂNG MỚI

### 1. Upload Ảnh Sản Phẩm

**Trong productRoutes.js, thêm:**
```javascript
const { uploadSingle } = require('../middleware/upload');

// Upload ảnh khi tạo/cập nhật sản phẩm
router.post('/', 
  authenticate, 
  authorize('admin', 'manager'),
  ...uploadSingle('image'), // Thêm middleware này
  createProduct
);
```

**Trong productController.js:**
```javascript
const createProduct = async (req, res) => {
  // Lấy đường dẫn file đã upload
  const image_url = req.file ? `/uploads/products/${req.file.filename}` : null;
  
  // ... rest of code
};
```

### 2. Sử dụng Review API

**Tạo đánh giá:**
```javascript
POST /api/v1/reviews
Headers: Authorization: Bearer <token>
Body: {
  "product_id": 1,
  "rating": 5,
  "comment": "Bánh rất ngon!"
}
```

**Lấy đánh giá của sản phẩm:**
```javascript
GET /api/v1/reviews?product_id=1&is_approved=true
```

**Thống kê đánh giá:**
```javascript
GET /api/v1/reviews/products/1/stats
Response: {
  "total_reviews": 10,
  "average_rating": 4.5,
  "five_star": 6,
  "four_star": 3,
  ...
}
```

### 3. Sử dụng Components Frontend

**LoadingSkeleton:**
```tsx
import { LoadingSkeleton } from './components/LoadingSkeleton';

{loading ? <LoadingSkeleton /> : <ProductList />}
```

**ErrorBoundary:**
```tsx
import { ErrorBoundary } from './components/ErrorBoundary';

<ErrorBoundary>
  <App />
</ErrorBoundary>
```

**SearchFilter:**
```tsx
import { SearchFilter } from './components/SearchFilter';

<SearchFilter 
  onSearch={(filters) => fetchProducts(filters)}
  categories={categories}
/>
```

### 4. Tìm kiếm và Lọc Sản phẩm

**API Call:**
```javascript
GET /api/v1/products?search=bánh&category_id=1&min_price=50000&max_price=200000&sort=price:asc&page=1&limit=12
```

**Trong Frontend:**
```tsx
const handleSearch = async (filters) => {
  const params = new URLSearchParams();
  if (filters.search) params.append('search', filters.search);
  if (filters.category_id) params.append('category_id', filters.category_id);
  if (filters.min_price) params.append('min_price', filters.min_price);
  if (filters.max_price) params.append('max_price', filters.max_price);
  if (filters.sort) {
    const [field, dir] = filters.sort.split(':');
    params.append('sortBy', field);
    params.append('sortDir', dir);
  }
  
  const response = await fetch(`${API_URL}/products?${params}`);
  const data = await response.json();
  setProducts(data.data);
};
```

---

## 🧪 TESTING

### Test Upload
```bash
curl -X POST http://localhost:5000/api/v1/products \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "image=@/path/to/image.jpg" \
  -F "name=Bánh Kem" \
  -F "price=150000"
```

### Test Review API
```bash
# Tạo review
curl -X POST http://localhost:5000/api/v1/reviews \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"product_id":1,"rating":5,"comment":"Tuyệt vời!"}'

# Lấy reviews
curl http://localhost:5000/api/v1/reviews?product_id=1
```

### Test Search
```bash
curl "http://localhost:5000/api/v1/products?search=bánh&min_price=50000&max_price=200000"
```

---

## 📁 CẤU TRÚC THƯ MỤC MỚI

```
backend/
├── uploads/              # ← MỚI: Thư mục chứa file upload
│   ├── products/
│   ├── avatars/
│   └── categories/
├── src/
│   ├── middleware/
│   │   └── upload.js     # ← MỚI: Upload middleware
│   ├── controllers/
│   │   └── reviewController.js  # ← MỚI
│   └── routes/
│       └── reviewRoutes.js      # ← MỚI

frontend/
└── src/
    └── components/       # ← MỚI: Thư mục components
        ├── LoadingSkeleton.tsx
        ├── ErrorBoundary.tsx
        └── SearchFilter.tsx
```

---

## 🐛 TROUBLESHOOTING

### Lỗi Upload File
```
Error: ENOENT: no such file or directory
```
**Giải pháp:** Middleware tự động tạo thư mục, nhưng đảm bảo quyền write:
```bash
mkdir -p backend/uploads/products backend/uploads/avatars backend/uploads/categories
```

### Lỗi Review API
```
Error: Cannot read property 'id' of undefined
```
**Giải pháp:** Đảm bảo đã login và có token hợp lệ trong header.

### Lỗi Search không hoạt động
**Giải pháp:** Kiểm tra query parameters đúng format:
- `search` - string
- `category_id` - integer
- `min_price`, `max_price` - number
- `sort` - format: `field:direction` (vd: `price:asc`)

---

## 📊 API ENDPOINTS MỚI

### Reviews
- `GET /api/v1/reviews` - Lấy danh sách đánh giá
- `GET /api/v1/reviews/products/:id/stats` - Thống kê đánh giá
- `POST /api/v1/reviews` - Tạo đánh giá (cần auth)
- `PUT /api/v1/reviews/:id` - Cập nhật đánh giá (cần auth)
- `PATCH /api/v1/reviews/:id/approve` - Duyệt đánh giá (admin)
- `DELETE /api/v1/reviews/:id` - Xóa đánh giá (cần auth)

### Products (đã có, cải thiện)
- `GET /api/v1/products?search=...&category_id=...&min_price=...&max_price=...&sort=...`

---

## ✨ TÍNH NĂNG NỔI BẬT

1. **Upload an toàn**: Validate file type, size, tự động đổi tên unique
2. **Review có kiểm duyệt**: Admin phải duyệt trước khi hiển thị
3. **Tìm kiếm thông minh**: Tìm theo tên, SKU, lọc đa điều kiện
4. **Loading đẹp**: Skeleton thay vì spinner text
5. **Error handling**: ErrorBoundary bắt lỗi React
6. **Responsive**: SearchFilter responsive trên mobile

---

## 🎯 TIẾP THEO - GIAI ĐOẠN 2

Sau khi test kỹ Giai đoạn 1, bạn có thể tiếp tục:

1. **Refactor Frontend** - Tách App.tsx thành nhiều components
2. **Khuyến mãi/Coupon** - Tạo hệ thống mã giảm giá
3. **Thanh toán** - Tích hợp VNPay/MoMo
4. **Email Templates** - HTML email đẹp
5. **Order Tracking** - Timeline trạng thái đơn hàng

---

## 📞 HỖ TRỢ

Nếu gặp vấn đề, kiểm tra:
1. ✅ Database đã migrate chưa
2. ✅ .env file đã cấu hình đúng chưa
3. ✅ Dependencies đã cài đủ chưa (`npm install`)
4. ✅ Backend và Frontend đều đang chạy
5. ✅ Kiểm tra console log để xem lỗi chi tiết

**Chúc bạn code vui vẻ! 🎂✨**
