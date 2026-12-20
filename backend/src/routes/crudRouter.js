import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

/**
 * Standard REST router. Everyone logged in can read; writeRoles can create/update; only admins can delete.
 */
export const buildCrudRouter = ({ controller, rules, writeRoles = ['admin'], withHistory = false }) => {
  const router = Router();
  router.use(protect);

  router.get('/', controller.list);
  router.post('/', authorize(...writeRoles), rules, validate, controller.create);
  if (withHistory) router.get('/:id/history', controller.getHistory);
  router.get('/:id', controller.getOne);
  router.put('/:id', authorize(...writeRoles), rules, validate, controller.update);
  router.delete('/:id', authorize('admin'), controller.remove);
  return router;
};
