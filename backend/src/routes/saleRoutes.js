import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { saleRules, cancelSaleRules } from '../validators/saleValidators.js';
import { getConfig, listSales, getSale, createSale, cancelSale, invoicePdf } from '../controllers/saleController.js';

const router = Router();
router.use(protect);

router.get('/config', getConfig);
router.get('/', listSales);
router.post('/', authorize('admin', 'staff'), saleRules, validate, createSale);
router.get('/:id/invoice', invoicePdf);
router.get('/:id', getSale);
router.post('/:id/cancel', authorize('admin'), cancelSaleRules, validate, cancelSale);

export default router;
