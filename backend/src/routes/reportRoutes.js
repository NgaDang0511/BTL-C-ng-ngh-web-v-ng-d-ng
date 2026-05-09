const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/reportController');
const exportSvc = require('../services/exportService');
const path = require('path');

/**
 * @swagger
 * /reports/dashboard:
 *   get:
 *     summary: Lấy dữ liệu tổng quan dashboard
 *     tags: [Reports]
 *     responses:
 *       200:
 *         description: Dữ liệu dashboard
 *
 * /reports/revenue:
 *   get:
 *     summary: Báo cáo doanh thu
 *     tags: [Reports]
 *     responses:
 *       200:
 *         description: Báo cáo doanh thu
 *
 * /reports/products:
 *   get:
 *     summary: Báo cáo sản phẩm
 *     tags: [Reports]
 *     responses:
 *       200:
 *         description: Báo cáo sản phẩm
 *
 * /reports/customers:
 *   get:
 *     summary: Báo cáo khách hàng
 *     tags: [Reports]
 *     responses:
 *       200:
 *         description: Báo cáo khách hàng
 *
 * /reports/inventory:
 *   get:
 *     summary: Báo cáo tồn kho
 *     tags: [Reports]
 *     responses:
 *       200:
 *         description: Báo cáo tồn kho
 *
 * /reports/audit-logs:
 *   get:
 *     summary: Lấy nhật ký hoạt động
 *     tags: [Reports]
 *     responses:
 *       200:
 *         description: Danh sách audit logs
 *
 * /reports/revenue/pdf:
 *   get:
 *     summary: Xuất báo cáo doanh thu PDF
 *     tags: [Reports]
 *     responses:
 *       200:
 *         description: File PDF báo cáo doanh thu
 */

router.get('/dashboard', authenticate, ctrl.getDashboard);
router.get('/revenue', authenticate, authorize('admin', 'manager'), ctrl.getRevenueReport);
router.get('/products', authenticate, authorize('admin', 'manager'), ctrl.getProductReport);
router.get('/customers', authenticate, authorize('admin', 'manager'), ctrl.getCustomerReport);
router.get('/inventory', authenticate, authorize('admin', 'manager'), ctrl.getInventoryReport);
router.get('/audit-logs', authenticate, authorize('admin'), ctrl.getAuditLogs);

router.get('/revenue/pdf', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const { from_date, to_date } = req.query;
    const { getPool } = require('../config/database');
    const pool = getPool();
    const r = pool.request();
    let where = "WHERE o.status = 'completed' AND o.deleted_at IS NULL";
    if (from_date) { where += ' AND o.created_at >= @from_date'; r.input('from_date', new Date(from_date)); }
    if (to_date) { where += ' AND o.created_at <= @to_date'; r.input('to_date', new Date(to_date)); }
    const result = await r.query(`
      SELECT FORMAT(o.created_at, 'yyyy-MM-dd') as period, COUNT(*) as order_count,
        SUM(o.total_amount) as revenue, AVG(o.total_amount) as avg_order_value
      FROM orders o ${where}
      GROUP BY FORMAT(o.created_at, 'yyyy-MM-dd') ORDER BY period ASC
    `);
    const period = `${from_date || 'Tất cả'} đến ${to_date || 'hiện tại'}`;
    const filePath = await exportSvc.exportRevenuePDF(result.recordset, period);
    res.download(filePath, path.basename(filePath));
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
