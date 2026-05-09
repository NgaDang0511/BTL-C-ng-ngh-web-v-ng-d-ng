# 🛒 Hướng Dẫn Sử Dụng API Giỏ Hàng (Cart API)

## Tổng Quan

API Giỏ Hàng cho phép khách hàng quản lý sản phẩm trong giỏ hàng của họ. Tất cả các endpoint đều yêu cầu authentication (khách hàng phải đăng nhập).

**Base URL:** `http://localhost:5000/api/v1/cart`

**Authentication:** Bearer Token (JWT)

---

## 📋 Danh Sách Endpoints

### 1. Lấy Giỏ Hàng

**GET** `/api/v1/cart`

Lấy thông tin giỏ hàng của khách hàng đang đăng nhập.

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response Success (200):**
```json
{
  "success": true,
  "data": {
    "cart_id": 1,
    "items": [
      {
        "id": 1,
        "product_id": 5,
        "product_name": "Bánh Tiramisu",
        "quantity": 2,
        "price": 350000,
        "image_url": "https://example.com/tiramisu.jpg",
        "subtotal": 700000
      },
      {
        "id": 2,
        "product_id": 8,
        "product_name": "Bánh Red Velvet",
        "quantity": 1,
        "price": 400000,
        "image_url": "https://example.com/redvelvet.jpg",
        "subtotal": 400000
      }
    ],
    "total": 1100000,
    "total_items": 3
  }
}
```

**Response Error (404):**
```json
{
  "success": false,
  "message": "Cart not found"
}
```

---

### 2. Thêm Sản Phẩm Vào Giỏ Hàng

**POST** `/api/v1/cart/items`

Thêm sản phẩm mới vào giỏ hàng hoặc tăng số lượng nếu sản phẩm đã có.

**Headers:**
```
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "product_id": 5,
  "quantity": 2
}
```

**Parameters:**
- `product_id` (integer, required): ID của sản phẩm
- `quantity` (integer, optional): Số lượng (mặc định: 1)

**Response Success (201):**
```json
{
  "success": true,
  "data": {
    "cart_item_id": 3,
    "product_id": 5,
    "quantity": 2,
    "message": "Product added to cart"
  },
  "message": "Product added to cart successfully"
}
```

**Response Error (400):**
```json
{
  "success": false,
  "message": "Product not available or out of stock"
}
```

**Response Error (404):**
```json
{
  "success": false,
  "message": "Product not found"
}
```

---

### 3. Cập Nhật Số Lượng Sản Phẩm

**PUT** `/api/v1/cart/items/:id`

Cập nhật số lượng của một sản phẩm trong giỏ hàng.

**Headers:**
```
Authorization: Bearer <access_token>
Content-Type: application/json
```

**URL Parameters:**
- `id` (integer): ID của cart item

**Request Body:**
```json
{
  "quantity": 5
}
```

**Parameters:**
- `quantity` (integer, required): Số lượng mới (tối thiểu: 1)

**Response Success (200):**
```json
{
  "success": true,
  "data": {
    "cart_item_id": 1,
    "quantity": 5,
    "subtotal": 1750000
  },
  "message": "Cart item updated successfully"
}
```

**Response Error (400):**
```json
{
  "success": false,
  "message": "Quantity exceeds available stock"
}
```

**Response Error (404):**
```json
{
  "success": false,
  "message": "Cart item not found"
}
```

---

### 4. Xóa Sản Phẩm Khỏi Giỏ Hàng

**DELETE** `/api/v1/cart/items/:id`

Xóa một sản phẩm khỏi giỏ hàng.

**Headers:**
```
Authorization: Bearer <access_token>
```

**URL Parameters:**
- `id` (integer): ID của cart item

**Response Success (200):**
```json
{
  "success": true,
  "message": "Item removed from cart"
}
```

**Response Error (404):**
```json
{
  "success": false,
  "message": "Cart item not found"
}
```

---

### 5. Xóa Toàn Bộ Giỏ Hàng

**DELETE** `/api/v1/cart`

Xóa tất cả sản phẩm trong giỏ hàng.

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response Success (200):**
```json
{
  "success": true,
  "message": "Cart cleared successfully"
}
```

---

## 🔐 Authentication

Để sử dụng Cart API, bạn cần:

1. **Đăng ký tài khoản:** `POST /api/v1/auth/register`
2. **Đăng nhập:** `POST /api/v1/auth/login`
3. **Lấy access token** từ response
4. **Thêm token vào header:** `Authorization: Bearer <access_token>`

**Ví dụ đăng nhập:**
```bash
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "customer@example.com",
    "password": "password123"
  }'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "full_name": "Nguyễn Văn A",
      "email": "customer@example.com",
      "role": "customer",
      "customer_id": 5
    }
  },
  "message": "Login successful"
}
```

---

## 📝 Ví Dụ Sử Dụng

### Ví dụ 1: Thêm sản phẩm vào giỏ hàng

```bash
curl -X POST http://localhost:5000/api/v1/cart/items \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "product_id": 5,
    "quantity": 2
  }'
```

### Ví dụ 2: Xem giỏ hàng

```bash
curl -X GET http://localhost:5000/api/v1/cart \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### Ví dụ 3: Cập nhật số lượng

```bash
curl -X PUT http://localhost:5000/api/v1/cart/items/1 \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "quantity": 5
  }'
```

### Ví dụ 4: Xóa sản phẩm

```bash
curl -X DELETE http://localhost:5000/api/v1/cart/items/1 \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### Ví dụ 5: Xóa toàn bộ giỏ hàng

```bash
curl -X DELETE http://localhost:5000/api/v1/cart \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

---

## 🔄 Luồng Hoạt Động

```
1. Khách hàng đăng nhập
   ↓
2. Hệ thống tạo/lấy giỏ hàng cho customer
   ↓
3. Khách hàng thêm sản phẩm vào giỏ
   ↓
4. Hệ thống kiểm tra tồn kho
   ↓
5. Cập nhật giỏ hàng
   ↓
6. Khách hàng có thể:
   - Xem giỏ hàng
   - Cập nhật số lượng
   - Xóa sản phẩm
   - Xóa toàn bộ giỏ
   ↓
7. Tiến hành đặt hàng (checkout)
```

---

## ⚠️ Lưu Ý Quan Trọng

1. **Authentication Required:** Tất cả endpoints đều yêu cầu Bearer token
2. **Customer Only:** Chỉ khách hàng (role: customer) mới có thể sử dụng
3. **Stock Validation:** Hệ thống tự động kiểm tra tồn kho khi thêm/cập nhật
4. **Auto Cart Creation:** Giỏ hàng tự động được tạo khi khách hàng thêm sản phẩm đầu tiên
5. **Soft Delete:** Sản phẩm bị xóa mềm (deleted_at) sẽ không hiển thị trong giỏ hàng

---

## 🐛 Xử Lý Lỗi

### Mã Lỗi Phổ Biến

| Status Code | Ý Nghĩa |
|-------------|---------|
| 200 | Thành công |
| 201 | Tạo mới thành công |
| 400 | Dữ liệu không hợp lệ |
| 401 | Chưa đăng nhập hoặc token không hợp lệ |
| 403 | Không có quyền truy cập |
| 404 | Không tìm thấy tài nguyên |
| 500 | Lỗi server |

### Ví dụ Response Lỗi

```json
{
  "success": false,
  "message": "Product not available or out of stock",
  "errors": [
    {
      "field": "product_id",
      "message": "Product is out of stock"
    }
  ]
}
```

---

## 📚 Tài Liệu Liên Quan

- [API Documentation (Swagger)](http://localhost:5000/api-docs)
- [Authentication Guide](./README.md#authentication)
- [Product API Guide](./README.md#products)
- [Order API Guide](./README.md#orders)

---

## 🆘 Hỗ Trợ

Nếu gặp vấn đề, vui lòng:
1. Kiểm tra logs tại `backend/logs/`
2. Xem Swagger documentation tại `/api-docs`
3. Liên hệ team phát triển

---

**Cập nhật lần cuối:** 08/05/2026
