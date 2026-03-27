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
 *     summary: Đăng ký tài khoản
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
 *               full_name: { type: string, example: Nguyễn Văn A }
 *               email: { type: string, format: email }
 *               phone: { type: string, example: '0901234567' }
 *               password: { type: string, minLength: 8 }
 *               address: { type: string }
 *     responses:
 *       201: { description: Đăng ký thành công }
 *       409: { description: Email đã tồn tại }
 *       422: { description: Lỗi validation }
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

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Đăng nhập
 *     tags: [Auth]
 *     security: []
 */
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

// 2FA
router.post('/2fa/setup', authenticate, ctrl.setup2FA);
router.post('/2fa/verify', authenticate, [body('code').isLength({ min: 6, max: 6 })], validate, ctrl.verify2FA);
router.delete('/2fa/disable', authenticate, ctrl.disable2FA);

module.exports = router;
