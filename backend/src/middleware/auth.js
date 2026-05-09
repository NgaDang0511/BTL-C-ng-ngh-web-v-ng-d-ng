const jwt = require('jsonwebtoken');
const { getPool } = require('../config/database');
const logger = require('../utils/logger');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const pool = getPool();
    const result = await pool.request()
      .input('id', decoded.id)
      .query('SELECT id, full_name, email, role, is_active, two_factor_enabled FROM users WHERE id = @id AND deleted_at IS NULL');

    if (!result.recordset.length) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }
    const user = result.recordset[0];
    if (!user.is_active) {
      return res.status(401).json({ success: false, message: 'Account is disabled' });
    }
    let customerId = decoded.customer_id || null;
    if (!customerId) {
      const customerResult = await pool.request()
        .input('email', user.email)
        .query('SELECT TOP 1 id FROM customers WHERE email = @email AND deleted_at IS NULL');
      customerId = customerResult.recordset[0]?.id || null;
    }

    req.user = {
      ...user,
      customer_id: customerId
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }
    logger.error('Auth middleware error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required roles: ${roles.join(', ')}`,
      });
    }
    next();
  };
};

const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const pool = getPool();
    const result = await pool.request()
      .input('id', decoded.id)
      .query('SELECT id, full_name, email, role FROM users WHERE id = @id AND deleted_at IS NULL AND is_active = 1');
    if (result.recordset.length) req.user = result.recordset[0];
  } catch { /* ignore */ }
  next();
};

module.exports = { authenticate, authorize, optionalAuth };
