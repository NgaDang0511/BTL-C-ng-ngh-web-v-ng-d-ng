const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/productController');
const exportSvc = require('../services/exportService');
const { getPool } = require('../config/database');
const path = require('path');

router.get('/', ctrl.getProducts);
router.get('/:id', ctrl.getProductById);
router.get('/:id/versions', authenticate, authorize('admin', 'manager'), ctrl.getProductVersions);

router.post('/', authenticate, authorize('admin', 'manager'),
  [
    body('sku').trim().notEmpty().withMessage('SKU is required'),
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('slug').trim().notEmpty().withMessage('Slug is required'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  ],
  validate, ctrl.createProduct
);

router.put('/:id', authenticate, authorize('admin', 'manager'),
  [body('price').optional().isFloat({ min: 0 })],
  validate, ctrl.updateProduct
);

router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteProduct);
router.patch('/:id/stock', authenticate, authorize('admin', 'manager'),
  [body('adjustment').isInt().withMessage('Adjustment must be an integer')],
  validate, ctrl.updateStock
);

// Export products
router.get('/export/excel', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.request().query(`
      SELECT p.*, c.name as category_name FROM products p
      LEFT JOIN categories c ON p.category_id = c.id WHERE p.deleted_at IS NULL
    `);
    const filePath = await exportSvc.exportProductsExcel(result.recordset);
    res.download(filePath, path.basename(filePath));
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/export/csv', authenticate, authorize('admin', 'manager'), async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.request().query('SELECT id, sku, name, price, stock_qty, is_active, created_at FROM products WHERE deleted_at IS NULL');
    const columns = [
      { key: 'id', header: 'ID' }, { key: 'sku', header: 'SKU' }, { key: 'name', header: 'Tên sản phẩm' },
      { key: 'price', header: 'Giá' }, { key: 'stock_qty', header: 'Tồn kho' },
    ];
    const filePath = await exportSvc.exportToCSV(result.recordset, columns, `products_${Date.now()}.csv`);
    res.download(filePath, path.basename(filePath));
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
