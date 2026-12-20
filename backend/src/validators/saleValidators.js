import { body } from 'express-validator';

export const saleRules = [
  body('customer').optional({ checkFalsy: true }).isMongoId().withMessage('Invalid customer'),
  body('customerName').optional({ checkFalsy: true }).trim().isLength({ max: 100 }).withMessage('Customer name is too long'),
  body('items').isArray({ min: 1, max: 100 }).withMessage('Add at least one product (maximum 100)'),
  body('items.*.product').isMongoId().withMessage('Invalid product in items'),
  body('items.*.quantity').isInt({ min: 1, max: 100000 }).withMessage('Each quantity must be a whole number from 1 to 100000').toInt(),
  body('items.*.discount').optional({ checkFalsy: true }).isFloat({ min: 0, max: 10000000 }).withMessage('Discount must be 0 or more').toFloat(),
  body('paymentMethod').optional().isIn(['cash', 'upi', 'card', 'other']).withMessage('Payment method must be cash, UPI, card or other'),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }).withMessage('Notes are too long (max 500)'),
];

export const cancelSaleRules = [
  body('reason').trim().notEmpty().withMessage('Cancellation reason is required').isLength({ max: 300 }).withMessage('Reason is too long (max 300)'),
];
