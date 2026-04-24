const { getPool } = require('../config/database');
const { successResponse, errorResponse, getPaginationParams, getSortParams } = require('../utils/response');
const { logAudit } = require('../middleware/auditLog');
const { addEmailJob } = require('../services/jobQueue');

const generateOrderCode = () => {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  const rand = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
  return `ORD${ymd}${rand}`;
};

const ALLOWED_SORT = ['id', 'order_code', 'total_amount', 'created_at', 'status'];

// GET /orders
const getOrders = async (req, res) => {
  const { page, limit, offset } = getPaginationParams(req.query);
  const { sortField, sortDir } = getSortParams(req.query, ALLOWED_SORT, 'created_at', 'DESC');
  const { search, status, payment_status, customer_id, from_date, to_date, assigned_to } = req.query;
  const pool = getPool();

  let where = 'WHERE o.deleted_at IS NULL';
  const r = pool.request();
  if (search) { where += ' AND (o.order_code LIKE @search OR o.customer_name LIKE @search OR o.customer_phone LIKE @search)'; r.input('search', `%${search}%`); }
  if (status) { where += ' AND o.status = @status'; r.input('status', status); }
  if (payment_status) { where += ' AND o.payment_status = @payment_status'; r.input('payment_status', payment_status); }
  if (customer_id) { where += ' AND o.customer_id = @customer_id'; r.input('customer_id', parseInt(customer_id)); }
  if (from_date) { where += ' AND o.created_at >= @from_date'; r.input('from_date', new Date(from_date)); }
  if (to_date) { where += ' AND o.created_at <= @to_date'; r.input('to_date', new Date(to_date)); }
  if (assigned_to) { where += ' AND o.assigned_to = @assigned_to'; r.input('assigned_to', parseInt(assigned_to)); }

  // Non-admin/manager can only see own orders
  if (req.user.role === 'user') {
    where += ' AND o.created_by = @user_id';
    r.input('user_id', req.user.id);
  }

  const countResult = await r.query(`SELECT COUNT(*) as total FROM orders o ${where}`);
  const total = countResult.recordset[0].total;

  const r2 = pool.request();
  if (search) r2.input('search', `%${search}%`);
  if (status) r2.input('status', status);
  if (payment_status) r2.input('payment_status', payment_status);
  if (customer_id) r2.input('customer_id', parseInt(customer_id));
  if (from_date) r2.input('from_date', new Date(from_date));
  if (to_date) r2.input('to_date', new Date(to_date));
  if (assigned_to) r2.input('assigned_to', parseInt(assigned_to));
  if (req.user.role === 'user') r2.input('user_id', req.user.id);
  r2.input('offset', offset).input('limit', limit);

  const dataResult = await r2.query(`
    SELECT o.*,
      u.full_name as created_by_name,
      a.full_name as assigned_to_name,
      (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as item_count
    FROM orders o
    LEFT JOIN users u ON o.created_by = u.id
    LEFT JOIN users a ON o.assigned_to = a.id
    ${where}
    ORDER BY o.${sortField} ${sortDir}
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  return res.json({
    success: true, message: 'Success', data: dataResult.recordset,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) }
  });
};

// GET /orders/:id
const getOrderById = async (req, res) => {
  const pool = getPool();
  const id = parseInt(req.params.id);

  const orderResult = await pool.request().input('id', id)
    .query(`
      SELECT o.*, u.full_name as created_by_name, a.full_name as assigned_to_name,
        c.full_name as customer_full_name, c.email as customer_email
      FROM orders o
      LEFT JOIN users u ON o.created_by = u.id
      LEFT JOIN users a ON o.assigned_to = a.id
      LEFT JOIN customers c ON o.customer_id = c.id
      WHERE o.id = @id AND o.deleted_at IS NULL
    `);
  if (!orderResult.recordset.length) return errorResponse(res, 'Order not found', 404);

  const order = orderResult.recordset[0];
  if (req.user.role === 'user' && order.created_by !== req.user.id) {
    return errorResponse(res, 'Access denied', 403);
  }

  const itemsResult = await pool.request().input('order_id', id)
    .query(`
      SELECT oi.*, p.image_url as product_image
      FROM order_items oi
      LEFT JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = @order_id
    `);

  return successResponse(res, { ...order, items: itemsResult.recordset });
};

// POST /orders
const createOrder = async (req, res) => {
  const { customer_id, customer_name, customer_phone, customer_address,
    items, payment_method, discount_code, shipping_fee, notes, delivery_date } = req.body;
  const pool = getPool();

  if (!items || !items.length) return errorResponse(res, 'Order must have at least one item', 400);

  // Validate & calculate items
  let subtotal = 0;
  const processedItems = [];
  for (const item of items) {
    const prodResult = await pool.request().input('id', item.product_id)
      .query('SELECT id, name, sku, price, sale_price, stock_qty, is_active FROM products WHERE id = @id AND deleted_at IS NULL');
    if (!prodResult.recordset.length) return errorResponse(res, `Product ${item.product_id} not found`, 404);
    const prod = prodResult.recordset[0];
    if (!prod.is_active) return errorResponse(res, `Product ${prod.name} is not available`, 400);
    if (prod.stock_qty < item.quantity) return errorResponse(res, `Insufficient stock for ${prod.name}`, 400);
    const unit_price = prod.sale_price || prod.price;
    const itemSubtotal = unit_price * item.quantity;
    subtotal += itemSubtotal;
    processedItems.push({ ...item, product_name: prod.name, product_sku: prod.sku, unit_price, subtotal: itemSubtotal });
  }

  // Apply discount
  let discount_amount = 0;
  if (discount_code) {
    const disc = await pool.request().input('code', discount_code)
      .query(`SELECT * FROM discounts WHERE code = @code AND is_active = 1 AND deleted_at IS NULL
              AND (max_uses IS NULL OR used_count < max_uses)
              AND (starts_at IS NULL OR starts_at <= GETDATE())
              AND (expires_at IS NULL OR expires_at >= GETDATE())`);
    if (disc.recordset.length) {
      const d = disc.recordset[0];
      if (subtotal >= d.min_order) {
        discount_amount = d.type === 'percent' ? subtotal * d.value / 100 : d.value;
        await pool.request().input('code', discount_code)
          .query('UPDATE discounts SET used_count = used_count + 1 WHERE code = @code');
      }
    }
  }

  const fee = parseFloat(shipping_fee) || 0;
  const total_amount = subtotal - discount_amount + fee;
  const order_code = generateOrderCode();

  // Insert order
  const orderResult = await pool.request()
    .input('order_code', order_code)
    .input('customer_id', customer_id || null)
    .input('customer_name', customer_name || null)
    .input('customer_phone', customer_phone || null)
    .input('customer_address', customer_address || null)
    .input('payment_method', payment_method || 'cash')
    .input('subtotal', subtotal).input('discount_amount', discount_amount)
    .input('discount_code', discount_code || null).input('shipping_fee', fee)
    .input('total_amount', total_amount).input('notes', notes || null)
    .input('delivery_date', delivery_date ? new Date(delivery_date) : null)
    .input('created_by', req.user.id)
    .query(`
      INSERT INTO orders (order_code, customer_id, customer_name, customer_phone, customer_address,
        payment_method, subtotal, discount_amount, discount_code, shipping_fee, total_amount,
        notes, delivery_date, created_by)
      OUTPUT INSERTED.*
      VALUES (@order_code, @customer_id, @customer_name, @customer_phone, @customer_address,
        @payment_method, @subtotal, @discount_amount, @discount_code, @shipping_fee, @total_amount,
        @notes, @delivery_date, @created_by)
    `);

  const order = orderResult.recordset[0];

  // Insert order items & update stock
  for (const item of processedItems) {
    await pool.request()
      .input('order_id', order.id).input('product_id', item.product_id)
      .input('product_name', item.product_name).input('product_sku', item.product_sku)
      .input('unit_price', item.unit_price).input('quantity', item.quantity)
      .input('discount', item.discount || 0).input('subtotal', item.subtotal)
      .input('notes', item.notes || null)
      .query(`INSERT INTO order_items (order_id, product_id, product_name, product_sku, unit_price, quantity, discount, subtotal, notes)
              VALUES (@order_id, @product_id, @product_name, @product_sku, @unit_price, @quantity, @discount, @subtotal, @notes)`);

    await pool.request().input('id', item.product_id).input('qty', item.quantity)
      .query('UPDATE products SET stock_qty = stock_qty - @qty WHERE id = @id');
  }

  // Update customer stats
  if (customer_id) {
    const loyaltyPoints = Math.floor(total_amount / 10000);
    await pool.request()
      .input('id', customer_id)
      .input('amount', total_amount)
      .input('points', loyaltyPoints)
      .query('UPDATE customers SET total_spent = total_spent + @amount, loyalty_points = loyalty_points + @points WHERE id = @id');
  }

  // Send confirmation email
  try {
    const userResult = await pool.request().input('id', req.user.id)
      .query('SELECT email, full_name FROM users WHERE id = @id');
    if (userResult.recordset.length) {
      await addEmailJob('order-confirm-email', { user: userResult.recordset[0], order });
    }
  } catch { /* non-fatal */ }

  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'CREATE', entity: 'order', entityId: order.id, newData: order, req });
  return successResponse(res, { ...order, items: processedItems }, 'Order created', 201);
};

// PATCH /orders/:id/status
const updateOrderStatus = async (req, res) => {
  const id = parseInt(req.params.id);
  const { status, cancelled_reason, assigned_to } = req.body;
  const pool = getPool();

  const existing = await pool.request().input('id', id)
    .query('SELECT * FROM orders WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Order not found', 404);

  const old = existing.recordset[0];
  const validTransitions = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['processing', 'cancelled'],
    processing: ['ready', 'cancelled'],
    ready: ['delivering', 'completed'],
    delivering: ['completed', 'cancelled'],
    completed: ['refunded'],
    cancelled: [],
    refunded: [],
  };

  if (!validTransitions[old.status]?.includes(status)) {
    return errorResponse(res, `Cannot transition from ${old.status} to ${status}`, 400);
  }

  // Restore stock on cancellation
  if (status === 'cancelled') {
    const items = await pool.request().input('order_id', id)
      .query('SELECT product_id, quantity FROM order_items WHERE order_id = @order_id');
    for (const item of items.recordset) {
      await pool.request().input('id', item.product_id).input('qty', item.quantity)
        .query('UPDATE products SET stock_qty = stock_qty + @qty WHERE id = @id');
    }
  }

  await pool.request()
    .input('id', id).input('status', status)
    .input('cancelled_reason', cancelled_reason || null)
    .input('assigned_to', assigned_to || old.assigned_to)
    .query(`UPDATE orders SET status=@status, cancelled_reason=@cancelled_reason, assigned_to=@assigned_to, updated_at=GETDATE() WHERE id=@id`);

  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'UPDATE_STATUS', entity: 'order', entityId: id, oldData: { status: old.status }, newData: { status }, req });
  return successResponse(res, { id, status }, 'Order status updated');
};

// PATCH /orders/:id/payment
const updatePaymentStatus = async (req, res) => {
  const id = parseInt(req.params.id);
  const { payment_status } = req.body;
  const pool = getPool();

  const existing = await pool.request().input('id', id)
    .query('SELECT id, payment_status FROM orders WHERE id=@id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Order not found', 404);

  await pool.request().input('id', id).input('payment_status', payment_status)
    .query('UPDATE orders SET payment_status=@payment_status, updated_at=GETDATE() WHERE id=@id AND deleted_at IS NULL');

  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'UPDATE_PAYMENT', entity: 'order', entityId: id, oldData: existing.recordset[0], newData: { payment_status }, req });
  return successResponse(res, { id, payment_status }, 'Payment status updated');
};

// DELETE /orders/:id (soft delete - admin only)
const deleteOrder = async (req, res) => {
  const id = parseInt(req.params.id);
  const pool = getPool();
  const existing = await pool.request().input('id', id)
    .query('SELECT id FROM orders WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Order not found', 404);
  await pool.request().input('id', id)
    .query('UPDATE orders SET deleted_at = GETDATE() WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'DELETE', entity: 'order', entityId: id, req });
  return successResponse(res, null, 'Order deleted');
};

module.exports = { getOrders, getOrderById, createOrder, updateOrderStatus, updatePaymentStatus, deleteOrder };
