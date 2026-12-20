import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { returnRules } from '../validators/returnValidators.js';
import { listReturns, getReturn, saleItems, createReturn } from '../controllers/returnController.js';

const router = Router();
router.use(protect);

router.get('/', listReturns);
router.get('/sale-items/:saleId', saleItems);   // before /:id
router.post('/', authorize('admin', 'staff'), returnRules, validate, createReturn);
router.get('/:id', getReturn);

export default router;
