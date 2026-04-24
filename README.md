# Tiệm Bánh Ngọt Viên

Ứng dụng quản lý tiệm bánh gồm:

- `backend`: Node.js + Express + SQL Server
- `frontend`: React + TypeScript + Vite

---

## Yêu cầu

Cài sẵn:

- Node.js 18+
- SQL Server
- npm

Redis không bắt buộc.

---

## 1. Cấu hình database

Tạo database và dữ liệu mẫu bằng một trong hai cách sau.

### Cách 1: chạy file SQL

Mở SQL Server Management Studio và chạy lần lượt:

```text
backend/sql/init.sql
backend/sql/seed.sql
```

### Cách 2: dùng lệnh migrate/seed

```bash
cd backend
npm run migrate
npm run seed
```

---

## 2. Cấu hình backend

Tạo hoặc chỉnh file `backend/.env`:

```env
PORT=5000
NODE_ENV=development
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=tiem_banh_ngot_vien
DB_USER=sa
DB_PASSWORD=your_password
DB_ENCRYPT=false
JWT_SECRET=super_secret_key
JWT_REFRESH_SECRET=refresh_secret_key
```

Nhớ đổi `DB_USER`, `DB_PASSWORD`, `DB_NAME` cho đúng máy của bạn.

---

## 3. Chạy backend

```bash
cd backend
npm install
npm run dev
```

Sau khi chạy backend:

- API: `http://localhost:5000/api/v1`
- Swagger: `http://localhost:5000/api-docs`

---

## 4. Cấu hình frontend

Tạo hoặc chỉnh file `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

---

## 5. Chạy frontend

Mở terminal mới:

```bash
cd frontend
npm install
npm run dev
```

Frontend chạy tại:

```text
http://localhost:3000
```

---

## Tài khoản mẫu

Nếu đã seed dữ liệu, có thể đăng nhập bằng:

```text
Admin:   admin@tiembanhngot.vn   / Admin@123456
Manager: manager@tiembanhngot.vn / Manager@123456
User:    user@tiembanhngot.vn    / User@123456
```

---

## Kiểm tra nhanh

1. Chạy backend
2. Mở Swagger: `http://localhost:5000/api-docs`
3. Chạy frontend
4. Mở frontend: `http://localhost:3000`
5. Đăng nhập tài khoản admin để quản lý sản phẩm, danh mục, đơn hàng, khách hàng
6. Đăng nhập tài khoản user để test giỏ hàng và đặt hàng

---

## Build frontend

```bash
cd frontend
npm run build
```

File build nằm trong:

```text
frontend/dist
```

---

## Ghi chú

- Backend cần chạy trước frontend.
- Nếu đổi port backend, nhớ cập nhật lại `VITE_API_URL` trong `frontend/.env`.
- Redis không chạy vẫn dùng được các chức năng chính.
