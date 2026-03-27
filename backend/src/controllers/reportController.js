const { getPool } = require('../config/database');
const { successResponse } = require('../utils/response');
const { cache } = require('../config/redis');

// GET /reports/dashboard
const getDashboard = async (req, res) => {
  const cacheKey = 'report:dashboard';
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const pool = getPool();

  const [revenue, orders, products, customers, recentOrders, topProducts, revenueByMonth] = await Promise.all([
    pool.request().query(`
      SELECT
        SUM(CASE WHEN status='completed' THEN total_amount ELSE 0 END) as total_revenue,
        SUM(CASE WHEN status='completed' AND CAST(created_at AS DATE) = CAST(GETDATE() AS DATE) THEN total_amount ELSE 0 END) as today_revenue,
        SUM(CASE WHEN status='completed' AND created_at >= DATEADD(MONTH,-1,GETDATE()) THEN total_amount ELSE 0 END) as month_revenue
      FROM orders WHERE deleted_at IS NULL
    `),
    pool.request().query(`
      SELECT
        COUNT(*) as total_orders,
        SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) as pending_orders,
        SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed_orders,
        SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
        SUM(CASE WHEN CAST(created_at AS DATE) = CAST(GETDATE() AS DATE) THEN 1 ELSE 0 END) as today_orders
      FROM orders WHERE deleted_at IS NULL
    `),
    pool.request().query(`
      SELECT
        COUNT(*) as total_products,
        SUM(CASE WHEN stock_qty <= min_stock THEN 1 ELSE 0 END) as low_stock_products,
        SUM(CASE WHEN stock_qty = 0 THEN 1 ELSE 0 END) as out_of_stock
      FROM products WHERE deleted_at IS NULL AND is_active = 1
    `),
    pool.request().query(`
      SELECT COUNT(*) as total_customers,
        SUM(CASE WHEN created_at >= DATEADD(MONTH,-1,GETDATE()) THEN 1 ELSE 0 END) as new_this_month
      FROM customers WHERE deleted_at IS NULL
    `),
    pool.request().query(`
      SELECT TOP 10 o.id, o.order_code, o.customer_name, o.total_amount, o.status, o.created_at
      FROM orders o WHERE o.deleted_at IS NULL ORDER BY o.created_at DESC
    `),
    pool.request().query(`
      SELECT TOP 5 p.id, p.name, p.sku, p.image_url,
        SUM(oi.quantity) as total_sold,
        SUM(oi.subtotal) as total_revenue
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'completed' AND o.deleted_at IS NULL
      GROUP BY p.id, p.name, p.sku, p.image_url
      ORDER BY total_sold DESC
    `),
    pool.request().query(`
      SELECT
        FORMAT(created_at, 'yyyy-MM') as month,
        COUNT(*) as order_count,
        SUM(CASE WHEN status='completed' THEN total_amount ELSE 0 END) as revenue
      FROM orders WHERE deleted_at IS NULL AND created_at >= DATEADD(MONTH,-11,GETDATE())
      GROUP BY FORMAT(created_at, 'yyyy-MM')
      ORDER BY month ASC
    `),
  ]);

  const data = {
    revenue: revenue.recordset[0],
    orders: orders.recordset[0],
    products: products.recordset[0],
    customers: customers.recordset[0],
    recentOrders: recentOrders.recordset,
    topProducts: topProducts.recordset,
    revenueByMonth: revenueByMonth.recordset,
  };

  const response = { success: true, message: 'Dashboard data', data };
  await cache.set(cacheKey, response, 300);
  return res.json(response);
};

// GET /reports/revenue
const getRevenueReport = async (req, res) => {
  const { from_date, to_date, group_by = 'day' } = req.query;
  const pool = getPool();
  const r = pool.request();

  let where = 'WHERE o.status = \'completed\' AND o.deleted_at IS NULL';
  if (from_date) { where += ' AND o.created_at >= @from_date'; r.input('from_date', new Date(from_date)); }
  if (to_date) { where += ' AND o.created_at <= @to_date'; r.input('to_date', new Date(to_date)); }

  const groupFormat = group_by === 'month' ? "'yyyy-MM'" : group_by === 'year' ? "'yyyy'" : "'yyyy-MM-dd'";

  const result = await r.query(`
    SELECT
      FORMAT(o.created_at, ${groupFormat}) as period,
      COUNT(*) as order_count,
      SUM(o.total_amount) as revenue,
      SUM(o.discount_amount) as total_discount,
      AVG(o.total_amount) as avg_order_value
    FROM orders o ${where}
    GROUP BY FORMAT(o.created_at, ${groupFormat})
    ORDER BY period ASC
  `);

  return successResponse(res, result.recordset);
};

// GET /reports/products
const getProductReport = async (req, res) => {
  const { from_date, to_date, category_id, limit: lim = 20 } = req.query;
  const pool = getPool();
  const r = pool.request();

  let where = 'WHERE o.status = \'completed\' AND o.deleted_at IS NULL';
  if (from_date) { where += ' AND o.created_at >= @from_date'; r.input('from_date', new Date(from_date)); }
  if (to_date) { where += ' AND o.created_at <= @to_date'; r.input('to_date', new Date(to_date)); }
  if (category_id) { where += ' AND p.category_id = @category_id'; r.input('category_id', parseInt(category_id)); }
  r.input('limit', parseInt(lim));

  const result = await r.query(`
    SELECT TOP (@limit)
      p.id, p.name, p.sku, c.name as category_name, p.price, p.image_url,
      SUM(oi.quantity) as total_sold,
      SUM(oi.subtotal) as total_revenue,
      AVG(oi.unit_price) as avg_price,
      p.stock_qty as current_stock
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    LEFT JOIN categories c ON p.category_id = c.id
    JOIN orders o ON oi.order_id = o.id
    ${where}
    GROUP BY p.id, p.name, p.sku, c.name, p.price, p.image_url, p.stock_qty
    ORDER BY total_sold DESC
  `);

  return successResponse(res, result.recordset);
};

// GET /reports/customers
const getCustomerReport = async (req, res) => {
  const { limit: lim = 20 } = req.query;
  const pool = getPool();
  const result = await pool.request().input('limit', parseInt(lim)).query(`
    SELECT TOP (@limit)
      c.id, c.full_name, c.phone, c.email, c.city, c.loyalty_points,
      c.total_spent, c.created_at,
      COUNT(o.id) as order_count,
      MAX(o.created_at) as last_order_date
    FROM customers c
    LEFT JOIN orders o ON c.id = o.customer_id AND o.deleted_at IS NULL
    WHERE c.deleted_at IS NULL
    GROUP BY c.id, c.full_name, c.phone, c.email, c.city, c.loyalty_points, c.total_spent, c.created_at
    ORDER BY c.total_spent DESC
  `);
  return successResponse(res, result.recordset);
};

// GET /reports/inventory
const getInventoryReport = async (req, res) => {
  const pool = getPool();
  const result = await pool.request().query(`
    SELECT p.id, p.sku, p.name, c.name as category_name, p.stock_qty, p.min_stock,
      p.cost_price, p.price,
      CASE WHEN p.stock_qty = 0 THEN 'out_of_stock'
           WHEN p.stock_qty <= p.min_stock THEN 'low_stock'
           ELSE 'in_stock' END as stock_status,
      (p.stock_qty * p.cost_price) as inventory_value
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.deleted_at IS NULL AND p.is_active = 1
    ORDER BY p.stock_qty ASC
  `);
  return successResponse(res, result.recordset);
};

// GET /reports/audit-logs
const getAuditLogs = async (req, res) => {
  const { page, limit, offset } = require('../utils/response').getPaginationParams(req.query);
  const { user_id, action, entity, from_date, to_date } = req.query;
  const pool = getPool();

  let where = 'WHERE 1=1';
  const r = pool.request();
  if (user_id) { where += ' AND al.user_id = @user_id'; r.input('user_id', parseInt(user_id)); }
  if (action) { where += ' AND al.action LIKE @action'; r.input('action', `%${action}%`); }
  if (entity) { where += ' AND al.entity = @entity'; r.input('entity', entity); }
  if (from_date) { where += ' AND al.created_at >= @from_date'; r.input('from_date', new Date(from_date)); }
  if (to_date) { where += ' AND al.created_at <= @to_date'; r.input('to_date', new Date(to_date)); }

  const countResult = await r.query(`SELECT COUNT(*) as total FROM audit_logs al ${where}`);
  const total = countResult.recordset[0].total;

  const r2 = pool.request();
  if (user_id) r2.input('user_id', parseInt(user_id));
  if (action) r2.input('action', `%${action}%`);
  if (entity) r2.input('entity', entity);
  if (from_date) r2.input('from_date', new Date(from_date));
  if (to_date) r2.input('to_date', new Date(to_date));
  r2.input('offset', offset).input('limit', limit);

  const result = await r2.query(`
    SELECT al.*, u.full_name as user_name
    FROM audit_logs al
    LEFT JOIN users u ON al.user_id = u.id
    ${where}
    ORDER BY al.created_at DESC
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  return res.json({
    success: true, message: 'Success', data: result.recordset,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) }
  });
};

module.exports = { getDashboard, getRevenueReport, getProductReport, getCustomerReport, getInventoryReport, getAuditLogs };
