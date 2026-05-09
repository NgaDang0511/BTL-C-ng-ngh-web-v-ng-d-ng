-- Bổ sung các bảng còn thiếu cho Tiệm Bánh Ngọt Viên
USE tiem_banh_ngot_vien;
GO

-- Bảng thông báo
IF OBJECT_ID(N'dbo.thong_bao', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.thong_bao (
    id INT IDENTITY(1,1) PRIMARY KEY,
    tai_khoan_id INT NOT NULL,
    tieu_de NVARCHAR(200) NOT NULL,
    noi_dung NVARCHAR(MAX) NOT NULL,
    loai NVARCHAR(30) NOT NULL DEFAULT N'info', -- info, success, warning, error
    lien_ket NVARCHAR(500) NULL,
    du_lieu NVARCHAR(MAX) NULL, -- JSON data
    da_doc BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_thong_bao_tai_khoan FOREIGN KEY (tai_khoan_id) REFERENCES dbo.tai_khoan(id) ON DELETE CASCADE
  );
  PRINT N'✓ Đã tạo bảng thong_bao';
END
ELSE
BEGIN
  PRINT N'○ Bảng thong_bao đã tồn tại';
END
GO

-- Bảng nhật ký hoạt động (audit logs)
IF OBJECT_ID(N'dbo.nhat_ky_hoat_dong', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.nhat_ky_hoat_dong (
    id INT IDENTITY(1,1) PRIMARY KEY,
    tai_khoan_id INT NULL,
    hanh_dong NVARCHAR(100) NOT NULL, -- CREATE, UPDATE, DELETE, LOGIN, LOGOUT
    bang NVARCHAR(100) NULL, -- Tên bảng bị tác động
    ban_ghi_id INT NULL, -- ID của bản ghi bị tác động
    du_lieu_cu NVARCHAR(MAX) NULL, -- JSON của dữ liệu cũ
    du_lieu_moi NVARCHAR(MAX) NULL, -- JSON của dữ liệu mới
    ip_address NVARCHAR(50) NULL,
    user_agent NVARCHAR(500) NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_nhat_ky_tai_khoan FOREIGN KEY (tai_khoan_id) REFERENCES dbo.tai_khoan(id)
  );
  PRINT N'✓ Đã tạo bảng nhat_ky_hoat_dong';
END
ELSE
BEGIN
  PRINT N'○ Bảng nhat_ky_hoat_dong đã tồn tại';
END
GO

-- Bảng lịch sử phiên bản sản phẩm
IF OBJECT_ID(N'dbo.lich_su_san_pham', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.lich_su_san_pham (
    id INT IDENTITY(1,1) PRIMARY KEY,
    san_pham_id INT NOT NULL,
    phien_ban INT NOT NULL DEFAULT 1,
    thay_doi NVARCHAR(MAX) NOT NULL, -- JSON của các thay đổi
    nguoi_thay_doi INT NULL,
    created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_lich_su_san_pham FOREIGN KEY (san_pham_id) REFERENCES dbo.san_pham(id) ON DELETE CASCADE,
    CONSTRAINT FK_lich_su_nguoi_thay_doi FOREIGN KEY (nguoi_thay_doi) REFERENCES dbo.tai_khoan(id)
  );
  PRINT N'✓ Đã tạo bảng lich_su_san_pham';
END
ELSE
BEGIN
  PRINT N'○ Bảng lich_su_san_pham đã tồn tại';
END
GO

-- Index để tăng hiệu suất
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_thong_bao_tai_khoan_id')
BEGIN
  CREATE INDEX IX_thong_bao_tai_khoan_id ON dbo.thong_bao(tai_khoan_id);
  PRINT N'✓ Đã tạo index IX_thong_bao_tai_khoan_id';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_nhat_ky_tai_khoan_id')
BEGIN
  CREATE INDEX IX_nhat_ky_tai_khoan_id ON dbo.nhat_ky_hoat_dong(tai_khoan_id);
  PRINT N'✓ Đã tạo index IX_nhat_ky_tai_khoan_id';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_lich_su_san_pham_id')
BEGIN
  CREATE INDEX IX_lich_su_san_pham_id ON dbo.lich_su_san_pham(san_pham_id);
  PRINT N'✓ Đã tạo index IX_lich_su_san_pham_id';
END
GO

PRINT N'';
PRINT N'========================================';
PRINT N'Hoàn tất bổ sung các bảng còn thiếu!';
PRINT N'========================================';
