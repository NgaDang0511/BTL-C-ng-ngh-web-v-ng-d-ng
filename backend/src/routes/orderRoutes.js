const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/orderController');
const exportSvc = require('../services/exportService');
const { getPool } = require('../config/database');
const path = require('path');

/**
 * @swagger
 * /orders:
 *   get:
 *     summary: Lấy danh sách đơn hàng
 *     tags: [Orders]
 *     responses:
 *       200:
 *         description: Danh sách đơn hàng
 *   post:
 *     summary: Tạo đơn hàng mới
 *     tags: [Orders]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               customer_name: { type: string, example: Nguyễn Văn A }
 *               customer_phone: { type: string, example: '0901234567' }
 *               customer_address: { type: string, example: Hà Nội }
 *               payment_method: { type: string, example: cash }
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     product_id: { type: integer, example: 1 }
 *                     quantity: { type: integer, example: 2 }
 *     responses:
 *       201:
 *         description: Tạo đơn hàng thành công
 *
 * /orders/export/excel:
 *   get:
 *     summary: Xuất danh sách đơn hàng ra Excel
 *     tags: [Orders]
 *     responses:
 *       200:
 *         description: File Excel đơn hàng
 *
 * /orders/{id}/invoice:
 *   get:
 *     summary: Xuất hóa đơn PDF
 *     tags: [Orders]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: File PDF hóa đơn
 *
 * /orders/{id}:
 *   get:
 *     summary: Lấy chi tiết đơn hàng
 *     tags: [Orders]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Chi tiết đơn hàng
 *   delete:
 *     summary: Xóa mềm đơn hàng
 *     tags: [Orders]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Xóa đơn hàng thành công
 *
 * /orders/{id}/status:
 *   patch:
 *     summary: Cập nhật trạng thái đơn hàng
 *     tags: [Orders]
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
 *             required: [status]
 *             properties:
 *               status: { type: string, example: confirmed }
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái thành công
 *
 * /orders/{id}/payment:
 *   patch:
 *     summary: Cập nhật trạng thái thanh toán
 *     tags: [Orders]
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
 *             required: [payment_status]
 *             properties:
 *               payment_status: { type: string, example: paid }
 *     responses:
 *       200:
 *         description: Cập nhật thanh toán thành công
 */

router.get('/export/excel', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.request().query('SELECT * FROM orders WHERE deleted_at IS NULL ORDER BY created_at DESC');
    const filePath = await exportSvc.exportOrdersExcel(result.recordset);
    res.download(filePath, path.basename(filePath));
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/:id/invoice', authenticate, async (req, res) => {
  try {
    const pool = getPool();
    const id = parseInt(req.params.id);
    const orderResult = await pool.request().input('id', id)
      .query('SELECT * FROM orders WHERE id = @id AND deleted_at IS NULL');
    if (!orderResult.recordset.length) return res.status(404).json({ success: false, message: 'Order not found' });
    const order = orderResult.recordset[0];
    if (req.user.role === 'user' && order.created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const itemsResult = await pool.request().input('id', id)
      .query('SELECT * FROM order_items WHERE order_id = @id');
    const filePath = await exportSvc.exportOrderPDF(order, itemsResult.recordset);
    res.download(filePath, path.basename(filePath));
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/', authenticate, authorize('admin', 'manager', 'user'), ctrl.getOrders);
router.get('/:id', authenticate, authorize('admin', 'manager', 'user'), ctrl.getOrderById);
router.post('/', authenticate,
  [
    body('items').isArray({ min: 1 }).withMessage('Items must be a non-empty array'),
    body('items.*.product_id').isInt({ min: 1 }),
    body('items.*.quantity').isInt({ min: 1 }),
  ],
  validate, ctrl.createOrder
);
router.patch('/:id/status', authenticate, authorize('admin', 'manager'),
  [body('status').notEmpty()], validate, ctrl.updateOrderStatus
);
router.patch('/:id/payment', authenticate, authorize('admin', 'manager'),
  [body('payment_status').notEmpty()], validate, ctrl.updatePaymentStatus
);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteOrder);

module.exports = router;
