import { Router } from 'express';
import { adminController } from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  validateAdminOverviewQuery,
  validateAdminUsersQuery,
  validateAdminUserRoleUpdate,
  validateAdminSubmissionsQuery
} from '../validators/admin.validator.js';

const router = Router();

// Strictly enforce authenticated administrator authorization across all /api/admin routes
router.use(requireAuth, requireRole('admin'));

router.get('/overview', validate(validateAdminOverviewQuery), adminController.getOverview);
router.get('/users', validate(validateAdminUsersQuery), adminController.listUsers);
router.patch('/users/:id/role', validate(validateAdminUserRoleUpdate), adminController.updateUserRole);
router.get('/submissions', validate(validateAdminSubmissionsQuery), adminController.listSubmissions);

export default router;
