USE tiem_banh_ngot_vien;
GO

DECLARE @AdminId INT = (SELECT TOP 1 id FROM dbo.tai_khoan WHERE email = 'admin@tiembanhngot.vn');
DECLARE @KhachId INT = (SELECT TOP 1 id FROM dbo.tai_khoan WHERE email = 'user@tiembanhngot.vn');

IF NOT EXISTS (SELECT 1 FROM dbo.tai_khoan WHERE email = 'admin@tiembanhngot.vn')
BEGIN
  INSERT INTO dbo.tai_khoan (ho_ten, email, so_dien_thoai, mat_khau_hash, ma_quyen, trang_thai, da_xac_thuc)
  VALUES (N'Quan tri vien', 'admin@tiembanhngot.vn', '0901234567', 'Admin@123456', N'admin', 1, 1);
END

IF NOT EXISTS (SELECT 1 FROM dbo.tai_khoan WHERE email = 'manager@tiembanhngot.vn')
BEGIN
  INSERT INTO dbo.tai_khoan (ho_ten, email, so_dien_thoai, mat_khau_hash, ma_quyen, trang_thai, da_xac_thuc)
  VALUES (N'Quan ly cua hang', 'manager@tiembanhngot.vn', '0912345678', 'Manager@123456', N'quan_ly', 1, 1);
END

IF NOT EXISTS (SELECT 1 FROM dbo.tai_khoan WHERE email = 'user@tiembanhngot.vn')
BEGIN
  INSERT INTO dbo.tai_khoan (ho_ten, email, so_dien_thoai, mat_khau_hash, ma_quyen, trang_thai, da_xac_thuc)
  VALUES (N'Khach hang demo', 'user@tiembanhngot.vn', '0923456789', 'User@123456', N'khach_hang', 1, 1);
END

SET @AdminId = (SELECT TOP 1 id FROM dbo.tai_khoan WHERE email = 'admin@tiembanhngot.vn');

IF NOT EXISTS (SELECT 1 FROM dbo.danh_muc)
BEGIN
  INSERT INTO dbo.danh_muc (ten_danh_muc, slug, mo_ta, trang_thai, created_by)
  VALUES
    (N'Banh kem sinh nhat', 'banh-kem-sinh-nhat', N'Cac loai banh kem cho sinh nhat', 1, @AdminId),
    (N'Banh mousse', 'banh-mousse', N'Banh lanh mat, mem min', 1, @AdminId),
    (N'Banh cupcake', 'banh-cupcake', N'Cupcake trang tri dep mat', 1, @AdminId),
    (N'Banh cookies', 'banh-cookies', N'Banh quy va cookies thong dung', 1, @AdminId);
END

DECLARE @DanhMucBanhKem INT = (SELECT TOP 1 id FROM dbo.danh_muc WHERE slug = 'banh-kem-sinh-nhat');
DECLARE @DanhMucMousse INT = (SELECT TOP 1 id FROM dbo.danh_muc WHERE slug = 'banh-mousse');
DECLARE @DanhMucCupcake INT = (SELECT TOP 1 id FROM dbo.danh_muc WHERE slug = 'banh-cupcake');
DECLARE @DanhMucCookies INT = (SELECT TOP 1 id FROM dbo.danh_muc WHERE slug = 'banh-cookies');

IF NOT EXISTS (SELECT 1 FROM dbo.san_pham)
BEGIN
  INSERT INTO dbo.san_pham (ma_san_pham, ten_san_pham, slug, mo_ta, gia, gia_khuyen_mai, don_vi, so_luong_ton, so_luong_toi_thieu, hinh_anh, danh_muc_id, noi_bat, trang_thai, created_by)
  VALUES
    ('SP001', N'Banh kem dau tay', 'banh-kem-dau-tay', N'Banh kem sinh nhat trang tri dau tay', 350000, NULL, N'cai', 20, 5, N'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3', @DanhMucBanhKem, 1, 1, @AdminId),
    ('SP002', N'Banh kem chocolate', 'banh-kem-chocolate', N'Banh kem chocolate beo ngot', 380000, NULL, N'cai', 18, 5, N'https://images.unsplash.com/photo-1565958011703-44f9829ba187', @DanhMucBanhKem, 1, 1, @AdminId),
    ('SP003', N'Mousse xoai', 'mousse-xoai', N'Ve duoi vi xoai, mat lanh', 65000, NULL, N'cai', 30, 5, N'https://images.unsplash.com/photo-1486427944299-d1955d23e34d', @DanhMucMousse, 1, 1, @AdminId),
    ('SP004', N'Cupcake dau', 'cupcake-dau', N'Cupcake nho gon, trang tri dep', 35000, NULL, N'cai', 40, 10, N'https://images.unsplash.com/photo-1486428268256-c2f7b0e2f0dc', @DanhMucCupcake, 0, 1, @AdminId),
    ('SP005', N'Cookies bo hanh nhan', 'cookies-bo-hanh-nhan', N'Cookies gion ran, thom bo', 15000, NULL, N'cai', 100, 20, N'https://images.unsplash.com/photo-1499636136210-6f4ee915583e', @DanhMucCookies, 0, 1, @AdminId);
END

IF NOT EXISTS (SELECT 1 FROM dbo.gio_hang WHERE tai_khoan_id = @KhachId)
BEGIN
  INSERT INTO dbo.gio_hang (tai_khoan_id) VALUES (@KhachId);
END

DECLARE @GioHangId INT = (SELECT TOP 1 id FROM dbo.gio_hang WHERE tai_khoan_id = @KhachId);
DECLARE @SP1 INT = (SELECT TOP 1 id FROM dbo.san_pham WHERE ma_san_pham = 'SP001');
DECLARE @SP3 INT = (SELECT TOP 1 id FROM dbo.san_pham WHERE ma_san_pham = 'SP003');

IF NOT EXISTS (SELECT 1 FROM dbo.chi_tiet_gio_hang WHERE gio_hang_id = @GioHangId AND san_pham_id = @SP1)
BEGIN
  INSERT INTO dbo.chi_tiet_gio_hang (gio_hang_id, san_pham_id, so_luong, don_gia)
  VALUES (@GioHangId, @SP1, 1, 350000);
END

IF NOT EXISTS (SELECT 1 FROM dbo.chi_tiet_gio_hang WHERE gio_hang_id = @GioHangId AND san_pham_id = @SP3)
BEGIN
  INSERT INTO dbo.chi_tiet_gio_hang (gio_hang_id, san_pham_id, so_luong, don_gia)
  VALUES (@GioHangId, @SP3, 2, 65000);
END

PRINT N'Seed du lieu da hoan tat.';
GO
