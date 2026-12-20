import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { expenseRules } from '../validators/returnValidators.js';
import { listExpenses, createExpense, updateExpense, deleteExpense } from '../controllers/expenseController.js';

const router = Router();
router.use(protect);

router.get('/', listExpenses);
router.post('/', authorize('admin', 'staff'), expenseRules, validate, createExpense);
router.put('/:id', authorize('admin'), expenseRules, validate, updateExpense);
router.delete('/:id', authorize('admin'), deleteExpense);

export default router;
