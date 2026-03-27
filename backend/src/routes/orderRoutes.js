const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/orderController');
const exportSvc = require('../services/exportService');
const { getPool } = require('../config/database');
const path = require('path');

router.get('/', authenticate, ctrl.getOrders);
router.get('/:id', authenticate, ctrl.getOrderById);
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

// Export invoice PDF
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

// Export orders Excel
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

module.exports = router;
