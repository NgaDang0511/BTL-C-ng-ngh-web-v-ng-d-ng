const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/notificationController');

/**
 * @swagger
 * /notifications:
 *   get:
 *     summary: Lấy danh sách thông báo của người dùng hiện tại
 *     tags: [Notifications]
 *     responses:
 *       200:
 *         description: Danh sách thông báo
 *
 * /notifications/read-all:
 *   patch:
 *     summary: Đánh dấu đã đọc tất cả thông báo
 *     tags: [Notifications]
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 *
 * /notifications/{id}/read:
 *   patch:
 *     summary: Đánh dấu đã đọc một thông báo
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 *
 * /notifications/{id}:
 *   delete:
 *     summary: Xóa thông báo
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Xóa thông báo thành công
 *
 * /notifications/broadcast:
 *   post:
 *     summary: Gửi thông báo broadcast cho nhiều người dùng
 *     tags: [Notifications]
 *     responses:
 *       200:
 *         description: Gửi thông báo thành công
 */

router.get('/', authenticate, ctrl.getNotifications);
router.patch('/read-all', authenticate, ctrl.markAllAsRead);
router.patch('/:id/read', authenticate, ctrl.markAsRead);
router.delete('/:id', authenticate, ctrl.deleteNotification);
router.post('/broadcast', authenticate, authorize('admin', 'manager'), ctrl.broadcastNotification);

module.exports = router;
