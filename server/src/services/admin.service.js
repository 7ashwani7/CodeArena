import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Problem } from '../models/Problem.js';
import { Submission } from '../models/Submission.js';
import { ProblemProgress } from '../models/ProblemProgress.js';
import { Bookmark } from '../models/Bookmark.js';
import { AuditLog } from '../models/AuditLog.js';
import { AppError } from '../utils/apiResponse.js';
import { formatPaginationMeta } from '../utils/pagination.js';
import { escapeRegex } from '../utils/queryFilter.js';

/**
 * Admin service for platform-wide overview analytics, user management,
 * submission monitoring, and role governance.
 */
export async function getPlatformOverview({ days = 30 } = {}) {
  const windowDays = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;
  const now = new Date();
  const since = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (windowDays - 1))
  );
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    adminUsers,
    activeUsersAgg,
    problemStatusAgg,
    topicsAgg,
    totalSubmissions,
    acceptedSubmissions,
    submissions24h,
    verdictBreakdownAgg,
    languageBreakdownAgg,
    dailySubmissionsAgg,
    dailyUsersAgg,
    topProblemsAgg,
    totalBookmarks,
    totalSolvedRecords
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: 'admin' }),
    Submission.distinct('userId', { createdAt: { $gte: since } }),
    Problem.aggregate([{ $group: { _id: '$publicationStatus', count: { $sum: 1 } } }]),
    Problem.aggregate([
      { $match: { publicationStatus: 'published' } },
      { $unwind: '$topics' },
      { $group: { _id: '$topics', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } }
    ]),
    Submission.countDocuments({}),
    Submission.countDocuments({ $or: [{ verdict: 'Accepted' }, { status: 'Accepted' }] }),
    Submission.countDocuments({ createdAt: { $gte: last24h } }),
    Submission.aggregate([
      { $group: { _id: { $ifNull: ['$verdict', '$status'] }, count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]),
    Submission.aggregate([
      { $group: { _id: '$language', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]),
    Submission.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          submissions: { $sum: 1 },
          accepted: {
            $sum: {
              $cond: [
                { $or: [{ $eq: ['$verdict', 'Accepted'] }, { $eq: ['$status', 'Accepted'] }] },
                1,
                0
              ]
            }
          }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    User.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Submission.aggregate([
      { $group: { _id: '$problemId', totalSubmissions: { $sum: 1 } } },
      { $sort: { totalSubmissions: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'problems',
          localField: '_id',
          foreignField: '_id',
          as: 'problem'
        }
      },
      { $unwind: '$problem' },
      {
        $project: {
          _id: '$problem._id',
          title: '$problem.title',
          slug: '$problem.slug',
          difficulty: '$problem.difficulty',
          publicationStatus: '$problem.publicationStatus',
          acceptanceRate: '$problem.acceptanceRate',
          totalSubmissions: 1
        }
      }
    ]),
    Bookmark.countDocuments({}),
    ProblemProgress.countDocuments({ status: 'Solved' })
  ]);

  const problemStats = { total: 0, published: 0, draft: 0, archived: 0 };
  for (const row of problemStatusAgg) {
    if (problemStats[row._id] !== undefined) {
      problemStats[row._id] = row.count;
    }
    problemStats.total += row.count;
  }

  const subByDayMap = new Map(dailySubmissionsAgg.map((d) => [d._id, d]));
  const usersByDayMap = new Map(dailyUsersAgg.map((d) => [d._id, d.count]));

  const activityTimeline = [];
  for (let i = 0; i < windowDays; i++) {
    const day = new Date(since.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = day.toISOString().slice(0, 10);
    const subEntry = subByDayMap.get(iso);
    activityTimeline.push({
      date: iso,
      submissions: subEntry?.submissions || 0,
      accepted: subEntry?.accepted || 0,
      newUsers: usersByDayMap.get(iso) || 0
    });
  }

  const acceptanceRate =
    totalSubmissions > 0 ? Number(((acceptedSubmissions / totalSubmissions) * 100).toFixed(1)) : 0.0;

  return {
    users: {
      total: totalUsers,
      admins: adminUsers,
      regularUsers: Math.max(0, totalUsers - adminUsers),
      activeInWindow: activeUsersAgg.length
    },
    problems: {
      ...problemStats,
      topicCount: topicsAgg.length,
      topicsBreakdown: topicsAgg.map((t) => ({ topic: t._id, count: t.count }))
    },
    submissions: {
      total: totalSubmissions,
      accepted: acceptedSubmissions,
      acceptanceRate,
      last24Hours: submissions24h,
      verdictBreakdown: verdictBreakdownAgg.map((v) => ({
        verdict: v._id || 'Pending',
        count: v.count
      })),
      languageBreakdown: languageBreakdownAgg.map((l) => ({
        language: l._id || 'unknown',
        count: l.count
      }))
    },
    engagement: {
      totalBookmarks,
      totalSolvedRecords
    },
    activityTimeline,
    topProblems: topProblemsAgg
  };
}

/**
 * Admin: Retrieve paginated, searchable, role-filtered users without exposing passwordHash.
 */
export async function listAdminUsers({ search = '', role = 'all', page = 1, limit = 15 } = {}) {
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 15));
  const skip = (pageNum - 1) * limitNum;

  const filter = {};
  if (role && role.toLowerCase() !== 'all') {
    filter.role = role.toLowerCase();
  }
  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ username: regex }, { name: regex }, { email: regex }];
  }

  const [users, totalItems] = await Promise.all([
    User.find(filter)
      .select('-passwordHash -__v')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    User.countDocuments(filter)
  ]);

  if (users.length === 0) {
    return {
      users: [],
      meta: formatPaginationMeta(totalItems, pageNum, limitNum)
    };
  }

  const userIds = users.map((u) => u._id);
  const [solvedAgg, subAgg] = await Promise.all([
    ProblemProgress.aggregate([
      { $match: { userId: { $in: userIds }, status: 'Solved' } },
      { $group: { _id: '$userId', count: { $sum: 1 } } }
    ]),
    Submission.aggregate([
      { $match: { userId: { $in: userIds } } },
      {
        $group: {
          _id: '$userId',
          count: { $sum: 1 },
          lastSubmittedAt: { $max: '$createdAt' }
        }
      }
    ])
  ]);

  const solvedMap = new Map(solvedAgg.map((s) => [s._id.toString(), s.count]));
  const subMap = new Map(subAgg.map((s) => [s._id.toString(), s]));

  const formattedUsers = users.map((u) => {
    const key = u._id.toString();
    const subStats = subMap.get(key);
    return {
      _id: u._id,
      username: u.username,
      name: u.name || '',
      email: u.email,
      role: u.role,
      targetRole: u.targetRole || 'Software Engineer',
      avatar: u.avatar || u.avatarUrl || '',
      createdAt: u.createdAt,
      solvedCount: solvedMap.get(key) || 0,
      submissionCount: subStats?.count || 0,
      lastActiveAt: subStats?.lastSubmittedAt || u.updatedAt || u.createdAt
    };
  });

  return {
    users: formattedUsers,
    meta: formatPaginationMeta(totalItems, pageNum, limitNum)
  };
}

/**
 * Admin: Update a user's role with self-demotion and last-admin protection plus audit logging.
 */
export async function updateUserRole(targetUserId, nextRole, adminUser, ipAddress = '') {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new AppError('Invalid user ID format.', 400, 'INVALID_ID');
  }

  const targetUser = await User.findById(targetUserId).select('-passwordHash');
  if (!targetUser) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  if (targetUser._id.toString() === adminUser._id.toString() && nextRole !== 'admin') {
    throw new AppError(
      'Administrators cannot demote their own active account.',
      400,
      'CANNOT_DEMOTE_SELF'
    );
  }

  if (targetUser.role === 'admin' && nextRole !== 'admin') {
    const totalAdmins = await User.countDocuments({ role: 'admin' });
    if (totalAdmins <= 1) {
      throw new AppError(
        'Cannot demote the last remaining administrator account.',
        409,
        'LAST_ADMIN_PROTECTED'
      );
    }
  }

  const previousRole = targetUser.role;
  targetUser.role = nextRole;
  await targetUser.save();

  if (previousRole !== nextRole) {
    await AuditLog.create({
      action: 'UPDATE_USER_ROLE',
      targetType: 'User',
      targetId: targetUser._id,
      targetTitle: targetUser.username,
      adminId: adminUser._id,
      adminUsername: adminUser.username,
      ipAddress,
      details: {
        previousRole,
        newRole: nextRole
      }
    });
  }

  return targetUser.toJSON();
}

/**
 * Admin: Monitor evaluated submissions across users with filters and pagination.
 * Protects private user credentials/emails and internal judge infrastructure details.
 */
export async function listAdminSubmissions({
  search = '',
  status = 'all',
  language = 'all',
  page = 1,
  limit = 15
} = {}) {
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 15));
  const skip = (pageNum - 1) * limitNum;

  const initialMatch = {};
  if (status && status !== 'all') {
    initialMatch.$or = [{ verdict: status }, { status }];
  }
  if (language && language.toLowerCase() !== 'all') {
    initialMatch.language = language.toLowerCase();
  }

  const searchStages = [];
  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    searchStages.push({
      $match: {
        $or: [
          { 'user.username': regex },
          { 'problem.title': regex },
          { 'problem.slug': regex }
        ]
      }
    });
  }

  const projectStage = {
    $project: {
      _id: 1,
      language: 1,
      status: 1,
      verdict: { $ifNull: ['$verdict', '$status'] },
      passedTestCases: { $ifNull: ['$passedTestCases', '$testCaseCounts.passed'] },
      totalTestCases: { $ifNull: ['$totalTestCases', '$testCaseCounts.total'] },
      executionTimeMs: 1,
      memoryUsageKb: 1,
      safeErrorDetails: 1,
      submittedAt: { $ifNull: ['$submittedAt', '$createdAt'] },
      createdAt: 1,
      user: {
        _id: '$user._id',
        username: { $ifNull: ['$user.username', 'deleted_user'] },
        name: { $ifNull: ['$user.name', ''] }
      },
      problem: {
        _id: '$problem._id',
        title: { $ifNull: ['$problem.title', 'Deleted Problem'] },
        slug: { $ifNull: ['$problem.slug', ''] },
        difficulty: { $ifNull: ['$problem.difficulty', ''] }
      }
    }
  };

  const lookupStages = [
    {
      $lookup: {
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: 'user'
      }
    },
    { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'problems',
        localField: 'problemId',
        foreignField: '_id',
        as: 'problem'
      }
    },
    { $unwind: { path: '$problem', preserveNullAndEmptyArrays: true } }
  ];

  // Performance: when no cross-collection search filter is active, slice page rows BEFORE running $lookup joins
  const pipeline =
    searchStages.length === 0
      ? [
          { $match: initialMatch },
          { $sort: { submittedAt: -1, createdAt: -1 } },
          {
            $facet: {
              items: [{ $skip: skip }, { $limit: limitNum }, ...lookupStages, projectStage],
              totalCount: [{ $count: 'count' }]
            }
          }
        ]
      : [
          { $match: initialMatch },
          { $sort: { submittedAt: -1, createdAt: -1 } },
          ...lookupStages,
          ...searchStages,
          {
            $facet: {
              items: [{ $skip: skip }, { $limit: limitNum }, projectStage],
              totalCount: [{ $count: 'count' }]
            }
          }
        ];

  const [aggregated] = await Submission.aggregate(pipeline);

  const submissions = aggregated?.items || [];
  const totalItems = aggregated?.totalCount?.[0]?.count || 0;

  return {
    submissions,
    meta: formatPaginationMeta(totalItems, pageNum, limitNum)
  };
}
