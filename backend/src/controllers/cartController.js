const { getPool } = require('../config/database');
const { successResponse, errorResponse } = require('../utils/response');

const getOrCreateCart = async (userId) => {
  const pool = getPool();
  const existing = await pool.request()
    .input('user_id', userId)
    .query('SELECT TOP 1 * FROM gio_hang WHERE tai_khoan_id = @user_id ORDER BY id DESC');

  if (existing.recordset.length) {
    return existing.recordset[0];
  }

  const created = await pool.request()
    .input('user_id', userId)
    .query(`
      INSERT INTO gio_hang (tai_khoan_id)
      OUTPUT INSERTED.*
      VALUES (@user_id)
    `);

  return created.recordset[0];
};

const mapCart = async (cartId) => {
  const pool = getPool();
  const cartResult = await pool.request()
    .input('cart_id', cartId)
    .query('SELECT * FROM gio_hang WHERE id = @cart_id');

  if (!cartResult.recordset.length) {
    return null;
  }

  const itemsResult = await pool.request()
    .input('cart_id', cartId)
    .query(`
      SELECT ct.id, ct.gio_hang_id, ct.san_pham_id, ct.so_luong, ct.don_gia, ct.created_at, ct.updated_at,
             sp.ten_san_pham, sp.ma_san_pham, sp.slug, sp.hinh_anh, sp.so_luong_ton, sp.trang_thai,
             (ct.so_luong * ct.don_gia) AS thanh_tien
      FROM chi_tiet_gio_hang ct
      INNER JOIN san_pham sp ON sp.id = ct.san_pham_id
      WHERE ct.gio_hang_id = @cart_id
      ORDER BY ct.id DESC
    `);

  const items = itemsResult.recordset;
  const tong_so_luong = items.reduce((sum, item) => sum + item.so_luong, 0);
  const tam_tinh = items.reduce((sum, item) => sum + Number(item.thanh_tien), 0);

  return {
    ...cartResult.recordset[0],
    items,
    tong_so_luong,
    tam_tinh,
  };
};

const getMyCart = async (req, res) => {
  const cart = await getOrCreateCart(req.user.id);
  const data = await mapCart(cart.id);
  return successResponse(res, data);
};

const addToCart = async (req, res) => {
  const { san_pham_id, so_luong } = req.body;
  const quantity = parseInt(so_luong, 10) || 1;
  if (quantity <= 0) {
    return errorResponse(res, 'So luong phai lon hon 0', 400);
  }

  const pool = getPool();
  const productResult = await pool.request()
    .input('product_id', san_pham_id)
    .query(`
      SELECT id, ten_san_pham, gia, gia_khuyen_mai, so_luong_ton, trang_thai
      FROM san_pham
      WHERE id = @product_id
    `);

  if (!productResult.recordset.length) {
    return errorResponse(res, 'San pham khong ton tai', 404);
  }

  const product = productResult.recordset[0];
  if (!product.trang_thai) {
    return errorResponse(res, 'San pham dang tam ngung kinh doanh', 400);
  }
  if (product.so_luong_ton < quantity) {
    return errorResponse(res, 'So luong ton kho khong du', 400);
  }

  const cart = await getOrCreateCart(req.user.id);
  const existingItem = await pool.request()
    .input('cart_id', cart.id)
    .input('product_id', san_pham_id)
    .query('SELECT TOP 1 * FROM chi_tiet_gio_hang WHERE gio_hang_id = @cart_id AND san_pham_id = @product_id');

  const unitPrice = Number(product.gia_khuyen_mai || product.gia);

  if (existingItem.recordset.length) {
    const oldItem = existingItem.recordset[0];
    const newQuantity = oldItem.so_luong + quantity;
    if (product.so_luong_ton < newQuantity) {
      return errorResponse(res, 'Tong so luong vuot qua ton kho hien tai', 400);
    }

    await pool.request()
      .input('id', oldItem.id)
      .input('so_luong', newQuantity)
      .input('don_gia', unitPrice)
      .query(`
        UPDATE chi_tiet_gio_hang
        SET so_luong = @so_luong, don_gia = @don_gia, updated_at = GETDATE()
        WHERE id = @id
      `);
  } else {
    await pool.request()
      .input('cart_id', cart.id)
      .input('product_id', san_pham_id)
      .input('so_luong', quantity)
      .input('don_gia', unitPrice)
      .query(`
        INSERT INTO chi_tiet_gio_hang (gio_hang_id, san_pham_id, so_luong, don_gia)
        VALUES (@cart_id, @product_id, @so_luong, @don_gia)
      `);
  }

  await pool.request()
    .input('cart_id', cart.id)
    .query('UPDATE gio_hang SET updated_at = GETDATE() WHERE id = @cart_id');

  const data = await mapCart(cart.id);
  return successResponse(res, data, 'Them vao gio hang thanh cong', 201);
};

const updateCartItem = async (req, res) => {
  const itemId = parseInt(req.params.itemId, 10);
  const quantity = parseInt(req.body.so_luong, 10);
  if (!quantity || quantity <= 0) {
    return errorResponse(res, 'So luong phai lon hon 0', 400);
  }

  const pool = getPool();
  const itemResult = await pool.request()
    .input('item_id', itemId)
    .input('user_id', req.user.id)
    .query(`
      SELECT TOP 1 ct.*, gh.id AS cart_id, sp.so_luong_ton
      FROM chi_tiet_gio_hang ct
      INNER JOIN gio_hang gh ON gh.id = ct.gio_hang_id
      INNER JOIN san_pham sp ON sp.id = ct.san_pham_id
      WHERE ct.id = @item_id AND gh.tai_khoan_id = @user_id
    `);

  if (!itemResult.recordset.length) {
    return errorResponse(res, 'Khong tim thay san pham trong gio hang', 404);
  }

  const item = itemResult.recordset[0];
  if (item.so_luong_ton < quantity) {
    return errorResponse(res, 'So luong ton kho khong du', 400);
  }

  await pool.request()
    .input('item_id', itemId)
    .input('so_luong', quantity)
    .query('UPDATE chi_tiet_gio_hang SET so_luong = @so_luong, updated_at = GETDATE() WHERE id = @item_id');

  await pool.request()
    .input('cart_id', item.cart_id)
    .query('UPDATE gio_hang SET updated_at = GETDATE() WHERE id = @cart_id');

  const data = await mapCart(item.cart_id);
  return successResponse(res, data, 'Cap nhat gio hang thanh cong');
};

const removeCartItem = async (req, res) => {
  const itemId = parseInt(req.params.itemId, 10);
  const pool = getPool();
  const itemResult = await pool.request()
    .input('item_id', itemId)
    .input('user_id', req.user.id)
    .query(`
      SELECT TOP 1 ct.id, gh.id AS cart_id
      FROM chi_tiet_gio_hang ct
      INNER JOIN gio_hang gh ON gh.id = ct.gio_hang_id
      WHERE ct.id = @item_id AND gh.tai_khoan_id = @user_id
    `);

  if (!itemResult.recordset.length) {
    return errorResponse(res, 'Khong tim thay san pham trong gio hang', 404);
  }

  const item = itemResult.recordset[0];
  await pool.request().input('item_id', itemId).query('DELETE FROM chi_tiet_gio_hang WHERE id = @item_id');
  await pool.request().input('cart_id', item.cart_id).query('UPDATE gio_hang SET updated_at = GETDATE() WHERE id = @cart_id');

  const data = await mapCart(item.cart_id);
  return successResponse(res, data, 'Xoa san pham khoi gio hang thanh cong');
};

const clearCart = async (req, res) => {
  const cart = await getOrCreateCart(req.user.id);
  const pool = getPool();
  await pool.request().input('cart_id', cart.id).query('DELETE FROM chi_tiet_gio_hang WHERE gio_hang_id = @cart_id');
  await pool.request().input('cart_id', cart.id).query('UPDATE gio_hang SET updated_at = GETDATE() WHERE id = @cart_id');

  const data = await mapCart(cart.id);
  return successResponse(res, data, 'Da xoa toan bo gio hang');
};

module.exports = {
  getMyCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
};
