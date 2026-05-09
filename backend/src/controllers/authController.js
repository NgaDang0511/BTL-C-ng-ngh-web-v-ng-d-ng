const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { getPool } = require('../config/database');
const { successResponse, errorResponse } = require('../utils/response');
const { logAudit } = require('../middleware/auditLog');
const { addEmailJob } = require('../services/jobQueue');
const logger = require('../utils/logger');

const generateTokens = (user, customer_id = null) => {
  const payload = { 
    id: user.id, 
    email: user.email, 
    role: user.role,
    customer_id: customer_id,
    full_name: user.full_name
  };
  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' });
  return { accessToken, refreshToken };
};

// POST /auth/register
const register = async (req, res) => {
  const { full_name, email, phone, password, address } = req.body;
  const pool = getPool();

  const existing = await pool.request().input('email', email)
    .query('SELECT id FROM users WHERE email = @email AND deleted_at IS NULL');
  if (existing.recordset.length) {
    return errorResponse(res, 'Email already registered', 409);
  }

  const password_hash = await bcrypt.hash(password, 12);
  const email_verify_token = crypto.randomBytes(32).toString('hex');

  const result = await pool.request()
    .input('full_name', full_name)
    .input('email', email)
    .input('phone', phone || null)
    .input('password_hash', password_hash)
    .input('address', address || null)
    .input('email_verify_token', email_verify_token)
    .query(`
      INSERT INTO users (full_name, email, phone, password_hash, address, email_verify_token)
      OUTPUT INSERTED.id, INSERTED.full_name, INSERTED.email, INSERTED.role
      VALUES (@full_name, @email, @phone, @password_hash, @address, @email_verify_token)
    `);

  const user = result.recordset[0];
  await addEmailJob('welcome-email', { user });
  await addEmailJob('send-email', {
    to: email,
    subject: '✅ Xác thực email',
    html: `<p>Token: ${email_verify_token}</p><a href="${process.env.FRONTEND_URL}/verify-email?token=${email_verify_token}">Xác thực</a>`,
  });

  await logAudit({ userId: user.id, userEmail: email, action: 'REGISTER', entity: 'user', entityId: user.id, req });
  return successResponse(res, { user }, 'Registration successful', 201);
};

// POST /auth/login
const login = async (req, res) => {
  const { email, password, two_factor_code } = req.body;
  const pool = getPool();

  const result = await pool.request().input('email', email)
    .query('SELECT * FROM users WHERE email = @email AND deleted_at IS NULL');

  if (!result.recordset.length) {
    return errorResponse(res, 'Invalid credentials', 401);
  }

  const user = result.recordset[0];

  // Check locked
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    return errorResponse(res, 'Account temporarily locked. Please try again later.', 423);
  }

  if (!user.is_active) {
    return errorResponse(res, 'Account is disabled', 401);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    const attempts = (user.login_attempts || 0) + 1;
    const locked_until = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
    await pool.request()
      .input('id', user.id)
      .input('attempts', attempts)
      .input('locked_until', locked_until)
      .query('UPDATE users SET login_attempts = @attempts, locked_until = @locked_until WHERE id = @id');
    return errorResponse(res, 'Invalid credentials', 401);
  }

  // 2FA check
  if (user.two_factor_enabled) {
    if (!two_factor_code) {
      return res.status(200).json({ success: true, require2FA: true, message: '2FA code required' });
    }
    const verified = speakeasy.totp.verify({
      secret: user.two_factor_secret,
      encoding: 'base32',
      token: two_factor_code,
      window: 1,
    });
    if (!verified) {
      return errorResponse(res, 'Invalid 2FA code', 401);
    }
  }

  // Reset login attempts
  await pool.request().input('id', user.id)
    .query('UPDATE users SET login_attempts = 0, locked_until = NULL, last_login = GETDATE() WHERE id = @id');

  // Lấy customer_id nếu user có liên kết với customer
  let customer_id = null;
  const customerResult = await pool.request()
    .input('email', user.email)
    .query('SELECT TOP 1 id FROM customers WHERE email = @email AND deleted_at IS NULL');
  
  if (customerResult.recordset.length) {
    customer_id = customerResult.recordset[0].id;
  }

  const { accessToken, refreshToken } = generateTokens(user, customer_id);
  await pool.request().input('id', user.id).input('refresh_token', refreshToken)
    .query('UPDATE users SET refresh_token = @refresh_token WHERE id = @id');

  await logAudit({ userId: user.id, userEmail: email, action: 'LOGIN', entity: 'user', entityId: user.id, req });

  return successResponse(res, {
    accessToken, refreshToken,
    user: { 
      id: user.id, 
      full_name: user.full_name, 
      email: user.email, 
      role: user.role, 
      avatar_url: user.avatar_url,
      customer_id: customer_id 
    },
  }, 'Login successful');
};

// POST /auth/refresh-token
const refreshToken = async (req, res) => {
  const { refreshToken: token } = req.body;
  if (!token) return errorResponse(res, 'Refresh token required', 400);

  try {
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const pool = getPool();
    const result = await pool.request().input('id', decoded.id).input('token', token)
      .query('SELECT id, full_name, email, role FROM users WHERE id = @id AND refresh_token = @token AND deleted_at IS NULL AND is_active = 1');

    if (!result.recordset.length) return errorResponse(res, 'Invalid refresh token', 401);

    const user = result.recordset[0];

    // Keep customer_id in refreshed tokens so cart requests still work
    let customer_id = null;
    const customerResult = await pool.request()
      .input('email', user.email)
      .query('SELECT TOP 1 id FROM customers WHERE email = @email AND deleted_at IS NULL');

    if (customerResult.recordset.length) {
      customer_id = customerResult.recordset[0].id;
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user, customer_id);
    await pool.request().input('id', user.id).input('token', newRefreshToken)
      .query('UPDATE users SET refresh_token = @token WHERE id = @id');

    return successResponse(res, { accessToken, refreshToken: newRefreshToken }, 'Token refreshed');
  } catch {
    return errorResponse(res, 'Invalid refresh token', 401);
  }
};

// POST /auth/logout
const logout = async (req, res) => {
  const pool = getPool();
  await pool.request().input('id', req.user.id)
    .query('UPDATE users SET refresh_token = NULL WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'LOGOUT', entity: 'user', entityId: req.user.id, req });
  return successResponse(res, null, 'Logged out successfully');
};

// POST /auth/forgot-password
const forgotPassword = async (req, res) => {
  const { email } = req.body;
  const pool = getPool();
  const result = await pool.request().input('email', email)
    .query('SELECT id, full_name, email FROM users WHERE email = @email AND deleted_at IS NULL AND is_active = 1');

  // Always return success to prevent email enumeration
  if (!result.recordset.length) {
    return successResponse(res, null, 'If that email exists, a reset link has been sent');
  }

  const user = result.recordset[0];
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 30 * 60 * 1000);

  await pool.request().input('id', user.id).input('token', token).input('expires', expires)
    .query('UPDATE users SET password_reset_token = @token, password_reset_expires = @expires WHERE id = @id');

  await addEmailJob('password-reset-email', { user, token });
  await logAudit({ userId: user.id, userEmail: email, action: 'FORGOT_PASSWORD', entity: 'user', entityId: user.id, req });

  return successResponse(res, null, 'If that email exists, a reset link has been sent');
};

// POST /auth/reset-password
const resetPassword = async (req, res) => {
  const { token, password } = req.body;
  const pool = getPool();
  const result = await pool.request().input('token', token)
    .query('SELECT id, email FROM users WHERE password_reset_token = @token AND password_reset_expires > GETDATE() AND deleted_at IS NULL');

  if (!result.recordset.length) return errorResponse(res, 'Invalid or expired reset token', 400);

  const user = result.recordset[0];
  const password_hash = await bcrypt.hash(password, 12);
  await pool.request().input('id', user.id).input('hash', password_hash)
    .query('UPDATE users SET password_hash = @hash, password_reset_token = NULL, password_reset_expires = NULL WHERE id = @id');

  await logAudit({ userId: user.id, userEmail: user.email, action: 'RESET_PASSWORD', entity: 'user', entityId: user.id, req });
  return successResponse(res, null, 'Password reset successfully');
};

// POST /auth/change-password
const changePassword = async (req, res) => {
  const { current_password, new_password } = req.body;
  const pool = getPool();
  const result = await pool.request().input('id', req.user.id)
    .query('SELECT password_hash FROM users WHERE id = @id');

  const user = result.recordset[0];
  const isMatch = await bcrypt.compare(current_password, user.password_hash);
  if (!isMatch) return errorResponse(res, 'Current password is incorrect', 400);

  const password_hash = await bcrypt.hash(new_password, 12);
  await pool.request().input('id', req.user.id).input('hash', password_hash)
    .query('UPDATE users SET password_hash = @hash WHERE id = @id');

  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'CHANGE_PASSWORD', entity: 'user', entityId: req.user.id, req });
  return successResponse(res, null, 'Password changed successfully');
};

// GET /auth/me
const getMe = async (req, res) => {
  const pool = getPool();
  const result = await pool.request().input('id', req.user.id)
    .query('SELECT id, full_name, email, phone, role, is_active, is_verified, avatar_url, address, two_factor_enabled, last_login, created_at FROM users WHERE id = @id AND deleted_at IS NULL');
  if (!result.recordset.length) return errorResponse(res, 'User not found', 404);
  return successResponse(res, result.recordset[0]);
};

// PUT /auth/me
const updateMe = async (req, res) => {
  const { full_name, phone, address } = req.body;
  const pool = getPool();
  await pool.request()
    .input('id', req.user.id)
    .input('full_name', full_name)
    .input('phone', phone || null)
    .input('address', address || null)
    .query('UPDATE users SET full_name = @full_name, phone = @phone, address = @address, updated_at = GETDATE() WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'UPDATE_PROFILE', entity: 'user', entityId: req.user.id, req });
  return successResponse(res, null, 'Profile updated');
};

// POST /auth/2fa/setup
const setup2FA = async (req, res) => {
  const secret = speakeasy.generateSecret({ name: `${process.env.TOTP_ISSUER || 'TiemBanhNgotVien'} (${req.user.email})` });
  const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);
  const pool = getPool();
  await pool.request().input('id', req.user.id).input('secret', secret.base32)
    .query('UPDATE users SET two_factor_secret = @secret WHERE id = @id');
  return successResponse(res, { qrCode: qrCodeUrl, secret: secret.base32 }, '2FA setup initiated');
};

// POST /auth/2fa/verify
const verify2FA = async (req, res) => {
  const { code } = req.body;
  const pool = getPool();
  const result = await pool.request().input('id', req.user.id)
    .query('SELECT two_factor_secret FROM users WHERE id = @id');
  const user = result.recordset[0];
  const verified = speakeasy.totp.verify({ secret: user.two_factor_secret, encoding: 'base32', token: code, window: 1 });
  if (!verified) return errorResponse(res, 'Invalid 2FA code', 400);
  await pool.request().input('id', req.user.id).query('UPDATE users SET two_factor_enabled = 1 WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'ENABLE_2FA', entity: 'user', entityId: req.user.id, req });
  return successResponse(res, null, '2FA enabled successfully');
};

// DELETE /auth/2fa/disable
const disable2FA = async (req, res) => {
  const pool = getPool();
  await pool.request().input('id', req.user.id)
    .query('UPDATE users SET two_factor_enabled = 0, two_factor_secret = NULL WHERE id = @id');
  await logAudit({ userId: req.user.id, userEmail: req.user.email, action: 'DISABLE_2FA', entity: 'user', entityId: req.user.id, req });
  return successResponse(res, null, '2FA disabled');
};

// GET /auth/verify-email?token=xxx
const verifyEmail = async (req, res) => {
  const { token } = req.query;
  const pool = getPool();
  const result = await pool.request().input('token', token)
    .query('SELECT id FROM users WHERE email_verify_token = @token AND deleted_at IS NULL');
  if (!result.recordset.length) return errorResponse(res, 'Invalid verification token', 400);
  await pool.request().input('token', token)
    .query('UPDATE users SET is_verified = 1, email_verify_token = NULL WHERE email_verify_token = @token');
  return successResponse(res, null, 'Email verified successfully');
};

module.exports = { register, login, refreshToken, logout, forgotPassword, resetPassword, changePassword, getMe, updateMe, setup2FA, verify2FA, disable2FA, verifyEmail };
