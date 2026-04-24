const { getPool } = require('../config/database');
const { successResponse, errorResponse, getPaginationParams } = require('../utils/response');

// GET /notifications
const getNotifications = async (req, res) => {
  const { page, limit, offset } = getPaginationParams(req.query);
  const { is_read } = req.query;
  const pool = getPool();

  let where = 'WHERE user_id = @user_id';
  const r = pool.request().input('user_id', req.user.id);
  if (is_read !== undefined) { where += ' AND is_read = @is_read'; r.input('is_read', is_read === 'true' ? 1 : 0); }

  const countResult = await r.query(`SELECT COUNT(*) as total FROM notifications ${where}`);
  const total = countResult.recordset[0].total;

  const r2 = pool.request().input('user_id', req.user.id);
  if (is_read !== undefined) r2.input('is_read', is_read === 'true' ? 1 : 0);
  r2.input('offset', offset).input('limit', limit);

  const dataResult = await r2.query(`
    SELECT * FROM notifications ${where}
    ORDER BY created_at DESC
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  const unreadResult = await pool.request().input('user_id', req.user.id)
    .query('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = @user_id AND is_read = 0');

  return res.json({
    success: true, message: 'Success', data: dataResult.recordset,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    unread_count: unreadResult.recordset[0].cnt
  });
};

// PATCH /notifications/:id/read
const markAsRead = async (req, res) => {
  const pool = getPool();
  await pool.request().input('id', parseInt(req.params.id)).input('user_id', req.user.id)
    .query('UPDATE notifications SET is_read = 1 WHERE id = @id AND user_id = @user_id');
  return successResponse(res, null, 'Notification marked as read');
};

// PATCH /notifications/read-all
const markAllAsRead = async (req, res) => {
  const pool = getPool();
  await pool.request().input('user_id', req.user.id)
    .query('UPDATE notifications SET is_read = 1 WHERE user_id = @user_id AND is_read = 0');
  return successResponse(res, null, 'All notifications marked as read');
};

// DELETE /notifications/:id
const deleteNotification = async (req, res) => {
  const pool = getPool();
  await pool.request().input('id', parseInt(req.params.id)).input('user_id', req.user.id)
    .query('DELETE FROM notifications WHERE id = @id AND user_id = @user_id');
  return successResponse(res, null, 'Notification deleted');
};

// POST /notifications/broadcast (admin)
const broadcastNotification = async (req, res) => {
  const { title, message, type, link, role } = req.body;
  const pool = getPool();

  let userQuery = 'SELECT id FROM users WHERE is_active = 1 AND deleted_at IS NULL';
  const r = pool.request();
  if (role) { userQuery += ' AND role = @role'; r.input('role', role); }

  const usersResult = await r.query(userQuery);
  const users = usersResult.recordset;

  for (const user of users) {
    await pool.request()
      .input('user_id', user.id).input('title', title).input('message', message)
      .input('type', type || 'info').input('link', link || null)
      .query('INSERT INTO notifications (user_id, title, message, type, link) VALUES (@user_id, @title, @message, @type, @link)');
  }

  return successResponse(res, { sent_to: users.length }, `Notification sent to ${users.length} users`);
};

const createNotification = async ({ userId, title, message, type = 'info', link = null, data = null }) => {
  try {
    const pool = getPool();
    await pool.request()
      .input('user_id', userId).input('title', title).input('message', message)
      .input('type', type).input('link', link)
      .input('data', data ? JSON.stringify(data) : null)
      .query('INSERT INTO notifications (user_id, title, message, type, link, data) VALUES (@user_id, @title, @message, @type, @link, @data)');
  } catch (err) { /* non-fatal */ }
};

module.exports = { getNotifications, markAsRead, markAllAsRead, deleteNotification, broadcastNotification, createNotification };
