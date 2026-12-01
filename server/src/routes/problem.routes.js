import { Router } from 'express';
import {
  listProblems,
  getProblem,
  adminListProblems,
  adminListAuditLogs,
  adminGetProblem,
  adminCreateProblem,
  adminUpdateProblem,
  adminTogglePublication,
  adminDeleteProblem,
  adminGetTestCases,
  adminAddTestCase,
  adminUpdateTestCase,
  adminDeleteTestCase
} from '../controllers/problem.controller.js';
import { validate } from '../middleware/validate.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import {
  validateProblemQuery,
  validateProblemSlug,
  validateProblemPayload,
  validatePublicationToggle,
  validateDeleteProblem,
  validateAdminAuditQuery,
  validateAdminProblemsQuery,
  validateTestCasePayload,
  validateTestCaseIndexParam
} from '../validators/problem.validator.js';

const router = Router();

// ==========================================
// Public / Authenticated Problem Browsing
// ==========================================

/**
 * @route   GET /api/problems
 * @desc    Fetch paginated, filtered, sorted list of published problems (annotated with user status & facets)
 * @query   search, difficulty, topic, status, sort, bookmarked, page, limit
 * @access  Public (optionalAuth)
 */
router.get('/', optionalAuth, validate(validateProblemQuery), listProblems);

/**
 * @route   GET /api/problems/admin/all
 * @desc    Retrieve all problems (including drafts) for admin management
 * @access  Admin Only
 */
router.get('/admin/all', requireAuth, requireRole('admin'), validate(validateAdminProblemsQuery), adminListProblems);

/**
 * @route   GET /api/problems/admin/audit-logs
 * @desc    Retrieve paginated audit logs for admin actions
 * @access  Admin Only
 */
router.get('/admin/audit-logs', requireAuth, requireRole('admin'), validate(validateAdminAuditQuery), adminListAuditLogs);

/**
 * @route   GET /api/problems/admin/:id/test-cases
 * @desc    Retrieve sample & hidden judge test cases for admin test case management
 * @access  Admin Only
 */
router.get('/admin/:id/test-cases', requireAuth, requireRole('admin'), adminGetTestCases);

/**
 * @route   POST /api/problems/admin/:id/test-cases
 * @desc    Add a test case to an existing problem
 * @access  Admin Only
 */
router.post(
  '/admin/:id/test-cases',
  requireAuth,
  requireRole('admin'),
  validate(validateTestCasePayload),
  adminAddTestCase
);

/**
 * @route   PUT /api/problems/admin/:id/test-cases/:index
 * @desc    Update an existing test case (input, expectedOutput, isHidden)
 * @access  Admin Only
 */
router.put(
  '/admin/:id/test-cases/:index',
  requireAuth,
  requireRole('admin'),
  validate(validateTestCaseIndexParam),
  validate(validateTestCasePayload),
  adminUpdateTestCase
);

/**
 * @route   DELETE /api/problems/admin/:id/test-cases/:index
 * @desc    Delete a test case from a problem
 * @access  Admin Only
 */
router.delete(
  '/admin/:id/test-cases/:index',
  requireAuth,
  requireRole('admin'),
  validate(validateTestCaseIndexParam),
  adminDeleteTestCase
);

/**
 * @route   GET /api/problems/admin/:id
 * @desc    Retrieve complete problem details (including judge test cases) for admin editing
 * @access  Admin Only
 */
router.get('/admin/:id', requireAuth, requireRole('admin'), adminGetProblem);

/**
 * @route   GET /api/problems/:slug
 * @desc    Fetch a single published problem by its unique slug
 * @access  Public (optionalAuth)
 */
router.get('/:slug', optionalAuth, validate(validateProblemSlug), getProblem);

// ==========================================
// Admin Problem Management (CRUD)
// ==========================================

/**
 * @route   POST /api/problems
 * @desc    Create a new problem
 * @access  Admin Only
 */
router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validate(validateProblemPayload),
  adminCreateProblem
);

/**
 * @route   PUT /api/problems/:id
 * @desc    Update an existing problem
 * @access  Admin Only
 */
router.put(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate(validateProblemPayload),
  adminUpdateProblem
);

/**
 * @route   PATCH /api/problems/:id/publication
 * @desc    Toggle or update publication status (published / draft / archived)
 * @access  Admin Only
 */
router.patch(
  '/:id/publication',
  requireAuth,
  requireRole('admin'),
  validate(validatePublicationToggle),
  adminTogglePublication
);

/**
 * @route   DELETE /api/problems/:id
 * @desc    Delete a problem
 * @access  Admin Only
 */
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate(validateDeleteProblem),
  adminDeleteProblem
);

export default router;
