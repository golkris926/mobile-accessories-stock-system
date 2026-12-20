import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { stockInRules, stockOutRules, adjustRules } from '../validators/stockValidators.js';
import { stockIn, stockOut, adjust, listMovements, stockSummary, listAlerts } from '../controllers/stockController.js';

const router = Router();
router.use(protect);

router.get('/summary', stockSummary);
router.get('/movements', listMovements);
router.get('/alerts', listAlerts);
// Staff and admin can both change stock; every change is recorded with the user's name
router.post('/in', authorize('admin', 'staff'), stockInRules, validate, stockIn);
router.post('/out', authorize('admin', 'staff'), stockOutRules, validate, stockOut);
router.post('/adjust', authorize('admin', 'staff'), adjustRules, validate, adjust);

export default router;
