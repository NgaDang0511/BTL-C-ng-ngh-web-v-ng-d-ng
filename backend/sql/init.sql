-- Tiệm Bánh Ngọt Viên - SQL Server schema
-- Tên bảng dùng tiếng Việt không dấu để dễ chỉnh sửa.

IF DB_ID(N'tiem_banh_ngot_vien') IS NULL
BEGIN
  CREATE DATABASE tiem_banh_ngot_vien;
END
GO

USE tiem_banh_ngot_vien;
GO

IF OBJECT_ID(N'dbo.quyen', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.quyen (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ma_quyen NVARCHAR(30) NOT NULL UNIQUE,
    ten_quyen NVARCHAR(100) NOT NULL,
    mo_ta NVARCHAR(255) NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE()
  );
END
GO

IF OBJECT_ID(N'dbo.tai_khoan', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.tai_khoan (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ho_ten NVARCHAR(100) NOT NULL,
    email NVARCHAR(150) NOT NULL UNIQUE,
    so_dien_thoai NVARCHAR(20) NULL,
    mat_khau_hash NVARCHAR(255) NOT NULL,
    anh_dai_dien NVARCHAR(500) NULL,
    dia_chi NVARCHAR(500) NULL,
    ma_quyen NVARCHAR(30) NOT NULL DEFAULT N'khach_hang',
    trang_thai BIT NOT NULL DEFAULT 1,
    da_xac_thuc BIT NOT NULL DEFAULT 0,
    token_dang_nhap NVARCHAR(500) NULL,
    token_xac_thuc_email NVARCHAR(255) NULL,
    token_quen_mat_khau NVARCHAR(255) NULL,
    han_quen_mat_khau DATETIME2 NULL,
    lan_dang_nhap_cuoi DATETIME2 NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_tai_khoan_quyen FOREIGN KEY (ma_quyen) REFERENCES dbo.quyen(ma_quyen)
  );
END
GO

IF OBJECT_ID(N'dbo.danh_muc', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.danh_muc (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ten_danh_muc NVARCHAR(120) NOT NULL,
    slug NVARCHAR(150) NOT NULL UNIQUE,
    mo_ta NVARCHAR(500) NULL,
    hinh_anh NVARCHAR(500) NULL,
    thu_tu INT NOT NULL DEFAULT 0,
    trang_thai BIT NOT NULL DEFAULT 1,
    created_by INT NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_danh_muc_created_by FOREIGN KEY (created_by) REFERENCES dbo.tai_khoan(id)
  );
END
GO

IF OBJECT_ID(N'dbo.san_pham', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.san_pham (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ma_san_pham NVARCHAR(50) NOT NULL UNIQUE,
    ten_san_pham NVARCHAR(200) NOT NULL,
    slug NVARCHAR(220) NOT NULL UNIQUE,
    mo_ta NVARCHAR(MAX) NULL,
    gia DECIMAL(12,2) NOT NULL,
    gia_khuyen_mai DECIMAL(12,2) NULL,
    don_vi NVARCHAR(30) NOT NULL DEFAULT N'cai',
    so_luong_ton INT NOT NULL DEFAULT 0,
    so_luong_toi_thieu INT NOT NULL DEFAULT 5,
    hinh_anh NVARCHAR(500) NULL,
    hinh_anh_phu NVARCHAR(MAX) NULL,
    danh_muc_id INT NOT NULL,
    noi_bat BIT NOT NULL DEFAULT 0,
    trang_thai BIT NOT NULL DEFAULT 1,
    can_nang DECIMAL(8,3) NULL,
    thanh_phan NVARCHAR(MAX) NULL,
    canh_bao_di_ung NVARCHAR(500) NULL,
    han_su_dung_ngay INT NULL,
    created_by INT NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_san_pham_danh_muc FOREIGN KEY (danh_muc_id) REFERENCES dbo.danh_muc(id),
    CONSTRAINT FK_san_pham_created_by FOREIGN KEY (created_by) REFERENCES dbo.tai_khoan(id)
  );
END
GO

IF OBJECT_ID(N'dbo.gio_hang', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.gio_hang (
    id INT IDENTITY(1,1) PRIMARY KEY,
    tai_khoan_id INT NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_gio_hang_tai_khoan FOREIGN KEY (tai_khoan_id) REFERENCES dbo.tai_khoan(id)
  );
END
GO

IF OBJECT_ID(N'dbo.chi_tiet_gio_hang', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.chi_tiet_gio_hang (
    id INT IDENTITY(1,1) PRIMARY KEY,
    gio_hang_id INT NOT NULL,
    san_pham_id INT NOT NULL,
    so_luong INT NOT NULL DEFAULT 1,
    don_gia DECIMAL(12,2) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_ctgh_gio_hang FOREIGN KEY (gio_hang_id) REFERENCES dbo.gio_hang(id) ON DELETE CASCADE,
    CONSTRAINT FK_ctgh_san_pham FOREIGN KEY (san_pham_id) REFERENCES dbo.san_pham(id)
  );
END
GO

IF OBJECT_ID(N'dbo.khuyen_mai', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.khuyen_mai (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ma_khuyen_mai NVARCHAR(30) NOT NULL UNIQUE,
    ten_khuyen_mai NVARCHAR(150) NOT NULL,
    loai_khuyen_mai NVARCHAR(20) NOT NULL,
    gia_tri DECIMAL(12,2) NOT NULL,
    gia_tri_toi_thieu DECIMAL(12,2) NOT NULL DEFAULT 0,
    so_lan_dung_toi_da INT NULL,
    so_lan_da_dung INT NOT NULL DEFAULT 0,
    bat_dau DATETIME2 NULL,
    ket_thuc DATETIME2 NULL,
    trang_thai BIT NOT NULL DEFAULT 1,
    created_by INT NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_khuyen_mai_created_by FOREIGN KEY (created_by) REFERENCES dbo.tai_khoan(id)
  );
END
GO

IF OBJECT_ID(N'dbo.don_hang', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.don_hang (
    id INT IDENTITY(1,1) PRIMARY KEY,
    ma_don_hang NVARCHAR(30) NOT NULL UNIQUE,
    tai_khoan_id INT NOT NULL,
    ho_ten_nguoi_nhan NVARCHAR(100) NOT NULL,
    so_dien_thoai_nguoi_nhan NVARCHAR(20) NOT NULL,
    dia_chi_giao_hang NVARCHAR(500) NOT NULL,
    trang_thai NVARCHAR(30) NOT NULL DEFAULT N'cho_xu_ly',
    phuong_thuc_thanh_toan NVARCHAR(30) NOT NULL DEFAULT N'tien_mat',
    trang_thai_thanh_toan NVARCHAR(20) NOT NULL DEFAULT N'chua_thanh_toan',
    tam_tinh DECIMAL(15,2) NOT NULL DEFAULT 0,
    giam_gia DECIMAL(15,2) NOT NULL DEFAULT 0,
    phi_van_chuyen DECIMAL(15,2) NOT NULL DEFAULT 0,
    thue DECIMAL(15,2) NOT NULL DEFAULT 0,
    tong_tien DECIMAL(15,2) NOT NULL DEFAULT 0,
    ghi_chu NVARCHAR(MAX) NULL,
    ngay_giao_du_kien DATETIME2 NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_don_hang_tai_khoan FOREIGN KEY (tai_khoan_id) REFERENCES dbo.tai_khoan(id)
  );
END
GO

IF OBJECT_ID(N'dbo.chi_tiet_don_hang', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.chi_tiet_don_hang (
    id INT IDENTITY(1,1) PRIMARY KEY,
    don_hang_id INT NOT NULL,
    san_pham_id INT NULL,
    ten_san_pham NVARCHAR(200) NOT NULL,
    ma_san_pham NVARCHAR(50) NULL,
    don_gia DECIMAL(12,2) NOT NULL,
    so_luong INT NOT NULL,
    giam_gia DECIMAL(12,2) NOT NULL DEFAULT 0,
    thanh_tien DECIMAL(15,2) NOT NULL,
    ghi_chu NVARCHAR(300) NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_ctdh_don_hang FOREIGN KEY (don_hang_id) REFERENCES dbo.don_hang(id) ON DELETE CASCADE,
    CONSTRAINT FK_ctdh_san_pham FOREIGN KEY (san_pham_id) REFERENCES dbo.san_pham(id)
  );
END
GO

IF OBJECT_ID(N'dbo.phan_hoi', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.phan_hoi (
    id INT IDENTITY(1,1) PRIMARY KEY,
    san_pham_id INT NOT NULL,
    tai_khoan_id INT NOT NULL,
    don_hang_id INT NULL,
    danh_gia INT NOT NULL CHECK (danh_gia BETWEEN 1 AND 5),
    binh_luan NVARCHAR(MAX) NULL,
    da_duyet BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_phan_hoi_san_pham FOREIGN KEY (san_pham_id) REFERENCES dbo.san_pham(id),
    CONSTRAINT FK_phan_hoi_tai_khoan FOREIGN KEY (tai_khoan_id) REFERENCES dbo.tai_khoan(id),
    CONSTRAINT FK_phan_hoi_don_hang FOREIGN KEY (don_hang_id) REFERENCES dbo.don_hang(id)
  );
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.quyen)
BEGIN
  INSERT INTO dbo.quyen (ma_quyen, ten_quyen, mo_ta)
  VALUES
    (N'admin', N'Quản trị viên', N'Toàn quyền quản lý hệ thống'),
    (N'quan_ly', N'Quản lý', N'Quản lý sản phẩm, khách hàng, đơn hàng'),
    (N'khach_hang', N'Khách hàng', N'Xem sản phẩm, giỏ hàng và đặt hàng');
END
GO

PRINT N'Khoi tao SQL Server hoan tat.';
