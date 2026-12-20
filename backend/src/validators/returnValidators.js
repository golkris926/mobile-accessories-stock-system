import { body } from 'express-validator';

export const returnRules = [
  body('type').isIn(['customer', 'supplier']).withMessage('Return type must be customer or supplier'),
  body('sale').if(body('type').equals('customer')).notEmpty().withMessage('Select the sale being returned').bail().isMongoId().withMessage('Invalid sale'),
  body('supplier').if(body('type').equals('supplier')).notEmpty().withMessage('Select a supplier').bail().isMongoId().withMessage('Invalid supplier'),
  body('items').isArray({ min: 1, max: 100 }).withMessage('Add at least one item to return (maximum 100)'),
  body('items.*.product').isMongoId().withMessage('Invalid product in items'),
  body('items.*.quantity').isInt({ min: 1, max: 100000 }).withMessage('Each quantity must be a whole number of at least 1').toInt(),
  body('items.*.condition').optional().isIn(['good', 'damaged', 'defective']).withMessage('Condition must be good, damaged or defective'),
  body('items.*.unitPrice').optional({ checkFalsy: true }).isFloat({ min: 0 }).withMessage('Unit price must be 0 or more').toFloat(),
  body('reason').trim().notEmpty().withMessage('Return reason is required').isLength({ max: 300 }).withMessage('Reason is too long (max 300)'),
  body('refundAmount').optional({ checkFalsy: true }).isFloat({ min: 0 }).withMessage('Refund must be 0 or more').toFloat(),
  body('refundMethod').optional().isIn(['cash', 'upi', 'card', 'bank', 'credit', 'other']).withMessage('Invalid refund method'),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }).withMessage('Notes are too long (max 500)'),
];

export const expenseRules = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 150 }).withMessage('Title is too long (max 150)'),
  body('category').optional().isIn(['rent', 'salary', 'electricity', 'transport', 'maintenance', 'marketing', 'other']).withMessage('Invalid category'),
  body('amount').isFloat({ min: 0.01, max: 100000000 }).withMessage('Amount must be greater than 0').toFloat(),
  body('paymentMethod').optional().isIn(['cash', 'upi', 'card', 'bank', 'other']).withMessage('Invalid payment method'),
  body('date').optional({ checkFalsy: true }).isISO8601().withMessage('Invalid date'),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }).withMessage('Notes are too long (max 500)'),
];
