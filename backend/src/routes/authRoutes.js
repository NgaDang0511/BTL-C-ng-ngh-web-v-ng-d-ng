const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const ctrl = require('../controllers/authController');

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Xác thực và phân quyền
 */

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Đăng ký tài khoản mới
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [full_name, email, password]
 *             properties:
 *               full_name:
 *                 type: string
 *                 example: Nguyễn Văn A
 *               email:
 *                 type: string
 *                 format: email
 *                 example: nguyenvana@gmail.com
 *               phone:
 *                 type: string
 *                 example: 0901234567
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: User@123456
 *               address:
 *                 type: string
 *                 example: Hà Nội
 *     responses:
 *       201:
 *         description: Đăng ký thành công
 *       409:
 *         description: Email đã tồn tại
 *       422:
 *         description: Dữ liệu không hợp lệ
 *
 * /auth/login:
 *   post:
 *     summary: Đăng nhập hệ thống
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@tiembanhngot.vn
 *               password:
 *                 type: string
 *                 example: Admin@123456
 *     responses:
 *       200:
 *         description: Đăng nhập thành công
 *       401:
 *         description: Sai thông tin đăng nhập
 *
 * /auth/refresh-token:
 *   post:
 *     summary: Làm mới access token
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 example: your_refresh_token
 *     responses:
 *       200:
 *         description: Làm mới token thành công
 *
 * /auth/logout:
 *   post:
 *     summary: Đăng xuất tài khoản hiện tại
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Đăng xuất thành công
 *
 * /auth/forgot-password:
 *   post:
 *     summary: Gửi yêu cầu quên mật khẩu
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@gmail.com
 *     responses:
 *       200:
 *         description: Đã tiếp nhận yêu cầu quên mật khẩu
 *
 * /auth/reset-password:
 *   post:
 *     summary: Đặt lại mật khẩu bằng token
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token:
 *                 type: string
 *                 example: reset_token_here
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: NewPass@123
 *     responses:
 *       200:
 *         description: Đặt lại mật khẩu thành công
 *
 * /auth/change-password:
 *   post:
 *     summary: Đổi mật khẩu khi đã đăng nhập
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [current_password, new_password]
 *             properties:
 *               current_password:
 *                 type: string
 *                 example: Admin@123456
 *               new_password:
 *                 type: string
 *                 minLength: 8
 *                 example: Admin@654321
 *     responses:
 *       200:
 *         description: Đổi mật khẩu thành công
 *
 * /auth/me:
 *   get:
 *     summary: Lấy thông tin người dùng hiện tại
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Thông tin người dùng hiện tại
 *   put:
 *     summary: Cập nhật hồ sơ người dùng hiện tại
 *     tags: [Auth]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               full_name:
 *                 type: string
 *                 example: Nguyễn Văn A Updated
 *               phone:
 *                 type: string
 *                 example: 0909999999
 *               address:
 *                 type: string
 *                 example: TP. Hồ Chí Minh
 *     responses:
 *       200:
 *         description: Cập nhật hồ sơ thành công
 *
 * /auth/verify-email:
 *   get:
 *     summary: Xác thực email bằng token
 *     tags: [Auth]
 *     security: []
 *     parameters:
 *       - in: query
 *         name: token
 *         schema:
 *           type: string
 *         required: true
 *         description: Token xác thực email
 *     responses:
 *       200:
 *         description: Xác thực email thành công
 *
 * /auth/2fa/setup:
 *   post:
 *     summary: Thiết lập 2FA cho tài khoản
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Tạo secret 2FA thành công
 *
 * /auth/2fa/verify:
 *   post:
 *     summary: Xác minh mã 2FA
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code]
 *             properties:
 *               code:
 *                 type: string
 *                 example: 123456
 *     responses:
 *       200:
 *         description: Xác minh 2FA thành công
 *
 * /auth/2fa/disable:
 *   delete:
 *     summary: Tắt 2FA cho tài khoản
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Tắt 2FA thành công
 */
router.post('/register',
  [
    body('full_name').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('phone').optional().matches(/^[0-9+\-\s]{8,15}$/).withMessage('Invalid phone format'),
  ],
  validate, ctrl.register
);

router.post('/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  validate, ctrl.login
);

router.post('/refresh-token', ctrl.refreshToken);
router.post('/logout', authenticate, ctrl.logout);
router.post('/forgot-password', [body('email').isEmail().normalizeEmail()], validate, ctrl.forgotPassword);
router.post('/reset-password',
  [body('token').notEmpty(), body('password').isLength({ min: 8 })],
  validate, ctrl.resetPassword
);
router.post('/change-password',
  authenticate,
  [body('current_password').notEmpty(), body('new_password').isLength({ min: 8 })],
  validate, ctrl.changePassword
);
router.get('/me', authenticate, ctrl.getMe);
router.put('/me', authenticate,
  [body('full_name').optional().trim().notEmpty()],
  validate, ctrl.updateMe
);
router.get('/verify-email', ctrl.verifyEmail);
router.post('/2fa/setup', authenticate, ctrl.setup2FA);
router.post('/2fa/verify', authenticate, [body('code').isLength({ min: 6, max: 6 })], validate, ctrl.verify2FA);
router.delete('/2fa/disable', authenticate, ctrl.disable2FA);

module.exports = router;
