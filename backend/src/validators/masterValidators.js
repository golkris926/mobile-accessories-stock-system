import { body } from 'express-validator';

const name = (label) =>
  body('name').trim().notEmpty().withMessage(`${label} name is required`).isLength({ max: 100 }).withMessage('Name is too long (max 100)');

export const simpleRules = (label) => [
  name(label),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 500 }).withMessage('Description is too long (max 500)'),
];

export const partyRules = (label) => [
  name(label),
  body('phone').optional({ checkFalsy: true }).trim().matches(/^[0-9+\-\s()]{7,15}$/).withMessage('Enter a valid phone number'),
  body('email').optional({ checkFalsy: true }).trim().isEmail().withMessage('Enter a valid email address'),
  body('gstin').optional({ checkFalsy: true }).trim().matches(/^[0-9A-Za-z]{15}$/).withMessage('GSTIN must be 15 letters/digits'),
  body('address').optional({ checkFalsy: true }).trim().isLength({ max: 300 }).withMessage('Address is too long (max 300)'),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }).withMessage('Notes are too long (max 500)'),
];
