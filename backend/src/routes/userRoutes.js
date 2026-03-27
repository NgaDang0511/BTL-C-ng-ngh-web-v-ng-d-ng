const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/userController');

router.get('/', authenticate, authorize('admin', 'manager'), ctrl.getUsers);
router.get('/:id', authenticate, authorize('admin', 'manager'), ctrl.getUserById);
router.post('/', authenticate, authorize('admin'),
  [
    body('full_name').trim().notEmpty(),
    body('email').isEmail().normalizeEmail(),
    body('role').optional().isIn(['admin', 'manager', 'user']),
  ],
  validate, ctrl.createUser
);
router.put('/:id', authenticate, authorize('admin', 'manager'),
  [body('role').optional().isIn(['admin', 'manager', 'user'])],
  validate, ctrl.updateUser
);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteUser);
router.post('/:id/reset-password', authenticate, authorize('admin'), ctrl.adminResetPassword);
router.patch('/:id/toggle-lock', authenticate, authorize('admin', 'manager'), ctrl.toggleLock);

module.exports = router;
