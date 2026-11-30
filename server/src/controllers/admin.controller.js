import * as adminService from '../services/admin.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const adminController = {
  /**
   * GET /api/admin/overview
   * Retrieve platform-wide counts, verdict distribution, and activity timeline.
   */
  async getOverview(req, res, next) {
    try {
      const overview = await adminService.getPlatformOverview(req.query);
      sendSuccess(res, { data: overview, statusCode: 200 });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/admin/users
   * Retrieve paginated, searchable user management records.
   */
  async listUsers(req, res, next) {
    try {
      const { users, meta } = await adminService.listAdminUsers(req.query);
      sendSuccess(res, { data: users, meta, statusCode: 200 });
    } catch (error) {
      next(error);
    }
  },

  /**
   * PATCH /api/admin/users/:id/role
   * Update a user's authorization role with protection checks and audit logging.
   */
  async updateUserRole(req, res, next) {
    try {
      const updatedUser = await adminService.updateUserRole(
        req.params.id,
        req.body.role,
        req.user,
        req.ip
      );
      sendSuccess(res, {
        data: updatedUser,
        statusCode: 200,
        message: `User role updated to '${req.body.role}'`
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/admin/submissions
   * Monitor recent submissions across platform users with search, verdict, and language filters.
   */
  async listSubmissions(req, res, next) {
    try {
      const { submissions, meta } = await adminService.listAdminSubmissions(req.query);
      sendSuccess(res, { data: submissions, meta, statusCode: 200 });
    } catch (error) {
      next(error);
    }
  }
};
