import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadProductImage } from '../middleware/upload.js';
import { productRules } from '../validators/productValidators.js';
import { listProducts, getProduct, createProduct, updateProduct, deleteProduct, getPriceHistory } from '../controllers/productController.js';

const router = Router();
router.use(protect);

router.get('/', listProducts);
router.post('/', authorize('admin', 'staff'), uploadProductImage, productRules, validate, createProduct);
router.get('/:id/price-history', getPriceHistory);
router.get('/:id', getProduct);
router.put('/:id', authorize('admin', 'staff'), uploadProductImage, productRules, validate, updateProduct);
router.delete('/:id', authorize('admin'), deleteProduct);

export default router;
