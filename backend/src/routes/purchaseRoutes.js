import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { purchaseRules, paymentRules, cancelRules } from '../validators/purchaseValidators.js';
import { listPurchases, getPurchase, createPurchase, addPayment, cancelPurchase } from '../controllers/purchaseController.js';

const router = Router();
router.use(protect);

router.get('/', listPurchases);
router.post('/', authorize('admin', 'staff'), purchaseRules, validate, createPurchase);
router.get('/:id', getPurchase);
router.post('/:id/payments', authorize('admin', 'staff'), paymentRules, validate, addPayment);
router.post('/:id/cancel', authorize('admin'), cancelRules, validate, cancelPurchase);

export default router;
