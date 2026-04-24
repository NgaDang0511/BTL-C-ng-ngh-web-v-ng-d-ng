const bcrypt = require('bcryptjs');
const { getPool } = require('../config/database');
const { successResponse, errorResponse, getPaginationParams, getSortParams } = require('../utils/response');
const { logAudit } = require('../middleware/auditLog');

const ALLOWED_SORT = ['id', 'full_name', 'email', 'role', 'created_at', 'last_login'];

// GET /users  (admin/manager)
const getUsers = async (req, res) => {
  const { page, limit, offset } = getPaginationParams(req.query);
  const { sortField, sortDir } = getSortParams(req.query, ALLOWED_SORT, 'created_at', 'DESC');
  const { search, role, is_active } = req.query;
  const pool = getPool();

  let where = 'WHERE deleted_at IS NULL';
  const r = pool.request();
  if (search) { where += ' AND (full_name LIKE @search OR email LIKE @search OR phone LIKE @search)'; r.input('search', `%${search}%`); }
  if (role) { where += ' AND role = @role'; r.input('role', role); }
  if (is_active !== undefined) { where += ' AND is_active = @is_active'; r.input('is_active', is_active === 'true' ? 1 : 0); }

  const countResult = await r.query(`SELECT COUNT(*) as total FROM users ${where}`);
  const total = countResult.recordset[0].total;

  const r2 = pool.request();
  if (search) r2.input('search', `%${search}%`);
  if (role) r2.input('role', role);
  if (is_active !== undefined) r2.input('is_active', is_active === 'true' ? 1 : 0);
  r2.input('offset', offset).input('limit', limit);

  const dataResult = await r2.query(`
    SELECT id, full_name, email, phone, role, is_active, is_verified, avatar_url, address,
      two_factor_enabled, last_login, login_attempts, locked_until, created_at, updated_at
    FROM users ${where}
    ORDER BY ${sortField} ${sortDir}
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  return res.json({ success: true, message: 'Success', data: dataResult.recordset, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } });
};

// GET /users/:id
const getUserById = async (req, res) => {
  const pool = getPool();
  const result = await pool.request().input('id', parseInt(req.params.id))
    .query('SELECT id, full_name, email, phone, role, is_active, is_verified, avatar_url, address, two_factor_enabled, last_login, created_at FROM users WHERE id = @id AND deleted_at IS NULL');
  if (!result.recordset.length) return errorResponse(res, 'User not found', 404);
  return successResponse(res, result.recordset[0]);
};

// POST /users (admin creates user)
const createUser = async (req, res) => {
  const { full_name, email, phone, password, role, address, is_active } = req.body;
  const pool = getPool();

  if (req.user.role === 'manager' && role === 'admin') {
    return errorResponse(res, 'Insufficient permissions', 403);
  }

  const existing = await pool.request().input('email', email)
    .query('SELECT id FROM users WHERE email = @email AND deleted_at IS NULL');
  if (existing.recordset.length) return errorResponse(res, 'Email already exists', 409);

  const password_hash = await bcrypt.hash(password || 'Changeme@123', 12);
  const result = await pool.request()
    .input('full_name', full_name).input('email', email).input('phone', phone || null)
    .input('password_hash', password_hash).input('role', role || 'user')
    .input('address', address || null).input('is_active', is_active !== false ? 1 : 0)
    .input('is_verified', 1)
    .query(`
      INSERT INTO users (full_name, email, phone, password_hash, role, address, is_active, is_verified)
      OUTPUT INSERTED.id, INSERTED.full_name, INSERTED.email, INSERTED.role, INSERTED.is_active, INSERTED.created_at
      VALUES (@full_name, @email, @phone, @password_hash, @role, @address, @is_active, @is_verified)
    `);

  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'CREATE_USER', entity: 'user', entityId: result.recordset[0].id, newData: result.recordset[0], req });
  return successResponse(res, result.recordset[0], 'User created', 201);
};

// PUT /users/:id
const updateUser = async (req, res) => {
  const id = parseInt(req.params.id);
  const { full_name, phone, role, address, is_active } = req.body;
  const pool = getPool();

  const existing = await pool.request().input('id', id)
    .query('SELECT * FROM users WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'User not found', 404);
  const old = existing.recordset[0];

  // Manager cannot change admin role
  if (req.user.role === 'manager' && (old.role === 'admin' || role === 'admin')) {
    return errorResponse(res, 'Insufficient permissions', 403);
  }

  const result = await pool.request()
    .input('id', id).input('full_name', full_name || old.full_name)
    .input('phone', phone || old.phone).input('role', role || old.role)
    .input('address', address || old.address)
    .input('is_active', is_active !== undefined ? (is_active ? 1 : 0) : old.is_active)
    .query(`UPDATE users SET full_name=@full_name, phone=@phone, role=@role, address=@address, is_active=@is_active, updated_at=GETDATE()
            OUTPUT INSERTED.id, INSERTED.full_name, INSERTED.email, INSERTED.role, INSERTED.is_active
            WHERE id=@id`);

  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'UPDATE_USER', entity: 'user', entityId: id, oldData: old, newData: result.recordset[0], req });
  return successResponse(res, result.recordset[0], 'User updated');
};

// DELETE /users/:id (soft delete)
const deleteUser = async (req, res) => {
  const id = parseInt(req.params.id);
  if (id === req.user.id) return errorResponse(res, 'Cannot delete yourself', 400);
  const pool = getPool();
  const existing = await pool.request().input('id', id)
    .query('SELECT * FROM users WHERE id = @id AND deleted_at IS NULL');
  if (!existing.recordset.length) return errorResponse(res, 'User not found', 404);
  if (existing.recordset[0].role === 'admin' && req.user.role !== 'admin') {
    return errorResponse(res, 'Cannot delete admin user', 403);
  }
  await pool.request().input('id', id)
    .query('UPDATE users SET deleted_at = GETDATE(), is_active = 0 WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'DELETE_USER', entity: 'user', entityId: id, oldData: existing.recordset[0], req });
  return successResponse(res, null, 'User deleted');
};

// POST /users/:id/reset-password
const adminResetPassword = async (req, res) => {
  const id = parseInt(req.params.id);
  const { new_password } = req.body;
  const pool = getPool();
  const hash = await bcrypt.hash(new_password || 'Changeme@123', 12);
  await pool.request().input('id', id).input('hash', hash)
    .query('UPDATE users SET password_hash = @hash, password_reset_token = NULL, login_attempts = 0, locked_until = NULL WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'ADMIN_RESET_PASSWORD', entity: 'user', entityId: id, req });
  return successResponse(res, null, 'Password reset successfully');
};

// PATCH /users/:id/toggle-lock
const toggleLock = async (req, res) => {
  const id = parseInt(req.params.id);
  const pool = getPool();
  const result = await pool.request().input('id', id)
    .query('SELECT is_active FROM users WHERE id = @id AND deleted_at IS NULL');
  if (!result.recordset.length) return errorResponse(res, 'User not found', 404);
  const newStatus = result.recordset[0].is_active ? 0 : 1;
  await pool.request().input('id', id).input('status', newStatus)
    .query('UPDATE users SET is_active = @status, updated_at = GETDATE() WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: newStatus ? 'UNLOCK_USER' : 'LOCK_USER', entity: 'user', entityId: id, req });
  return successResponse(res, { is_active: newStatus }, newStatus ? 'User unlocked' : 'User locked');
};

module.exports = { getUsers, getUserById, createUser, updateUser, deleteUser, adminResetPassword, toggleLock };
