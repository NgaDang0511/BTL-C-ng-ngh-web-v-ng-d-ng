const { getPool } = require('../config/database');
const { successResponse, errorResponse, paginatedResponse, getPaginationParams, getSortParams } = require('../utils/response');
const { logAudit } = require('../middleware/auditLog');
const { cache } = require('../config/redis');

const ALLOWED_SORT = ['id', 'name', 'sort_order', 'created_at'];

// GET /categories
const getCategories = async (req, res) => {
  const cacheKey = `categories:${JSON.stringify(req.query)}`;
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const { page, limit, offset } = getPaginationParams(req.query);
  const { sortField, sortDir } = getSortParams(req.query, ALLOWED_SORT, 'sort_order', 'ASC');
  const { search, is_active, parent_id } = req.query;
  const pool = getPool();

  let where = 'WHERE c.deleted_at IS NULL';
  const req2 = pool.request();
  if (search) { where += ' AND c.name LIKE @search'; req2.input('search', `%${search}%`); }
  if (is_active !== undefined) { where += ' AND c.is_active = @is_active'; req2.input('is_active', is_active === 'true' ? 1 : 0); }
  if (parent_id === 'null') { where += ' AND c.parent_id IS NULL'; }
  else if (parent_id) { where += ' AND c.parent_id = @parent_id'; req2.input('parent_id', parseInt(parent_id)); }

  const countResult = await req2.query(`SELECT COUNT(*) as total FROM categories c ${where}`);
  const total = countResult.recordset[0].total;

  const req3 = pool.request();
  if (search) req3.input('search', `%${search}%`);
  if (is_active !== undefined) req3.input('is_active', is_active === 'true' ? 1 : 0);
  if (parent_id && parent_id !== 'null') req3.input('parent_id', parseInt(parent_id));
  req3.input('offset', offset).input('limit', limit);

  const dataResult = await req3.query(`
    SELECT c.*, p.name as parent_name,
      (SELECT COUNT(*) FROM products WHERE category_id = c.id AND deleted_at IS NULL) as product_count
    FROM categories c
    LEFT JOIN categories p ON c.parent_id = p.id
    ${where}
    ORDER BY c.${sortField} ${sortDir}
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  const response = { success: true, message: 'Success', data: dataResult.recordset, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  await cache.set(cacheKey, response, 300);
  return res.json(response);
};

// GET /categories/:id
const getCategoryById = async (req, res) => {
  const pool = getPool();
  const result = await pool.request().input('id', parseInt(req.params.id))
    .query(`
      SELECT c.*, p.name as parent_name,
        (SELECT COUNT(*) FROM products WHERE category_id = c.id AND deleted_at IS NULL) as product_count
      FROM categories c
      LEFT JOIN categories p ON c.parent_id = p.id
      WHERE c.id = @id AND c.deleted_at IS NULL
    `);
  if (!result.recordset.length) return errorResponse(res, 'Category not found', 404);
  return successResponse(res, result.recordset[0]);
};

// POST /categories
const createCategory = async (req, res) => {
  const { name, slug, description, image_url, parent_id, sort_order, is_active } = req.body;
  const pool = getPool();

  const slugCheck = await pool.request().input('slug', slug)
    .query('SELECT id FROM categories WHERE slug = @slug AND deleted_at IS NULL');
  if (slugCheck.recordset.length) return errorResponse(res, 'Slug already exists', 409);

  const result = await pool.request()
    .input('name', name).input('slug', slug).input('description', description || null)
    .input('image_url', image_url || null).input('parent_id', parent_id || null)
    .input('sort_order', sort_order || 0).input('is_active', is_active !== false ? 1 : 0)
    .input('created_by', req.user.id)
    .query(`
      INSERT INTO categories (name, slug, description, image_url, parent_id, sort_order, is_active, created_by)
      OUTPUT INSERTED.*
      VALUES (@name, @slug, @description, @image_url, @parent_id, @sort_order, @is_active, @created_by)
    `);

  await cache.delPattern('categories:*');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'CREATE', entity: 'category', entityId: result.recordset[0].id, newData: result.recordset[0], req });
  return successResponse(res, result.recordset[0], 'Category created', 201);
};

// PUT /categories/:id
const updateCategory = async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, slug, description, image_url, parent_id, sort_order, is_active } = req.body;
  const pool = getPool();

  const existing = await pool.request().input('id', id)
    .query('SELECT * FROM categories WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Category not found', 404);

  if (slug) {
    const slugCheck = await pool.request().input('slug', slug).input('id', id)
      .query('SELECT id FROM categories WHERE slug = @slug AND id != @id AND deleted_at IS NULL');
    if (slugCheck.recordset.length) return errorResponse(res, 'Slug already exists', 409);
  }

  const result = await pool.request()
    .input('id', id).input('name', name).input('slug', slug)
    .input('description', description || null).input('image_url', image_url || null)
    .input('parent_id', parent_id || null).input('sort_order', sort_order ?? existing.recordset[0].sort_order)
    .input('is_active', is_active !== undefined ? (is_active ? 1 : 0) : existing.recordset[0].is_active)
    .query(`
      UPDATE categories SET name=@name, slug=@slug, description=@description, image_url=@image_url,
        parent_id=@parent_id, sort_order=@sort_order, is_active=@is_active, updated_at=GETDATE()
      OUTPUT INSERTED.*
      WHERE id=@id
    `);

  await cache.delPattern('categories:*');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'UPDATE', entity: 'category', entityId: id, oldData: existing.recordset[0], newData: result.recordset[0], req });
  return successResponse(res, result.recordset[0], 'Category updated');
};

// DELETE /categories/:id  (soft delete)
const deleteCategory = async (req, res) => {
  const id = parseInt(req.params.id);
  const pool = getPool();

  const existing = await pool.request().input('id', id)
    .query('SELECT * FROM categories WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Category not found', 404);

  const prodCheck = await pool.request().input('id', id)
    .query('SELECT COUNT(*) as cnt FROM products WHERE category_id = @id AND deleted_at IS NULL');
  if (prodCheck.recordset[0].cnt > 0) return errorResponse(res, 'Cannot delete category with active products', 400);

  await pool.request().input('id', id)
    .query('UPDATE categories SET deleted_at = GETDATE() WHERE id = @id');

  await cache.delPattern('categories:*');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'DELETE', entity: 'category', entityId: id, oldData: existing.recordset[0], req });
  return successResponse(res, null, 'Category deleted');
};

module.exports = { getCategories, getCategoryById, createCategory, updateCategory, deleteCategory };
