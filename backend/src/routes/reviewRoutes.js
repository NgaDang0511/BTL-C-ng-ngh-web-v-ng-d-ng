const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const { body, param, query } = require('express-validator');
const { validate } = require('../middleware/validate');
const {
  getReviews,
  getProductReviewStats,
  createReview,
  updateReview,
  approveReview,
  deleteReview
} = require('../controllers/reviewController');

/**
 * @swagger
 * tags:
 *   name: Reviews
 *   description: Quản lý đánh giá sản phẩm
 */

/**
 * @swagger
 * /reviews:
 *   get:
 *     summary: Lấy danh sách đánh giá
 *     tags: [Reviews]
 *     parameters:
 *       - in: query
 *         name: product_id
 *         schema:
 *           type: integer
 *       - in: query
 *         name: customer_id
 *         schema:
 *           type: integer
 *       - in: query
 *         name: is_approved
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Danh sách đánh giá
 */
router.get('/',
  [
    query('product_id').optional().isInt(),
    query('customer_id').optional().isInt(),
    query('is_approved').optional().isBoolean(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    validate
  ],
  getReviews
);

/**
 * @swagger
 * /reviews/products/{id}/stats:
 *   get:
 *     summary: Lấy thống kê đánh giá của sản phẩm
 *     tags: [Reviews]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Thống kê đánh giá
 */
router.get('/products/:id/stats',
  [
    param('id').isInt(),
    validate
  ],
  getProductReviewStats
);

/**
 * @swagger
 * /reviews:
 *   post:
 *     summary: Tạo đánh giá mới
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - product_id
 *               - rating
 *             properties:
 *               product_id:
 *                 type: integer
 *               order_id:
 *                 type: integer
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *               comment:
 *                 type: string
 *     responses:
 *       201:
 *         description: Đánh giá được tạo thành công
 */
router.post('/',
  authenticate,
  [
    body('product_id').isInt().withMessage('product_id phải là số nguyên'),
    body('order_id').optional().isInt(),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('rating phải từ 1 đến 5'),
    body('comment').optional().isString().trim(),
    validate
  ],
  createReview
);

/**
 * @swagger
 * /reviews/{id}:
 *   put:
 *     summary: Cập nhật đánh giá
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *               comment:
 *                 type: string
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 */
router.put('/:id',
  authenticate,
  [
    param('id').isInt(),
    body('rating').isInt({ min: 1, max: 5 }),
    body('comment').optional().isString().trim(),
    validate
  ],
  updateReview
);

/**
 * @swagger
 * /reviews/{id}/approve:
 *   patch:
 *     summary: Duyệt/Từ chối đánh giá (Admin)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               is_approved:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái thành công
 */
router.patch('/:id/approve',
  authenticate,
  authorize('admin', 'manager'),
  [
    param('id').isInt(),
    body('is_approved').isBoolean(),
    validate
  ],
  approveReview
);

/**
 * @swagger
 * /reviews/{id}:
 *   delete:
 *     summary: Xóa đánh giá
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Xóa thành công
 */
router.delete('/:id',
  authenticate,
  [
    param('id').isInt(),
    validate
  ],
  deleteReview
);

module.exports = router;
