const { getPool } = require('../config/database');
const { successResponse, errorResponse, getPaginationParams, getSortParams } = require('../utils/response');
const { logAudit } = require('../middleware/auditLog');

const ALLOWED_SORT = ['id', 'full_name', 'phone', 'total_spent', 'loyalty_points', 'created_at'];

const getCustomers = async (req, res) => {
  const { page, limit, offset } = getPaginationParams(req.query);
  const { sortField, sortDir } = getSortParams(req.query, ALLOWED_SORT, 'created_at', 'DESC');
  const { search, city, is_active } = req.query;
  const pool = getPool();

  let where = 'WHERE deleted_at IS NULL';
  const r = pool.request();
  if (search) { where += ' AND (full_name LIKE @search OR phone LIKE @search OR email LIKE @search)'; r.input('search', `%${search}%`); }
  if (city) { where += ' AND city = @city'; r.input('city', city); }
  if (is_active !== undefined) { where += ' AND is_active = @is_active'; r.input('is_active', is_active === 'true' ? 1 : 0); }

  const countResult = await r.query(`SELECT COUNT(*) as total FROM customers ${where}`);
  const total = countResult.recordset[0].total;

  const r2 = pool.request();
  if (search) r2.input('search', `%${search}%`);
  if (city) r2.input('city', city);
  if (is_active !== undefined) r2.input('is_active', is_active === 'true' ? 1 : 0);
  r2.input('offset', offset).input('limit', limit);

  const dataResult = await r2.query(`
    SELECT c.*,
      (SELECT COUNT(*) FROM orders WHERE customer_id = c.id AND deleted_at IS NULL) as order_count
    FROM customers c ${where}
    ORDER BY ${sortField} ${sortDir}
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  return res.json({ success: true, message: 'Success', data: dataResult.recordset, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } });
};

const getCustomerById = async (req, res) => {
  const pool = getPool();
  const result = await pool.request().input('id', parseInt(req.params.id))
    .query(`
      SELECT c.*,
        (SELECT COUNT(*) FROM orders WHERE customer_id = c.id AND deleted_at IS NULL) as order_count
      FROM customers c WHERE c.id = @id AND c.deleted_at IS NULL
    `);
  if (!result.recordset.length) return errorResponse(res, 'Customer not found', 404);
  return successResponse(res, result.recordset[0]);
};

const createCustomer = async (req, res) => {
  const { full_name, email, phone, address, ward, district, city, date_of_birth, gender, notes } = req.body;
  const pool = getPool();

  const duplicate = await pool.request()
    .input('phone', phone)
    .query('SELECT TOP 1 id FROM customers WHERE phone = @phone AND deleted_at IS NULL');
  if (duplicate.recordset.length) return errorResponse(res, 'Phone already exists', 409);

  const result = await pool.request()
    .input('full_name', full_name).input('email', email || null).input('phone', phone)
    .input('address', address || null).input('ward', ward || null).input('district', district || null)
    .input('city', city || null).input('date_of_birth', date_of_birth || null)
    .input('gender', gender || null).input('notes', notes || null)
    .input('created_by', req.user.id)
    .query(`
      INSERT INTO customers (full_name, email, phone, address, ward, district, city, date_of_birth, gender, notes, created_by)
      OUTPUT INSERTED.*
      VALUES (@full_name, @email, @phone, @address, @ward, @district, @city, @date_of_birth, @gender, @notes, @created_by)
    `);

  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'CREATE', entity: 'customer', entityId: result.recordset[0].id, newData: result.recordset[0], req });
  return successResponse(res, result.recordset[0], 'Customer created', 201);
};

const updateCustomer = async (req, res) => {
  const id = parseInt(req.params.id);
  const pool = getPool();
  const existing = await pool.request().input('id', id)
    .query('SELECT * FROM customers WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Customer not found', 404);
  const old = existing.recordset[0];

  const { full_name = old.full_name, email = old.email, phone = old.phone,
    address = old.address, ward = old.ward, district = old.district, city = old.city,
    date_of_birth = old.date_of_birth, gender = old.gender, notes = old.notes, is_active } = req.body;

  if (phone !== old.phone) {
    const duplicate = await pool.request()
      .input('phone', phone)
      .input('id', id)
      .query('SELECT TOP 1 id FROM customers WHERE phone = @phone AND id != @id AND deleted_at IS NULL');
    if (duplicate.recordset.length) return errorResponse(res, 'Phone already exists', 409);
  }

  const result = await pool.request()
    .input('id', id).input('full_name', full_name).input('email', email).input('phone', phone)
    .input('address', address).input('ward', ward).input('district', district).input('city', city)
    .input('date_of_birth', date_of_birth).input('gender', gender).input('notes', notes)
    .input('is_active', is_active !== undefined ? (is_active ? 1 : 0) : old.is_active)
    .query(`UPDATE customers SET full_name=@full_name, email=@email, phone=@phone, address=@address,
            ward=@ward, district=@district, city=@city, date_of_birth=@date_of_birth, gender=@gender,
            notes=@notes, is_active=@is_active, updated_at=GETDATE()
            OUTPUT INSERTED.* WHERE id=@id`);

  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'UPDATE', entity: 'customer', entityId: id, oldData: old, newData: result.recordset[0], req });
  return successResponse(res, result.recordset[0], 'Customer updated');
};

const deleteCustomer = async (req, res) => {
  const id = parseInt(req.params.id);
  const pool = getPool();
  const existing = await pool.request().input('id', id)
    .query('SELECT id FROM customers WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'Customer not found', 404);
  await pool.request().input('id', id)
    .query('UPDATE customers SET deleted_at = GETDATE() WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'DELETE', entity: 'customer', entityId: id, req });
  return successResponse(res, null, 'Customer deleted');
};

const getCustomerOrders = async (req, res) => {
  const id = parseInt(req.params.id);
  const pool = getPool();
  const result = await pool.request().input('id', id)
    .query('SELECT * FROM orders WHERE customer_id = @id AND deleted_at IS NULL ORDER BY created_at DESC');
  return successResponse(res, result.recordset);
};

module.exports = { getCustomers, getCustomerById, createCustomer, updateCustomer, deleteCustomer, getCustomerOrders };
