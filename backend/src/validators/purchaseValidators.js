import { body } from 'express-validator';

export const purchaseRules = [
  body('supplier').notEmpty().withMessage('Select a supplier').isMongoId().withMessage('Invalid supplier'),
  body('items').isArray({ min: 1, max: 100 }).withMessage('Add at least one product (maximum 100)'),
  body('items.*.product').isMongoId().withMessage('Invalid product in items'),
  body('items.*.quantity').isInt({ min: 1, max: 100000 }).withMessage('Each quantity must be a whole number from 1 to 100000').toInt(),
  body('items.*.unitPrice').isFloat({ min: 0, max: 10000000 }).withMessage('Each unit price must be 0 or more').toFloat(),
  body('items.*.gstPercent').optional({ checkFalsy: true }).isFloat({ min: 0, max: 100 }).withMessage('GST must be between 0 and 100').toFloat(),
  body('supplierInvoiceNo').optional({ checkFalsy: true }).trim().isLength({ max: 50 }).withMessage('Supplier invoice number is too long'),
  body('date').optional({ checkFalsy: true }).isISO8601().withMessage('Invalid date'),
  body('paidAmount').optional({ checkFalsy: true }).isFloat({ min: 0 }).withMessage('Paid amount must be 0 or more').toFloat(),
  body('paymentMethod').optional().isIn(['cash', 'upi', 'card', 'bank', 'credit', 'other']).withMessage('Invalid payment method'),
  body('updateProductPrices').optional().isBoolean().withMessage('Invalid option').toBoolean(),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }).withMessage('Notes are too long (max 500)'),
];

export const paymentRules = [
  body('amount').isFloat({ min: 0.01 }).withMessage('Payment amount must be greater than 0').toFloat(),
  body('method').optional().isIn(['cash', 'upi', 'card', 'bank', 'other']).withMessage('Invalid payment method'),
  body('note').optional({ checkFalsy: true }).trim().isLength({ max: 200 }).withMessage('Note is too long'),
];

export const cancelRules = [
  body('reason').trim().notEmpty().withMessage('Cancellation reason is required').isLength({ max: 300 }).withMessage('Reason is too long (max 300)'),
];
