const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/customerController');
const exportSvc = require('../services/exportService');
const { getPool } = require('../config/database');
const path = require('path');

/**
 * @swagger
 * /customers:
 *   get:
 *     summary: Lấy danh sách khách hàng
 *     tags: [Customers]
 *     responses:
 *       200:
 *         description: Danh sách khách hàng
 *   post:
 *     summary: Tạo khách hàng mới
 *     tags: [Customers]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [full_name, phone]
 *             properties:
 *               full_name: { type: string, example: Nguyễn Văn A }
 *               phone: { type: string, example: '0901234567' }
 *               email: { type: string, example: a@gmail.com }
 *               city: { type: string, example: Hà Nội }
 *     responses:
 *       201:
 *         description: Tạo khách hàng thành công
 *
 * /customers/export/excel:
 *   get:
 *     summary: Xuất danh sách khách hàng ra Excel
 *     tags: [Customers]
 *     responses:
 *       200:
 *         description: File Excel khách hàng
 *
 * /customers/{id}:
 *   get:
 *     summary: Lấy chi tiết khách hàng
 *     tags: [Customers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Chi tiết khách hàng
 *   put:
 *     summary: Cập nhật khách hàng
 *     tags: [Customers]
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
 *     summary: Xóa mềm khách hàng
 *     tags: [Customers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Xóa thành công
 *
 * /customers/{id}/orders:
 *   get:
 *     summary: Lấy danh sách đơn hàng của khách hàng
 *     tags: [Customers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Danh sách đơn hàng của khách hàng
 */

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

router.get('/', authenticate, authorize('admin', 'manager', 'user'), ctrl.getCustomers);
router.get('/:id', authenticate, authorize('admin', 'manager', 'user'), ctrl.getCustomerById);
router.get('/:id/orders', authenticate, authorize('admin', 'manager', 'user'), ctrl.getCustomerOrders);
router.post('/', authenticate, authorize('admin', 'manager'),
  [body('full_name').trim().notEmpty(), body('phone').trim().notEmpty()],
  validate, ctrl.createCustomer
);
router.put('/:id', authenticate, authorize('admin', 'manager'), ctrl.updateCustomer);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteCustomer);

module.exports = router;
