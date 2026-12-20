import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { listNotifications, summary, markRead, markAllRead, refresh } from '../controllers/notificationController.js';

const router = Router();
router.use(protect);

router.get('/', listNotifications);
router.get('/summary', summary);
router.put('/read-all', markAllRead);   // must come before /:id
router.post('/refresh', authorize('admin'), refresh);
router.put('/:id/read', markRead);

export default router;
