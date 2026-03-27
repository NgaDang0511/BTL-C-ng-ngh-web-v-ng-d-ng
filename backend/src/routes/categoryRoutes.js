const router = require('express').Router();
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/categoryController');

router.get('/', ctrl.getCategories);
router.get('/:id', ctrl.getCategoryById);
router.post('/', authenticate, authorize('admin', 'manager'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('slug').trim().notEmpty().withMessage('Slug is required'),
  ],
  validate, ctrl.createCategory
);
router.put('/:id', authenticate, authorize('admin', 'manager'),
  [body('name').optional().trim().notEmpty(), body('slug').optional().trim().notEmpty()],
  validate, ctrl.updateCategory
);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteCategory);

module.exports = router;
