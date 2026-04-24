const { getPool } = require('../config/database');
const { successResponse, errorResponse, paginatedResponse, getPaginationParams, getSortParams } = require('../utils/response');
const { logAudit } = require('../middleware/auditLog');
const { cache } = require('../config/redis');

const ALLOWED_SORT = ['id', 'name', 'price', 'stock_qty', 'created_at', 'sale_price'];

// GET /products
const getProducts = async (req, res) => {
  const cacheKey = `products:${JSON.stringify(req.query)}`;
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const { page, limit, offset } = getPaginationParams(req.query);
  const { sortField, sortDir } = getSortParams(req.query, ALLOWED_SORT, 'created_at', 'DESC');
  const { search, category_id, is_active, is_featured, min_price, max_price } = req.query;
  const pool = getPool();

  let where = 'WHERE p.deleted_at IS NULL';
  const req2 = pool.request();
  if (search) { where += ' AND (p.name LIKE @search OR p.sku LIKE @search)'; req2.input('search', `%${search}%`); }
  if (category_id) { where += ' AND p.category_id = @category_id'; req2.input('category_id', parseInt(category_id)); }
  if (is_active !== undefined) { where += ' AND p.is_active = @is_active'; req2.input('is_active', is_active === 'true' ? 1 : 0); }
  if (is_featured !== undefined) { where += ' AND p.is_featured = @is_featured'; req2.input('is_featured', is_featured === 'true' ? 1 : 0); }
  if (min_price) { where += ' AND p.price >= @min_price'; req2.input('min_price', parseFloat(min_price)); }
  if (max_price) { where += ' AND p.price <= @max_price'; req2.input('max_price', parseFloat(max_price)); }

  const countResult = await req2.query(`SELECT COUNT(*) as total FROM products p ${where}`);
  const total = countResult.recordset[0].total;

  const req3 = pool.request();
  if (search) req3.input('search', `%${search}%`);
  if (category_id) req3.input('category_id', parseInt(category_id));
  if (is_active !== undefined) req3.input('is_active', is_active === 'true' ? 1 : 0);
  if (is_featured !== undefined) req3.input('is_featured', is_featured === 'true' ? 1 : 0);
  if (min_price) req3.input('min_price', parseFloat(min_price));
  if (max_price) req3.input('max_price', parseFloat(max_price));
  req3.input('offset', offset).input('limit', limit);

  const dataResult = await req3.query(`
    SELECT p.*, c.name as category_name,
      COALESCE(r.avg_rating, 0) as avg_rating,
      COALESCE(r.review_count, 0) as review_count
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    LEFT JOIN (
      SELECT product_id, AVG(CAST(rating AS FLOAT)) as avg_rating, COUNT(*) as review_count
      FROM reviews WHERE is_approved = 1
      GROUP BY product_id
    ) r ON p.id = r.product_id
    ${where}
    ORDER BY p.${sortField} ${sortDir}
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  const response = {
    success: true, message: 'Success', data: dataResult.recordset,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) }
  };
  await cache.set(cacheKey, response, 180);
  return res.json(response);
};

// GET /products/:id
const getProductById = async (req, res) => {
  const pool = getPool();
  const result = await pool.request().input('id', parseInt(req.params.id))
    .query(`
      SELECT p.*, c.name as category_name,
        COALESCE(r.avg_rating, 0) as avg_rating,
        COALESCE(r.review_count, 0) as review_count
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN (
        SELECT product_id, AVG(CAST(rating AS FLOAT)) as avg_rating, COUNT(*) as review_count
        FROM reviews WHERE is_approved = 1
        GROUP BY product_id
      ) r ON p.id = r.product_id
      WHERE p.id = @id AND p.deleted_at IS NULL
    `);
  if (!result.recordset.length) return errorResponse(res, 'Product not found', 404);
  return successResponse(res, result.recordset[0]);
};

// POST /products
const createProduct = async (req, res) => {
  const { sku, name, slug, description, category_id, price, cost_price, sale_price,
    unit, stock_qty, min_stock, image_url, images, is_active, is_featured,
    weight, ingredients, allergens, shelf_life_days } = req.body;
  const pool = getPool();

  const skuCheck = await pool.request().input('sku', sku)
    .query('SELECT id FROM products WHERE sku = @sku AND deleted_at IS NULL');
  if (skuCheck.recordset.length) return errorResponse(res, 'SKU already exists', 409);

  const slugCheck = await pool.request().input('slug', slug)
    .query('SELECT id FROM products WHERE slug = @slug AND deleted_at IS NULL');
  if (slugCheck.recordset.length) return errorResponse(res, 'Slug already exists', 409);

  const result = await pool.request()
    .input('sku', sku).input('name', name).input('slug', slug)
    .input('description', description || null).input('category_id', category_id || null)
    .input('price', price).input('cost_price', cost_price || null).input('sale_price', sale_price || null)
    .input('unit', unit || 'cái').input('stock_qty', stock_qty || 0).input('min_stock', min_stock || 5)
    .input('image_url', image_url || null).input('images', images ? JSON.stringify(images) : null)
    .input('is_active', is_active !== false ? 1 : 0).input('is_featured', is_featured ? 1 : 0)
    .input('weight', weight || null).input('ingredients', ingredients || null)
    .input('allergens', allergens || null).input('shelf_life_days', shelf_life_days || null)
    .input('created_by', req.user.id)
    .query(`
      INSERT INTO products (sku, name, slug, description, category_id, price, cost_price, sale_price,
        unit, stock_qty, min_stock, image_url, images, is_active, is_featured,
        weight, ingredients, allergens, shelf_life_days, created_by)
      OUTPUT INSERTED.*
      VALUES (@sku, @name, @slug, @description, @category_id, @price, @cost_price, @sale_price,
        @unit, @stock_qty, @min_stock, @image_url, @images, @is_active, @is_featured,
        @weight, @ingredients, @allergens, @shelf_life_days, @created_by)
    `);

  await cache.delPattern('products:*');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'CREATE', entity: 'product', entityId: result.recordset[0].id, newData: result.recordset[0], req });
  return successResponse(res, result.recordset[0], 'Product created', 201);
};

// PUT /products/:id
const updateProduct = async (req, res) => {
  const id = parseInt(req.params.id);
  const pool = getPool();

  const existing = await pool.request().input('id', id)
    .query('SELECT * FROM products WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Product not found', 404);

  const old = existing.recordset[0];

  if (sku !== old.sku) {
    const skuCheck = await pool.request().input('sku', sku).input('id', id)
      .query('SELECT id FROM products WHERE sku = @sku AND id != @id AND deleted_at IS NULL');
    if (skuCheck.recordset.length) return errorResponse(res, 'SKU already exists', 409);
  }

  if (slug !== old.slug) {
    const slugCheck = await pool.request().input('slug', slug).input('id', id)
      .query('SELECT id FROM products WHERE slug = @slug AND id != @id AND deleted_at IS NULL');
    if (slugCheck.recordset.length) return errorResponse(res, 'Slug already exists', 409);
  }
  const {
    sku = old.sku, name = old.name, slug = old.slug,
    description = old.description, category_id = old.category_id,
    price = old.price, cost_price = old.cost_price, sale_price = old.sale_price,
    unit = old.unit, stock_qty = old.stock_qty, min_stock = old.min_stock,
    image_url = old.image_url, images, is_active, is_featured,
    weight = old.weight, ingredients = old.ingredients,
    allergens = old.allergens, shelf_life_days = old.shelf_life_days,
  } = req.body;

  // Save version
  const newVersion = (old.version || 1) + 1;
  await pool.request()
    .input('product_id', id).input('version', old.version || 1)
    .input('data', JSON.stringify(old)).input('changed_by', req.user.id)
    .input('change_reason', req.body.change_reason || null)
    .query('INSERT INTO product_versions (product_id, version, data, changed_by, change_reason) VALUES (@product_id, @version, @data, @changed_by, @change_reason)');

  const result = await pool.request()
    .input('id', id).input('sku', sku).input('name', name).input('slug', slug)
    .input('description', description || null).input('category_id', category_id || null)
    .input('price', price).input('cost_price', cost_price || null).input('sale_price', sale_price || null)
    .input('unit', unit || 'cái').input('stock_qty', stock_qty).input('min_stock', min_stock || 5)
    .input('image_url', image_url || null).input('images', images ? JSON.stringify(images) : old.images)
    .input('is_active', is_active !== undefined ? (is_active ? 1 : 0) : old.is_active)
    .input('is_featured', is_featured !== undefined ? (is_featured ? 1 : 0) : old.is_featured)
    .input('weight', weight || null).input('ingredients', ingredients || null)
    .input('allergens', allergens || null).input('shelf_life_days', shelf_life_days || null)
    .input('version', newVersion)
    .query(`
      UPDATE products SET sku=@sku, name=@name, slug=@slug, description=@description,
        category_id=@category_id, price=@price, cost_price=@cost_price, sale_price=@sale_price,
        unit=@unit, stock_qty=@stock_qty, min_stock=@min_stock, image_url=@image_url, images=@images,
        is_active=@is_active, is_featured=@is_featured, weight=@weight, ingredients=@ingredients,
        allergens=@allergens, shelf_life_days=@shelf_life_days, version=@version, updated_at=GETDATE()
      OUTPUT INSERTED.*
      WHERE id=@id
    `);

  await cache.delPattern('products:*');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'UPDATE', entity: 'product', entityId: id, oldData: old, newData: result.recordset[0], req });
  return successResponse(res, result.recordset[0], 'Product updated');
};

// DELETE /products/:id (soft delete)
const deleteProduct = async (req, res) => {
  const id = parseInt(req.params.id);
  const pool = getPool();

  const existing = await pool.request().input('id', id)
    .query('SELECT * FROM products WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Product not found', 404);

  await pool.request().input('id', id)
    .query('UPDATE products SET deleted_at = GETDATE(), is_active = 0 WHERE id = @id');

  await cache.delPattern('products:*');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'DELETE', entity: 'product', entityId: id, oldData: existing.recordset[0], req });
  return successResponse(res, null, 'Product deleted');
};

// GET /products/:id/versions
const getProductVersions = async (req, res) => {
  const pool = getPool();
  const result = await pool.request().input('id', parseInt(req.params.id))
    .query(`
      SELECT pv.*, u.full_name as changed_by_name
      FROM product_versions pv
      LEFT JOIN users u ON pv.changed_by = u.id
      WHERE pv.product_id = @id
      ORDER BY pv.version DESC
    `);
  return successResponse(res, result.recordset);
};

// PATCH /products/:id/stock
const updateStock = async (req, res) => {
  const id = parseInt(req.params.id);
  const { adjustment, reason } = req.body;
  const pool = getPool();

  const existing = await pool.request().input('id', id)
    .query('SELECT id, stock_qty FROM products WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Product not found', 404);

  const oldQty = existing.recordset[0].stock_qty;
  const newQty = oldQty + parseInt(adjustment);
  if (newQty < 0) return errorResponse(res, 'Stock cannot be negative', 400);

  await pool.request().input('id', id).input('qty', newQty)
    .query('UPDATE products SET stock_qty = @qty, updated_at = GETDATE() WHERE id = @id');

  await cache.delPattern('products:*');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'UPDATE_STOCK', entity: 'product', entityId: id, oldData: { stock_qty: oldQty }, newData: { stock_qty: newQty, adjustment, reason }, req });
  return successResponse(res, { stock_qty: newQty });
};

module.exports = { getProducts, getProductById, createProduct, updateProduct, deleteProduct, getProductVersions, updateStock };
