const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/userController');

/**
 * @swagger
 * /users:
 *   get:
 *     summary: Lấy danh sách người dùng
 *     tags: [Users]
 *     responses:
 *       200:
 *         description: Danh sách người dùng
 *   post:
 *     summary: Tạo người dùng mới
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [full_name, email]
 *             properties:
 *               full_name: { type: string, example: Nhân viên bán hàng }
 *               email: { type: string, example: staff@gmail.com }
 *               password: { type: string, example: Staff@123456 }
 *               role: { type: string, example: manager }
 *     responses:
 *       201:
 *         description: Tạo người dùng thành công
 */

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Lấy chi tiết người dùng
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Chi tiết người dùng
 *   put:
 *     summary: Cập nhật người dùng
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 *   delete:
 *     summary: Xóa mềm người dùng
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Xóa thành công
 * /users/{id}/reset-password:
 *   post:
 *     summary: Admin đặt lại mật khẩu người dùng
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Đặt lại mật khẩu thành công
 * /users/{id}/toggle-lock:
 *   patch:
 *     summary: Khóa hoặc mở khóa người dùng
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái khóa thành công
 */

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
