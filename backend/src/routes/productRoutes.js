const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/productController');
const exportSvc = require('../services/exportService');
const { uploadSingle } = require('../middleware/upload');
const { getPool } = require('../config/database');
const path = require('path');

/**
 * @swagger
 * /products:
 *   get:
 *     summary: Lấy danh sách sản phẩm có phân trang và lọc
 *     tags: [Products]
 *     security: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         example: 10
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         example: bánh kem
 *       - in: query
 *         name: category_id
 *         schema:
 *           type: integer
 *         example: 1
 *       - in: query
 *         name: is_active
 *         schema:
 *           type: boolean
 *         example: true
 *       - in: query
 *         name: is_featured
 *         schema:
 *           type: boolean
 *         example: false
 *       - in: query
 *         name: min_price
 *         schema:
 *           type: number
 *         example: 100000
 *       - in: query
 *         name: max_price
 *         schema:
 *           type: number
 *         example: 500000
 *       - in: query
 *         name: sort_by
 *         schema:
 *           type: string
 *         example: created_at
 *       - in: query
 *         name: sort_dir
 *         schema:
 *           type: string
 *           enum: [ASC, DESC]
 *         example: DESC
 *     responses:
 *       200:
 *         description: Danh sách sản phẩm
 *   post:
 *     summary: Tạo sản phẩm mới
 *     tags: [Products]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sku, name, slug, price]
 *             properties:
 *               sku:
 *                 type: string
 *                 example: BANH999
 *               name:
 *                 type: string
 *                 example: Bánh kem oreo
 *               slug:
 *                 type: string
 *                 example: banh-kem-oreo
 *               description:
 *                 type: string
 *                 example: Bánh kem oreo vị ngọt nhẹ
 *               category_id:
 *                 type: integer
 *                 example: 1
 *               price:
 *                 type: number
 *                 example: 250000
 *               cost_price:
 *                 type: number
 *                 example: 120000
 *               sale_price:
 *                 type: number
 *                 example: 230000
 *               unit:
 *                 type: string
 *                 example: cái
 *               stock_qty:
 *                 type: integer
 *                 example: 10
 *               min_stock:
 *                 type: integer
 *                 example: 3
 *               image_url:
 *                 type: string
 *                 example: https://example.com/cake.jpg
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *               is_active:
 *                 type: boolean
 *                 example: true
 *               is_featured:
 *                 type: boolean
 *                 example: true
 *               weight:
 *                 type: number
 *                 example: 1.2
 *               ingredients:
 *                 type: string
 *                 example: Bột mì, trứng, sữa
 *               allergens:
 *                 type: string
 *                 example: Sữa, gluten
 *               shelf_life_days:
 *                 type: integer
 *                 example: 3
 *     responses:
 *       201:
 *         description: Tạo sản phẩm thành công
 *       409:
 *         description: SKU hoặc slug đã tồn tại
 *
 * /products/export/excel:
 *   get:
 *     summary: Xuất danh sách sản phẩm ra Excel
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: File Excel sản phẩm
 *
 * /products/export/csv:
 *   get:
 *     summary: Xuất danh sách sản phẩm ra CSV
 *     tags: [Products]
 *     responses:
 *       200:
 *         description: File CSV sản phẩm
 *
 * /products/{id}:
 *   get:
 *     summary: Lấy chi tiết sản phẩm theo ID
 *     tags: [Products]
 *     security: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Chi tiết sản phẩm
 *       404:
 *         description: Không tìm thấy sản phẩm
 *   put:
 *     summary: Cập nhật sản phẩm
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Bánh kem oreo size M
 *               price:
 *                 type: number
 *                 example: 280000
 *               stock_qty:
 *                 type: integer
 *                 example: 15
 *               is_active:
 *                 type: boolean
 *                 example: true
 *               change_reason:
 *                 type: string
 *                 example: Cập nhật giá bán mới
 *     responses:
 *       200:
 *         description: Cập nhật sản phẩm thành công
 *   delete:
 *     summary: Xóa mềm sản phẩm
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Xóa sản phẩm thành công
 *
 * /products/{id}/versions:
 *   get:
 *     summary: Lấy lịch sử phiên bản sản phẩm
 *     tags: [Products]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Danh sách phiên bản sản phẩm
 *
 * /products/{id}/stock:
 *   patch:
 *     summary: Cập nhật tồn kho sản phẩm
 *     tags: [Products]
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
 *             required: [adjustment]
 *             properties:
 *               adjustment:
 *                 type: integer
 *                 example: 5
 *               reason:
 *                 type: string
 *                 example: Nhập thêm hàng
 *     responses:
 *       200:
 *         description: Cập nhật tồn kho thành công
 */

router.get('/export/excel', authenticate, authorize('admin', 'manager', 'user'), async (req, res) => {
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

router.get('/', ctrl.getProducts);
router.get('/:id', ctrl.getProductById);
router.get('/:id/versions', authenticate, authorize('admin', 'manager'), ctrl.getProductVersions);

router.post('/', authenticate, authorize('admin', 'manager'), uploadSingle('image'),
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

module.exports = router;
