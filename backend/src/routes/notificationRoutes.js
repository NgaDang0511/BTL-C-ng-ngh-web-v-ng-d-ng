const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/notificationController');

router.get('/', authenticate, ctrl.getNotifications);
router.patch('/read-all', authenticate, ctrl.markAllAsRead);
router.patch('/:id/read', authenticate, ctrl.markAsRead);
router.delete('/:id', authenticate, ctrl.deleteNotification);
router.post('/broadcast', authenticate, authorize('admin', 'manager'), ctrl.broadcastNotification);

module.exports = router;
