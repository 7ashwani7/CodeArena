import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Problem } from '../models/Problem.js';
import { ProblemProgress } from '../models/ProblemProgress.js';
import { Submission } from '../models/Submission.js';
import { Bookmark } from '../models/Bookmark.js';
import { AppError } from '../utils/apiResponse.js';
import { formatPaginationMeta } from '../utils/pagination.js';
import { escapeRegex } from '../utils/queryFilter.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function computeStreakMetrics(sortedIsoDates) {
  if (!sortedIsoDates || sortedIsoDates.length === 0) {
    return { activeDays: 0, currentStreak: 0, longestStreak: 0 };
  }

  const timestamps = sortedIsoDates.map((iso) => Date.parse(`${iso}T00:00:00.000Z`));
  let longestStreak = 1;
  let running = 1;

  for (let i = 1; i < timestamps.length; i++) {
    if (timestamps[i] - timestamps[i - 1] === ONE_DAY_MS) {
      running += 1;
      if (running > longestStreak) {
        longestStreak = running;
      }
    } else {
      running = 1;
    }
  }

  const now = new Date();
  const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const lastMs = timestamps[timestamps.length - 1];

  let currentStreak = 0;
  if (lastMs === todayUtcMs || lastMs === todayUtcMs - ONE_DAY_MS) {
    currentStreak = 1;
    for (let i = timestamps.length - 2; i >= 0; i--) {
      if (timestamps[i + 1] - timestamps[i] === ONE_DAY_MS) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  return {
    activeDays: sortedIsoDates.length,
    currentStreak,
    longestStreak
  };
}

function buildPublicSubmissionProjection() {
  return {
    _id: 1,
    language: 1,
    status: 1,
    verdict: { $ifNull: ['$verdict', '$status'] },
    executionTimeMs: 1,
    memoryUsageKb: 1,
    passedTestCases: { $ifNull: ['$passedTestCases', '$testCaseCounts.passed'] },
    totalTestCases: { $ifNull: ['$totalTestCases', '$testCaseCounts.total'] },
    submittedAt: { $ifNull: ['$submittedAt', '$createdAt'] },
    createdAt: 1,
    problemId: {
      _id: '$problem._id',
      title: '$problem.title',
      slug: '$problem.slug',
      difficulty: '$problem.difficulty',
      topics: '$problem.topics'
    }
  };
}

async function computeUserAnalytics(userObjectId, { includePrivate = false } = {}) {
  // 1. Total published problems in the catalog by difficulty
  const catalogDifficultyAgg = await Problem.aggregate([
    { $match: { publicationStatus: 'published' } },
    { $group: { _id: '$difficulty', count: { $sum: 1 } } }
  ]);

  const catalogStats = { Easy: 0, Medium: 0, Hard: 0, total: 0 };
  for (const item of catalogDifficultyAgg) {
    if (catalogStats[item._id] !== undefined) {
      catalogStats[item._id] = item.count;
    }
    catalogStats.total += item.count;
  }

  // 2. User unique solved problems by difficulty (only published problems)
  const userSolvedAgg = await ProblemProgress.aggregate([
    { $match: { userId: userObjectId, status: 'Solved' } },
    {
      $lookup: {
        from: 'problems',
        localField: 'problemId',
        foreignField: '_id',
        as: 'problem'
      }
    },
    { $unwind: '$problem' },
    { $match: { 'problem.publicationStatus': 'published' } },
    { $group: { _id: '$problem.difficulty', count: { $sum: 1 } } }
  ]);

  const solvedStats = { Easy: 0, Medium: 0, Hard: 0, total: 0 };
  for (const item of userSolvedAgg) {
    if (solvedStats[item._id] !== undefined) {
      solvedStats[item._id] = item.count;
    }
    solvedStats.total += item.count;
  }

  // 3. Submission totals and acceptance rate
  const [totalSubmissions, acceptedSubmissions] = await Promise.all([
    Submission.countDocuments({ userId: userObjectId }),
    Submission.countDocuments({
      userId: userObjectId,
      $or: [{ status: 'Accepted' }, { verdict: 'Accepted' }]
    })
  ]);

  const acceptanceRate =
    totalSubmissions > 0
      ? Number(((acceptedSubmissions / totalSubmissions) * 100).toFixed(1))
      : 0.0;

  // 4. Topic-wise proficiency aggregation
  const [allTopicsAgg, userSolvedTopicsAgg] = await Promise.all([
    Problem.aggregate([
      { $match: { publicationStatus: 'published' } },
      { $unwind: '$topics' },
      { $group: { _id: '$topics', total: { $sum: 1 } } }
    ]),
    ProblemProgress.aggregate([
      { $match: { userId: userObjectId, status: 'Solved' } },
      {
        $lookup: {
          from: 'problems',
          localField: 'problemId',
          foreignField: '_id',
          as: 'problem'
        }
      },
      { $unwind: '$problem' },
      { $match: { 'problem.publicationStatus': 'published' } },
      { $unwind: '$problem.topics' },
      { $group: { _id: '$problem.topics', count: { $sum: 1 } } }
    ])
  ]);

  const solvedTopicMap = new Map(userSolvedTopicsAgg.map((t) => [t._id, t.count]));
  const topicProgress = allTopicsAgg
    .map((t) => {
      const topic = t._id;
      const total = t.total;
      const solved = solvedTopicMap.get(topic) || 0;
      const percentage = total > 0 ? Math.round((solved / total) * 100) : 0;
      return { topic, solved, total, percentage };
    })
    .sort((a, b) => b.total - a.total);

  // 5. Real daily activity (past 90 UTC days) + all-time coding streaks & languages
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setUTCDate(ninetyDaysAgo.getUTCDate() - 90);
  ninetyDaysAgo.setUTCHours(0, 0, 0, 0);

  const [activityAgg, allActivityDatesAgg, languageAgg, latestSub, recentAcceptedSubmissions] =
    await Promise.all([
      Submission.aggregate([
        {
          $match: {
            userId: userObjectId,
            createdAt: { $gte: ninetyDaysAgo }
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
            accepted: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ['$status', 'Accepted'] }, { $eq: ['$verdict', 'Accepted'] }] },
                  1,
                  0
                ]
              }
            }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Submission.aggregate([
        { $match: { userId: userObjectId } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Submission.aggregate([
        { $match: { userId: userObjectId } },
        {
          $group: {
            _id: '$language',
            count: { $sum: 1 },
            accepted: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ['$status', 'Accepted'] }, { $eq: ['$verdict', 'Accepted'] }] },
                  1,
                  0
                ]
              }
            }
          }
        },
        { $sort: { count: -1 } }
      ]),
      Submission.findOne({ userId: userObjectId })
        .sort({ submittedAt: -1, createdAt: -1 })
        .select('submittedAt createdAt')
        .lean(),
      Submission.aggregate([
        {
          $match: {
            userId: userObjectId,
            $or: [{ status: 'Accepted' }, { verdict: 'Accepted' }]
          }
        },
        { $sort: { submittedAt: -1, createdAt: -1 } },
        {
          $lookup: {
            from: 'problems',
            localField: 'problemId',
            foreignField: '_id',
            as: 'problem'
          }
        },
        { $unwind: '$problem' },
        { $match: { 'problem.publicationStatus': 'published' } },
        { $limit: 10 },
        { $project: buildPublicSubmissionProjection() }
      ])
    ]);

  const activity = activityAgg.map((a) => ({
    date: a._id,
    count: a.count,
    accepted: a.accepted
  }));

  const streakStats = computeStreakMetrics(allActivityDatesAgg.map((d) => d._id));

  const codingActivity = {
    ...streakStats,
    totalSubmissions,
    acceptedSubmissions,
    lastSubmittedAt: latestSub ? latestSub.submittedAt || latestSub.createdAt : null,
    languagesBreakdown: languageAgg.map((l) => ({
      language: l._id,
      count: l.count,
      accepted: l.accepted
    }))
  };

  const overview = {
    totalSolved: solvedStats.total,
    totalProblems: catalogStats.total,
    solvedPercentage:
      catalogStats.total > 0
        ? Number(((solvedStats.total / catalogStats.total) * 100).toFixed(1))
        : 0.0,
    difficultyStats: {
      easy: { solved: solvedStats.Easy, total: catalogStats.Easy },
      medium: { solved: solvedStats.Medium, total: catalogStats.Medium },
      hard: { solved: solvedStats.Hard, total: catalogStats.Hard }
    },
    submissions: {
      total: totalSubmissions,
      accepted: acceptedSubmissions,
      acceptanceRate,
      formula: '(acceptedSubmissions / totalSubmissions) * 100'
    }
  };

  if (!includePrivate) {
    return {
      overview,
      codingActivity,
      topicProgress,
      activity,
      recentAcceptedSubmissions
    };
  }

  const recentSubmissionsRaw = await Submission.find({ userId: userObjectId })
    .populate('problemId', 'title slug difficulty publicationStatus')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  const recentSubmissions = recentSubmissionsRaw.filter(
    (s) => s.problemId && s.problemId.publicationStatus === 'published'
  );

  const [bookmarkedCount, recentBookmarks] = await Promise.all([
    Bookmark.countDocuments({ userId: userObjectId }),
    Bookmark.find({ userId: userObjectId })
      .populate({
        path: 'problemId',
        select: 'title slug difficulty topics publicationStatus'
      })
      .sort({ createdAt: -1 })
      .limit(4)
      .lean()
  ]);

  const validRecentBookmarks = recentBookmarks.filter(
    (b) => b.problemId && b.problemId.publicationStatus === 'published'
  );

  const [allUserProgress, attemptedRecords] = await Promise.all([
    ProblemProgress.find({ userId: userObjectId }).select('problemId status').lean(),
    ProblemProgress.find({ userId: userObjectId, status: 'Attempted' })
      .populate({
        path: 'problemId',
        select: 'title slug difficulty topics publicationStatus'
      })
      .sort({ updatedAt: -1 })
      .limit(4)
      .lean()
  ]);

  const progressStatusMap = new Map(
    allUserProgress.map((p) => [p.problemId.toString(), p.status])
  );

  const attemptedProblems = attemptedRecords
    .filter((r) => r.problemId && r.problemId.publicationStatus === 'published')
    .map((r) => ({
      _id: r.problemId._id,
      title: r.problemId.title,
      slug: r.problemId.slug,
      difficulty: r.problemId.difficulty,
      topics: r.problemId.topics || [],
      attemptsCount: r.attemptsCount || 1,
      lastAttemptedAt: r.updatedAt
    }));

  const interactedIds = allUserProgress.map((p) => p.problemId);
  const difficultyRank = { Easy: 1, Medium: 2, Hard: 3 };
  const untouchedProblems = await Problem.find({
    publicationStatus: 'published',
    _id: { $nin: interactedIds }
  })
    .select('title slug difficulty topics acceptanceRate')
    .sort({ createdAt: 1 })
    .lean();

  const recommendedRaw = untouchedProblems
    .sort((a, b) => (difficultyRank[a.difficulty] || 4) - (difficultyRank[b.difficulty] || 4))
    .slice(0, 4);

  const bookmarkedProblems = validRecentBookmarks.map((b) => ({
    bookmarkId: b._id,
    bookmarkedAt: b.createdAt,
    problem: {
      ...b.problemId,
      status: progressStatusMap.get(b.problemId._id.toString()) || 'Unsolved',
      isBookmarked: true
    }
  }));

  return {
    overview: {
      ...overview,
      bookmarkedCount
    },
    codingActivity,
    topicProgress,
    activity,
    recentSubmissions,
    recentAcceptedSubmissions,
    continueSolving: {
      attempted: attemptedProblems,
      recommended: recommendedRaw
    },
    bookmarkedProblems
  };
}

export const userService = {
  /**
   * Aggregate real progress metrics for the authenticated user.
   * Performs database aggregations without fetching all submissions into memory.
   */
  async getUserProgress(userId) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    return computeUserAnalytics(userObjectId, { includePrivate: true });
  },

  /**
   * Retrieve paginated, searchable, filterable bookmarked problems for the authenticated user.
   */
  async getUserBookmarks(userId, { page = 1, limit = 20, search, difficulty, topic, status } = {}) {
    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const problemFilterMatch = {};
    if (typeof difficulty === 'string' && difficulty.trim() && difficulty.toLowerCase() !== 'all') {
      const normalizedDifficulty =
        difficulty.trim().charAt(0).toUpperCase() + difficulty.trim().slice(1).toLowerCase();
      if (['Easy', 'Medium', 'Hard'].includes(normalizedDifficulty)) {
        problemFilterMatch['problem.difficulty'] = normalizedDifficulty;
      }
    }

    if (typeof topic === 'string' && topic.trim() && topic.trim().toLowerCase() !== 'all') {
      problemFilterMatch['problem.topics'] = topic.trim();
    }

    if (typeof search === 'string' && search.trim()) {
      problemFilterMatch['problem.title'] = {
        $regex: escapeRegex(search.trim()),
        $options: 'i'
      };
    }

    const statusFilterMatch = {};
    if (typeof status === 'string' && status.trim() && status.trim().toLowerCase() !== 'all') {
      const normalizedStatus =
        status.trim().charAt(0).toUpperCase() + status.trim().slice(1).toLowerCase();
      if (['Solved', 'Attempted', 'Unsolved'].includes(normalizedStatus)) {
        statusFilterMatch.problemStatus = normalizedStatus;
      }
    }

    const filteredStages = [];
    if (Object.keys(problemFilterMatch).length > 0) {
      filteredStages.push({ $match: problemFilterMatch });
    }
    if (Object.keys(statusFilterMatch).length > 0) {
      filteredStages.push({ $match: statusFilterMatch });
    }

    const [aggregated] = await Bookmark.aggregate([
      { $match: { userId: userObjectId } },
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $lookup: {
          from: 'problems',
          localField: 'problemId',
          foreignField: '_id',
          as: 'problem'
        }
      },
      { $unwind: '$problem' },
      { $match: { 'problem.publicationStatus': 'published' } },
      {
        $lookup: {
          from: 'problemprogresses',
          let: { pid: '$problem._id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [{ $eq: ['$userId', userObjectId] }, { $eq: ['$problemId', '$$pid'] }]
                }
              }
            },
            { $project: { _id: 0, status: 1 } }
          ],
          as: 'progressDocs'
        }
      },
      {
        $addFields: {
          problemStatus: { $ifNull: [{ $arrayElemAt: ['$progressDocs.status', 0] }, 'Unsolved'] }
        }
      },
      {
        $facet: {
          items: [
            ...filteredStages,
            { $skip: skip },
            { $limit: limitNum },
            {
              $project: {
                bookmarkId: '$_id',
                bookmarkedAt: '$createdAt',
                problemStatus: 1,
                problem: {
                  _id: '$problem._id',
                  title: '$problem.title',
                  slug: '$problem.slug',
                  difficulty: '$problem.difficulty',
                  topics: '$problem.topics',
                  acceptanceRate: '$problem.acceptanceRate',
                  submissionCount: '$problem.submissionCount',
                  acceptedCount: '$problem.acceptedCount',
                  publicationStatus: '$problem.publicationStatus'
                }
              }
            }
          ],
          filteredTotal: [...filteredStages, { $count: 'count' }],
          allTopics: [
            { $unwind: '$problem.topics' },
            { $group: { _id: '$problem.topics', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } }
          ],
          difficultyCounts: [{ $group: { _id: '$problem.difficulty', count: { $sum: 1 } } }],
          statusCounts: [{ $group: { _id: '$problemStatus', count: { $sum: 1 } } }],
          totalSaved: [{ $count: 'count' }]
        }
      }
    ]);

    const items = aggregated?.items || [];
    const totalItems = aggregated?.filteredTotal?.[0]?.count || 0;
    const totalSaved = aggregated?.totalSaved?.[0]?.count || 0;

    const difficultyMap = { Easy: 0, Medium: 0, Hard: 0 };
    for (const d of aggregated?.difficultyCounts || []) {
      if (difficultyMap[d._id] !== undefined) difficultyMap[d._id] = d.count;
    }

    const statusMap = { Solved: 0, Attempted: 0, Unsolved: 0 };
    for (const s of aggregated?.statusCounts || []) {
      if (statusMap[s._id] !== undefined) statusMap[s._id] = s.count;
    }

    const formatted = items.map((item) => ({
      bookmarkId: item.bookmarkId,
      bookmarkedAt: item.bookmarkedAt,
      problem: {
        ...item.problem,
        status: item.problemStatus || 'Unsolved',
        isBookmarked: true
      }
    }));

    const meta = {
      ...formatPaginationMeta(totalItems, pageNum, limitNum),
      facets: {
        topics: (aggregated?.allTopics || []).map((t) => ({ topic: t._id, count: t.count })),
        difficulties: difficultyMap,
        statuses: statusMap,
        totalSaved
      }
    };

    return {
      bookmarks: formatted,
      meta
    };
  },

  /**
   * Add a problem bookmark for the authenticated user.
   * Idempotent: prevents duplicates and handles concurrent upserts cleanly.
   */
  async addBookmark(userId, problemId) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const problemObjectId = new mongoose.Types.ObjectId(problemId);

    const problem = await Problem.findOne({
      _id: problemObjectId,
      publicationStatus: 'published'
    }).select('_id');
    if (!problem) {
      throw new AppError('Problem not found', 404, 'PROBLEM_NOT_FOUND');
    }

    let bookmark;
    try {
      bookmark = await Bookmark.findOneAndUpdate(
        { userId: userObjectId, problemId: problemObjectId },
        { $setOnInsert: { userId: userObjectId, problemId: problemObjectId } },
        { upsert: true, new: true }
      );
    } catch (error) {
      if (error?.code === 11000) {
        bookmark = await Bookmark.findOne({ userId: userObjectId, problemId: problemObjectId });
      } else {
        throw error;
      }
    }

    return {
      bookmarked: true,
      problemId: problem._id,
      bookmarkId: bookmark._id
    };
  },

  /**
   * Remove a problem bookmark for the authenticated user.
   * Scoped strictly to userId. Idempotent: returns false if record did not exist.
   */
  async removeBookmark(userId, problemId) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const problemObjectId = new mongoose.Types.ObjectId(problemId);

    await Bookmark.findOneAndDelete({
      userId: userObjectId,
      problemId: problemObjectId
    });

    return {
      bookmarked: false,
      problemId: problemObjectId
    };
  },

  /**
   * Toggle a problem bookmark for the authenticated user.
   * Concurrency-safe and scoped strictly to userId.
   */
  async toggleBookmark(userId, problemId) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const problemObjectId = new mongoose.Types.ObjectId(problemId);

    const deleted = await Bookmark.findOneAndDelete({
      userId: userObjectId,
      problemId: problemObjectId
    });

    if (deleted) {
      return {
        bookmarked: false,
        problemId: problemObjectId
      };
    }

    const problem = await Problem.findOne({
      _id: problemObjectId,
      publicationStatus: 'published'
    }).select('_id');
    if (!problem) {
      throw new AppError('Problem not found', 404, 'PROBLEM_NOT_FOUND');
    }

    let created;
    try {
      created = await Bookmark.findOneAndUpdate(
        { userId: userObjectId, problemId: problemObjectId },
        { $setOnInsert: { userId: userObjectId, problemId: problemObjectId } },
        { upsert: true, new: true }
      );
    } catch (error) {
      if (error?.code === 11000) {
        created = await Bookmark.findOne({ userId: userObjectId, problemId: problemObjectId });
      } else {
        throw error;
      }
    }

    return {
      bookmarked: true,
      problemId: problemObjectId,
      bookmarkId: created._id
    };
  },

  /**
   * Retrieve sanitized public profile and aggregate analytics by username.
   * Explicitly excludes private user fields (email, bookmarks, unpublished problems, source code).
   */
  async getPublicUserProfile(username) {
    const normalized = String(username || '').trim().toLowerCase();
    const user = await User.findOne({ username: normalized })
      .select('name username avatar avatarUrl bio targetRole createdAt')
      .lean();

    if (!user) {
      throw new AppError('User profile not found', 404, 'USER_NOT_FOUND');
    }

    const analytics = await computeUserAnalytics(user._id, { includePrivate: false });
    const resolvedAvatar = user.avatar || user.avatarUrl || '';

    return {
      profile: {
        id: user._id.toString(),
        name: user.name || '',
        username: user.username,
        avatar: resolvedAvatar,
        avatarUrl: user.avatarUrl || resolvedAvatar,
        bio: user.bio || '',
        targetRole: user.targetRole || 'Software Engineer',
        createdAt: user.createdAt
      },
      ...analytics
    };
  },

  /**
   * Retrieve paginated public submissions for a username (accepted showcase or sanitized verdicts).
   * Never exposes private sourceCode, error details, or unpublished problems.
   */
  async getPublicUserSubmissions(
    username,
    { page = 1, limit = 10, type = 'accepted', language } = {}
  ) {
    const normalizedUsername = String(username || '').trim().toLowerCase();
    const user = await User.findOne({ username: normalizedUsername }).select('_id username').lean();

    if (!user) {
      throw new AppError('User profile not found', 404, 'USER_NOT_FOUND');
    }

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;
    const normalizedType = String(type || 'accepted').toLowerCase();

    const matchStage = { userId: user._id };
    if (normalizedType !== 'all') {
      matchStage.$or = [{ status: 'Accepted' }, { verdict: 'Accepted' }];
    }
    if (language) {
      matchStage.language = String(language).toLowerCase();
    }

    const [aggregated] = await Submission.aggregate([
      { $match: matchStage },
      { $sort: { submittedAt: -1, createdAt: -1 } },
      {
        $lookup: {
          from: 'problems',
          localField: 'problemId',
          foreignField: '_id',
          as: 'problem'
        }
      },
      { $unwind: '$problem' },
      { $match: { 'problem.publicationStatus': 'published' } },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limitNum },
            { $project: buildPublicSubmissionProjection() }
          ],
          totalCount: [{ $count: 'count' }]
        }
      }
    ]);

    const submissions = aggregated?.items || [];
    const totalItems = aggregated?.totalCount?.[0]?.count || 0;
    const meta = formatPaginationMeta(totalItems, pageNum, limitNum);

    return {
      submissions,
      meta
    };
  },

  /**
   * Retrieve authenticated user's full private profile.
   */
  async getUserProfile(userId) {
    const user = await User.findById(userId).select('-passwordHash').lean();
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    const resolvedAvatar = user.avatar || user.avatarUrl || '';
    return {
      ...user,
      avatar: resolvedAvatar,
      avatarUrl: user.avatarUrl || resolvedAvatar
    };
  },

  /**
   * Update editable profile fields: name, bio, targetRole, and avatar URL.
   */
  async updateUserProfile(userId, { name, bio, targetRole, avatar, avatarUrl } = {}) {
    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (bio !== undefined) updates.bio = bio.trim();
    if (targetRole !== undefined) updates.targetRole = targetRole.trim();

    const resolvedAvatar = avatarUrl !== undefined ? avatarUrl : avatar;
    if (resolvedAvatar !== undefined) {
      const trimmedAvatar = resolvedAvatar.trim();
      updates.avatarUrl = trimmedAvatar;
      updates.avatar = trimmedAvatar;
    }

    const user = await User.findByIdAndUpdate(userId, updates, {
      new: true,
      runValidators: true
    }).select('-passwordHash');

    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    return user;
  }
};
