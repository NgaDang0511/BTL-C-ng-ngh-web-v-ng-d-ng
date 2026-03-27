const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/customerController');
const exportSvc = require('../services/exportService');
const { getPool } = require('../config/database');
const path = require('path');

router.get('/', authenticate, authorize('admin', 'manager'), ctrl.getCustomers);
router.get('/:id', authenticate, authorize('admin', 'manager'), ctrl.getCustomerById);
router.get('/:id/orders', authenticate, authorize('admin', 'manager'), ctrl.getCustomerOrders);
router.post('/', authenticate, authorize('admin', 'manager'),
  [body('full_name').trim().notEmpty(), body('phone').trim().notEmpty()],
  validate, ctrl.createCustomer
);
router.put('/:id', authenticate, authorize('admin', 'manager'), ctrl.updateCustomer);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteCustomer);

router.get('/export/excel', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.request().query(`
      SELECT c.*, (SELECT COUNT(*) FROM orders WHERE customer_id = c.id AND deleted_at IS NULL) as order_count
      FROM customers c WHERE c.deleted_at IS NULL ORDER BY c.total_spent DESC
    `);
    const filePath = await exportSvc.exportCustomersExcel(result.recordset);
    res.download(filePath, path.basename(filePath));
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
