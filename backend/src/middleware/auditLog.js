const { getPool } = require('../config/database');
const logger = require('../utils/logger');

const auditLog = (action, entity) => {
  return async (req, res, next) => {
    const originalJson = res.json.bind(res);
    const startTime = Date.now();

    res.json = async function (body) {
      try {
        const pool = getPool();
        const entityId = req.params.id || (body && body.data && body.data.id) || null;
        const status = res.statusCode < 400 ? 'success' : 'failed';

        await pool.request()
          .input('user_id', req.user ? req.user.id : null)
          .input('user_email', req.user ? req.user.email : 'anonymous')
          .input('action', action)
          .input('entity', entity)
          .input('entity_id', entityId ? String(entityId) : null)
          .input('new_data', body ? JSON.stringify(body).substring(0, 4000) : null)
          .input('ip_address', req.ip || req.connection.remoteAddress)
          .input('user_agent', req.get('user-agent') || '')
          .input('status', status)
          .query(`
            INSERT INTO audit_logs (user_id, user_email, action, entity, entity_id, new_data, ip_address, user_agent, status)
            VALUES (@user_id, @user_email, @action, @entity, @entity_id, @new_data, @ip_address, @user_agent, @status)
          `);
      } catch (err) {
        logger.error('Audit log error:', err.message);
      }
      return originalJson(body);
    };
    next();
  };
};

const logAudit = async ({ userId, userEmail, action, entity, entityId, oldData, newData, req, status = 'success', errorMessage = null }) => {
  try {
    const pool = getPool();
    await pool.request()
      .input('user_id', userId || null)
      .input('user_email', userEmail || 'system')
      .input('action', action)
      .input('entity', entity)
      .input('entity_id', entityId ? String(entityId) : null)
      .input('old_data', oldData ? JSON.stringify(oldData).substring(0, 4000) : null)
      .input('new_data', newData ? JSON.stringify(newData).substring(0, 4000) : null)
      .input('ip_address', req ? (req.ip || req.connection?.remoteAddress || '') : '')
      .input('user_agent', req ? (req.get('user-agent') || '') : '')
      .input('status', status)
      .input('error_message', errorMessage)
      .query(`
        INSERT INTO audit_logs (user_id, user_email, action, entity, entity_id, old_data, new_data, ip_address, user_agent, status, error_message)
        VALUES (@user_id, @user_email, @action, @entity, @entity_id, @old_data, @new_data, @ip_address, @user_agent, @status, @error_message)
      `);
  } catch (err) {
    logger.error('logAudit error:', err.message);
  }
};

module.exports = { auditLog, logAudit };
