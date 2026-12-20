import { body } from 'express-validator';

const optionalId = (f, label) => body(f).optional({ checkFalsy: true }).isMongoId().withMessage(`Invalid ${label}`);
const money = (f, label) => body(f).isFloat({ min: 0 }).withMessage(`${label} must be a number, 0 or more`).toFloat();

export const productRules = [
  body('name').trim().notEmpty().withMessage('Product name is required').isLength({ max: 150 }).withMessage('Name is too long (max 150)'),
  body('sku').trim().notEmpty().withMessage('SKU is required').matches(/^[A-Za-z0-9\-_./]+$/).withMessage('SKU can only contain letters, numbers and - _ . /').isLength({ max: 50 }),
  body('category').notEmpty().withMessage('Category is required').isMongoId().withMessage('Invalid category'),
  optionalId('brand', 'brand'),
  optionalId('supplier', 'supplier'),
  money('purchasePrice', 'Purchase price'),
  money('sellingPrice', 'Selling price'),
  money('mrp', 'MRP'),
  body('sellingPrice').custom((v, { req }) => Number(v) <= Number(req.body.mrp)).withMessage('Selling price cannot be higher than MRP'),
  body('discount').optional({ checkFalsy: true }).isFloat({ min: 0, max: 100 }).withMessage('Discount must be between 0 and 100').toFloat(),
  body('gstPercent').optional({ checkFalsy: true }).isFloat({ min: 0, max: 100 }).withMessage('GST must be between 0 and 100').toFloat(),
  body('currentStock').optional({ checkFalsy: true }).isInt({ min: 0 }).withMessage('Opening stock must be a whole number, 0 or more').toInt(),
  body('minStockLevel').optional({ checkFalsy: true }).isInt({ min: 0 }).withMessage('Minimum stock must be a whole number, 0 or more').toInt(),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }).withMessage('Description is too long (max 1000)'),
];
