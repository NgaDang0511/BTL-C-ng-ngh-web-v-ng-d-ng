const { getPool } = require('../config/database');
const { successResponse, errorResponse } = require('../utils/response');

const tableExists = async (pool, tableName) => {
  const result = await pool.request()
    .input('tableName', tableName)
    .query(`SELECT 1 AS ok FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = @tableName`);
  return result.recordset.length > 0;
};

const columnExists = async (pool, tableName, columnName) => {
  const result = await pool.request()
    .input('tableName', tableName)
    .input('columnName', columnName)
    .query(`
      SELECT 1 AS ok
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = @tableName AND COLUMN_NAME = @columnName
    `);
  return result.recordset.length > 0;
};

const resolveCustomerId = async (pool, user) => {
  if (user?.customer_id) return user.customer_id;

  if (!(await tableExists(pool, 'customers'))) {
    return null;
  }

  const customerResult = await pool.request()
    .input('email', user.email)
    .query('SELECT TOP 1 id FROM customers WHERE email = @email');

  if (customerResult.recordset.length) {
    return customerResult.recordset[0].id;
  }

  const hasDeletedAt = await columnExists(pool, 'customers', 'deleted_at');
  const hasFullName = await columnExists(pool, 'customers', 'full_name');
  const hasEmail = await columnExists(pool, 'customers', 'email');

  if (!hasFullName || !hasEmail) {
    return null;
  }

  const insertColumns = ['full_name', 'email'];
  const insertValues = ['@full_name', '@email'];
  const request = pool.request()
    .input('full_name', user.full_name || user.email)
    .input('email', user.email);

  if (await columnExists(pool, 'customers', 'phone')) {
    insertColumns.push('phone');
    insertValues.push('@phone');
    request.input('phone', null);
  }

  if (await columnExists(pool, 'customers', 'address')) {
    insertColumns.push('address');
    insertValues.push('@address');
    request.input('address', null);
  }

  const sql = `INSERT INTO customers (${insertColumns.join(', ')}) OUTPUT INSERTED.id VALUES (${insertValues.join(', ')})`;
  const created = await request.query(sql);

  return created.recordset[0]?.id || null;
};

// GET /cart - Lấy giỏ hàng của khách hàng đang login
const getCart = async (req, res) => {
  try {
    const pool = getPool();
    const customerId = await resolveCustomerId(pool, req.user); // Từ token sau khi login

    if (!customerId) {
      return errorResponse(res, 'Customer not found', 404);
    }

    if (!(await tableExists(pool, 'carts')) || !(await tableExists(pool, 'cart_items'))) {
      return errorResponse(res, 'Cart tables are missing in database', 500);
    }

    // Lấy thông tin giỏ hàng
    const cartResult = await pool.request()
      .input('customer_id', customerId)
      .query(`
        SELECT id, customer_id, created_at, updated_at 
        FROM carts 
        WHERE customer_id = @customer_id
      `);

    let cart = cartResult.recordset[0];

    // Nếu chưa có giỏ hàng, tạo mới
    if (!cart) {
      const createResult = await pool.request()
        .input('customer_id', customerId)
        .query(`
          INSERT INTO carts (customer_id, created_at, updated_at)
          OUTPUT INSERTED.*
          VALUES (@customer_id, GETDATE(), GETDATE())
        `);
      cart = createResult.recordset[0];
    }

    // Lấy các items trong giỏ hàng
    const itemsResult = await pool.request()
      .input('cart_id', cart.id)
      .query(`
        SELECT 
          ci.id,
          ci.product_id,
          ci.quantity,
          ci.price,
          ci.created_at,
          p.name as product_name,
          p.sku,
          p.image_url,
          p.stock_qty,
          p.is_active,
          p.sale_price,
          (ci.quantity * ci.price) as subtotal
        FROM cart_items ci
        INNER JOIN products p ON ci.product_id = p.id
        WHERE ci.cart_id = @cart_id AND p.deleted_at IS NULL
        ORDER BY ci.created_at DESC
      `);

    const items = itemsResult.recordset;
    const total = items.reduce((sum, item) => sum + item.subtotal, 0);
    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

    return successResponse(res, {
      cart_id: cart.id,
      items,
      total,
      total_items: totalItems
    });
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// POST /cart/items - Thêm sản phẩm vào giỏ hàng
const addToCart = async (req, res) => {
  try {
    const { product_id, quantity = 1 } = req.body;
    const pool = getPool();
    const customerId = await resolveCustomerId(pool, req.user);

    if (!customerId) {
      return errorResponse(res, 'Customer not found', 404);
    }

    if (!(await tableExists(pool, 'products'))) {
      return errorResponse(res, 'Products table is missing in database', 500);
    }

    // Kiểm tra sản phẩm
    const productResult = await pool.request()
      .input('product_id', product_id)
      .query(`
        SELECT id, name, price, sale_price, stock_qty, is_active 
        FROM products 
        WHERE id = @product_id AND deleted_at IS NULL
      `);

    if (!productResult.recordset.length) {
      return errorResponse(res, 'Product not found', 404);
    }

    const product = productResult.recordset[0];

    if (!product.is_active) {
      return errorResponse(res, 'Product is not available', 400);
    }

    if (product.stock_qty < quantity) {
      return errorResponse(res, `Only ${product.stock_qty} items available`, 400);
    }

    // Lấy hoặc tạo giỏ hàng
    let cartResult = await pool.request()
      .input('customer_id', customerId)
      .query('SELECT id FROM carts WHERE customer_id = @customer_id');

    let cartId;
    if (!cartResult.recordset.length) {
      const createResult = await pool.request()
        .input('customer_id', customerId)
        .query(`
          INSERT INTO carts (customer_id, created_at, updated_at)
          OUTPUT INSERTED.id
          VALUES (@customer_id, GETDATE(), GETDATE())
        `);
      cartId = createResult.recordset[0].id;
    } else {
      cartId = cartResult.recordset[0].id;
    }

    // Kiểm tra xem sản phẩm đã có trong giỏ chưa
    const existingItem = await pool.request()
      .input('cart_id', cartId)
      .input('product_id', product_id)
      .query('SELECT id, quantity FROM cart_items WHERE cart_id = @cart_id AND product_id = @product_id');

    const price = product.sale_price || product.price;

    if (existingItem.recordset.length) {
      // Cập nhật số lượng
      const newQuantity = existingItem.recordset[0].quantity + quantity;
      
      if (product.stock_qty < newQuantity) {
        return errorResponse(res, `Only ${product.stock_qty} items available`, 400);
      }

      await pool.request()
        .input('id', existingItem.recordset[0].id)
        .input('quantity', newQuantity)
        .input('price', price)
        .query('UPDATE cart_items SET quantity = @quantity, price = @price WHERE id = @id');

      return successResponse(res, { message: 'Cart updated successfully' }, 200);
    } else {
      // Thêm mới
      await pool.request()
        .input('cart_id', cartId)
        .input('product_id', product_id)
        .input('quantity', quantity)
        .input('price', price)
        .query(`
          INSERT INTO cart_items (cart_id, product_id, quantity, price, created_at)
          VALUES (@cart_id, @product_id, @quantity, @price, GETDATE())
        `);

      return successResponse(res, { message: 'Product added to cart successfully' }, 201);
    }
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// PUT /cart/items/:id - Cập nhật số lượng sản phẩm trong giỏ
const updateCartItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity } = req.body;
    const pool = getPool();
    const customerId = await resolveCustomerId(pool, req.user);

    if (quantity < 1) {
      return errorResponse(res, 'Quantity must be at least 1', 400);
    }

    // Kiểm tra item có thuộc giỏ hàng của customer không
    const itemResult = await pool.request()
      .input('id', parseInt(id))
      .input('customer_id', customerId)
      .query(`
        SELECT ci.id, ci.product_id, p.stock_qty, p.price, p.sale_price
        FROM cart_items ci
        INNER JOIN carts c ON ci.cart_id = c.id
        INNER JOIN products p ON ci.product_id = p.id
        WHERE ci.id = @id AND c.customer_id = @customer_id AND p.deleted_at IS NULL
      `);

    if (!itemResult.recordset.length) {
      return errorResponse(res, 'Cart item not found', 404);
    }

    const item = itemResult.recordset[0];

    if (item.stock_qty < quantity) {
      return errorResponse(res, `Only ${item.stock_qty} items available`, 400);
    }

    const price = item.sale_price || item.price;

    await pool.request()
      .input('id', parseInt(id))
      .input('quantity', quantity)
      .input('price', price)
      .query('UPDATE cart_items SET quantity = @quantity, price = @price WHERE id = @id');

    return successResponse(res, { message: 'Cart item updated successfully' });
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// DELETE /cart/items/:id - Xóa sản phẩm khỏi giỏ hàng
const removeFromCart = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = getPool();
    const customerId = await resolveCustomerId(pool, req.user);

    // Kiểm tra item có thuộc giỏ hàng của customer không
    const itemResult = await pool.request()
      .input('id', parseInt(id))
      .input('customer_id', customerId)
      .query(`
        SELECT ci.id
        FROM cart_items ci
        INNER JOIN carts c ON ci.cart_id = c.id
        WHERE ci.id = @id AND c.customer_id = @customer_id
      `);

    if (!itemResult.recordset.length) {
      return errorResponse(res, 'Cart item not found', 404);
    }

    await pool.request()
      .input('id', parseInt(id))
      .query('DELETE FROM cart_items WHERE id = @id');

    return successResponse(res, { message: 'Item removed from cart successfully' });
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

// DELETE /cart - Xóa toàn bộ giỏ hàng
const clearCart = async (req, res) => {
  try {
    const pool = getPool();
    const customerId = await resolveCustomerId(pool, req.user);

    const cartResult = await pool.request()
      .input('customer_id', customerId)
      .query('SELECT id FROM carts WHERE customer_id = @customer_id');

    if (cartResult.recordset.length) {
      const cartId = cartResult.recordset[0].id;
      await pool.request()
        .input('cart_id', cartId)
        .query('DELETE FROM cart_items WHERE cart_id = @cart_id');
    }

    return successResponse(res, { message: 'Cart cleared successfully' });
  } catch (err) {
    return errorResponse(res, err.message, 500);
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart
};
