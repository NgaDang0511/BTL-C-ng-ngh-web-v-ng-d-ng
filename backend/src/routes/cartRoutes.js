const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const ctrl = require('../controllers/cartController');

/**
 * @swagger
 * /cart:
 *   get:
 *     summary: Lấy giỏ hàng của người dùng hiện tại
 *     tags: [Cart]
 *     responses:
 *       200:
 *         description: Trả về giỏ hàng hiện tại
 *   delete:
 *     summary: Xóa toàn bộ giỏ hàng
 *     tags: [Cart]
 *     responses:
 *       200:
 *         description: Giỏ hàng đã được xóa
 */

/**
 * @swagger
 * /cart/items:
 *   post:
 *     summary: Thêm sản phẩm vào giỏ hàng
 *     tags: [Cart]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [san_pham_id]
 *             properties:
 *               san_pham_id:
 *                 type: integer
 *                 example: 1
 *               so_luong:
 *                 type: integer
 *                 example: 2
 *     responses:
 *       201:
 *         description: Thêm vào giỏ hàng thành công
 */

/**
 * @swagger
 * /cart/items/{itemId}:
 *   put:
 *     summary: Cập nhật số lượng sản phẩm trong giỏ hàng
 *     tags: [Cart]
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [so_luong]
 *             properties:
 *               so_luong:
 *                 type: integer
 *                 example: 3
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 *   delete:
 *     summary: Xóa một sản phẩm khỏi giỏ hàng
 *     tags: [Cart]
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Xóa thành công
 */

router.use(authenticate);

router.get('/', ctrl.getMyCart);
router.post('/items',
  [
    body('san_pham_id').isInt({ min: 1 }).withMessage('san_pham_id khong hop le'),
    body('so_luong').optional().isInt({ min: 1 }).withMessage('so_luong phai lon hon 0'),
  ],
  validate,
  ctrl.addToCart
);
router.put('/items/:itemId',
  [body('so_luong').isInt({ min: 1 }).withMessage('so_luong phai lon hon 0')],
  validate,
  ctrl.updateCartItem
);
router.delete('/items/:itemId', ctrl.removeCartItem);
router.delete('/', ctrl.clearCart);

module.exports = router;
