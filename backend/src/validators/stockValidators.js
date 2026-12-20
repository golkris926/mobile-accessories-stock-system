import { body } from 'express-validator';

const productId = body('productId').notEmpty().withMessage('Select a product').isMongoId().withMessage('Invalid product');
const qty = body('quantity').isInt({ min: 1, max: 100000 }).withMessage('Quantity must be a whole number from 1 to 100000').toInt();
const note = body('note').optional({ checkFalsy: true }).trim().isLength({ max: 300 }).withMessage('Note is too long (max 300)');

export const stockInRules = [
  productId, qty,
  body('unitPrice').optional({ checkFalsy: true }).isFloat({ min: 0 }).withMessage('Purchase price must be 0 or more').toFloat(),
  body('updatePurchasePrice').optional().isBoolean().withMessage('Invalid option').toBoolean(),
  note,
];

export const stockOutRules = [
  productId, qty,
  body('reasonCode').isIn(['sale', 'damaged', 'lost', 'other']).withMessage('Select a reason: sale, damaged, lost or other'),
  note,
  body('note').if(body('reasonCode').equals('other')).trim().notEmpty().withMessage('Please describe the reason'),
];

export const adjustRules = [
  productId,
  body('actualStock').isInt({ min: 0, max: 1000000 }).withMessage('Physical stock must be a whole number, 0 or more').toInt(),
  body('reason').trim().notEmpty().withMessage('Adjustment reason is required').isLength({ max: 300 }).withMessage('Reason is too long (max 300)'),
];
