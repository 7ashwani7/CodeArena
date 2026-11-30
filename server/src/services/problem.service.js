import mongoose from 'mongoose';
import { Problem } from '../models/Problem.js';
import { ProblemProgress } from '../models/ProblemProgress.js';
import { Bookmark } from '../models/Bookmark.js';
import { Submission } from '../models/Submission.js';
import { AuditLog } from '../models/AuditLog.js';
import {
  buildProblemFilter,
  parseCatalogStatusFilter,
  parseCatalogSortOption,
  escapeRegex
} from '../utils/queryFilter.js';
import { getPaginationParams, formatPaginationMeta } from '../utils/pagination.js';
import { AppError } from '../utils/apiResponse.js';

/**
 * Computes the effective acceptance rate only when reliable submission history exists.
 */
function formatProblemAcceptance(problem) {
  const submissionCount = Number(problem.submissionCount || 0);
  if (submissionCount <= 0) {
    return {
      acceptanceRate: null,
      hasReliableAcceptance: false
    };
  }

  const rate =
    typeof problem.acceptanceRate === 'number' && !Number.isNaN(problem.acceptanceRate)
      ? problem.acceptanceRate
      : Math.round(((Number(problem.acceptedCount || 0) / submissionCount) * 1000)) / 10;

  return {
    acceptanceRate: Number(rate.toFixed(1)),
    hasReliableAcceptance: true
  };
}

/**
 * Resolves user-specific ID constraints when filtering by completion status or bookmarks.
 * Returns { empty: boolean, idConstraint: object | null }.
 */
async function resolveUserCatalogConstraints(userId, statusFilter, bookmarkedOnly) {
  if (!statusFilter && !bookmarkedOnly) {
    return { empty: false, idConstraint: null };
  }

  if (!userId) {
    if (statusFilter === 'solved' || statusFilter === 'attempted' || bookmarkedOnly) {
      return { empty: true, idConstraint: null };
    }
    return { empty: false, idConstraint: null };
  }

  const [progressRecords, bookmarkRecords] = await Promise.all([
    statusFilter
      ? ProblemProgress.find({ userId }).select('problemId status').lean()
      : Promise.resolve([]),
    bookmarkedOnly
      ? Bookmark.find({ userId }).select('problemId').lean()
      : Promise.resolve([])
  ]);

  const bookmarkedIds = bookmarkRecords.map((b) => b.problemId);
  if (bookmarkedOnly && bookmarkedIds.length === 0) {
    return { empty: true, idConstraint: null };
  }

  if (!statusFilter) {
    return { empty: false, idConstraint: { $in: bookmarkedIds } };
  }

  const solvedIds = [];
  const attemptedIds = [];
  const interactedSet = new Set();

  for (const rec of progressRecords) {
    const idStr = rec.problemId.toString();
    interactedSet.add(idStr);
    if (rec.status === 'Solved') {
      solvedIds.push(rec.problemId);
    } else if (rec.status === 'Attempted') {
      attemptedIds.push(rec.problemId);
    }
  }

  const bookmarkedSet = new Set(bookmarkedIds.map((id) => id.toString()));

  if (statusFilter === 'solved' || statusFilter === 'attempted') {
    const sourceIds = statusFilter === 'solved' ? solvedIds : attemptedIds;
    const filteredIds = bookmarkedOnly
      ? sourceIds.filter((id) => bookmarkedSet.has(id.toString()))
      : sourceIds;
    if (filteredIds.length === 0) {
      return { empty: true, idConstraint: null };
    }
    return { empty: false, idConstraint: { $in: filteredIds } };
  }

  // statusFilter === 'unsolved'
  if (bookmarkedOnly) {
    const unsolvedBookmarks = bookmarkedIds.filter((id) => !interactedSet.has(id.toString()));
    if (unsolvedBookmarks.length === 0) {
      return { empty: true, idConstraint: null };
    }
    return { empty: false, idConstraint: { $in: unsolvedBookmarks } };
  }

  const interactedIds = progressRecords.map((rec) => rec.problemId);
  if (interactedIds.length === 0) {
    return { empty: false, idConstraint: null };
  }
  return { empty: false, idConstraint: { $nin: interactedIds } };
}

/**
 * Queries problems using either indexed `.find()` or computed sort aggregation.
 */
async function querySortedProblems(filter, sortOption, { skip, limit }) {
  if (sortOption.mode === 'find') {
    return Problem.find(filter)
      .select('-judgeTestCases')
      .sort(sortOption.sortSpec)
      .skip(skip)
      .limit(limit)
      .lean();
  }

  if (sortOption.mode === 'difficulty') {
    return Problem.aggregate([
      { $match: filter },
      {
        $addFields: {
          _difficultyRank: {
            $cond: [
              { $eq: ['$difficulty', 'Easy'] },
              1,
              { $cond: [{ $eq: ['$difficulty', 'Medium'] }, 2, 3] }
            ]
          }
        }
      },
      {
        $sort: {
          _difficultyRank: sortOption.direction,
          title: 1,
          _id: 1
        }
      },
      { $project: { judgeTestCases: 0, _difficultyRank: 0 } },
      { $skip: skip },
      { $limit: limit }
    ]);
  }

  // sortOption.mode === 'acceptance'
  return Problem.aggregate([
    { $match: filter },
    {
      $addFields: {
        _hasReliableAcceptance: { $cond: [{ $gt: ['$submissionCount', 0] }, 1, 0] }
      }
    },
    {
      $sort: {
        _hasReliableAcceptance: -1,
        acceptanceRate: sortOption.direction,
        submissionCount: -1,
        _id: 1
      }
    },
    { $project: { judgeTestCases: 0, _hasReliableAcceptance: 0 } },
    { $skip: skip },
    { $limit: limit }
  ]);
}

/**
 * Fetches dynamic topic and difficulty facet counts from published problems in MongoDB.
 */
async function getCatalogFacets(includeUnpublished = false) {
  const facetMatch = includeUnpublished ? {} : { publicationStatus: 'published' };
  const [facetResult] = await Problem.aggregate([
    { $match: facetMatch },
    {
      $facet: {
        topics: [
          { $unwind: '$topics' },
          { $group: { _id: '$topics', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $project: { _id: 0, name: '$_id', count: 1 } }
        ],
        difficulties: [
          { $group: { _id: '$difficulty', count: { $sum: 1 } } },
          { $project: { _id: 0, name: '$_id', count: 1 } }
        ]
      }
    }
  ]);

  const difficultyCounts = { Easy: 0, Medium: 0, Hard: 0 };
  for (const item of facetResult?.difficulties || []) {
    if (item.name in difficultyCounts) {
      difficultyCounts[item.name] = item.count;
    }
  }

  return {
    topics: facetResult?.topics || [],
    difficulties: difficultyCounts
  };
}

/**
 * Service to retrieve a paginated, filtered, sorted list of published problems.
 * Annotates problems with user's solved status, bookmark status, and reliable acceptance rate.
 * Private judge test cases are strictly hidden.
 */
export async function getProblems(queryParams = {}, { userId = null, includeUnpublished = false } = {}) {
  const filter = buildProblemFilter(queryParams, includeUnpublished);
  const statusFilter = parseCatalogStatusFilter(queryParams);
  const bookmarkedOnly = queryParams.bookmarked === 'true' || queryParams.bookmarked === true;
  const sortOption = parseCatalogSortOption(queryParams);
  const { page, limit, skip } = getPaginationParams(queryParams);

  const [{ empty, idConstraint }, facets] = await Promise.all([
    resolveUserCatalogConstraints(userId, statusFilter, bookmarkedOnly),
    getCatalogFacets(includeUnpublished)
  ]);

  if (empty) {
    const meta = formatPaginationMeta(0, page, limit);
    return {
      problems: [],
      meta: { ...meta, facets }
    };
  }

  if (idConstraint) {
    filter._id = idConstraint;
  }

  const [rawProblems, totalItems] = await Promise.all([
    querySortedProblems(filter, sortOption, { skip, limit }),
    Problem.countDocuments(filter)
  ]);

  // If user is authenticated, annotate problems with their current progress and bookmark status
  let progressMap = new Map();
  let bookmarkSet = new Set();

  if (userId && rawProblems.length > 0) {
    const problemIds = rawProblems.map((p) => p._id);
    const [progressRecords, bookmarkRecords] = await Promise.all([
      ProblemProgress.find({
        userId,
        problemId: { $in: problemIds }
      }).lean(),
      Bookmark.find({
        userId,
        problemId: { $in: problemIds }
      }).lean()
    ]);

    progressMap = new Map(progressRecords.map((rec) => [rec.problemId.toString(), rec.status]));
    bookmarkSet = new Set(bookmarkRecords.map((b) => b.problemId.toString()));
  }

  const problems = rawProblems.map((p) => ({
    ...p,
    ...formatProblemAcceptance(p),
    status: userId ? progressMap.get(p._id.toString()) || 'Unsolved' : 'Unsolved',
    isBookmarked: userId ? bookmarkSet.has(p._id.toString()) : false
  }));

  const meta = formatPaginationMeta(totalItems, page, limit);

  return {
    problems,
    meta: { ...meta, facets }
  };
}

/**
 * Service to retrieve a single published problem by its unique slug.
 * Includes related published problems, solved status, bookmark status, and reliable acceptance rate.
 * Private judge test cases remain strictly inaccessible.
 */
export async function getProblemBySlug(slug, { userId = null, includeUnpublished = false } = {}) {
  const query = { slug };
  if (!includeUnpublished) {
    query.publicationStatus = 'published';
  }

  const problem = await Problem.findOne(query)
    .select('-judgeTestCases')
    .lean();

  if (!problem) {
    throw new AppError(`Problem not found with slug: '${slug}'`, 404, 'PROBLEM_NOT_FOUND');
  }

  // Ensure private judge test cases can never leak even if modified upstream
  delete problem.judgeTestCases;

  // Fetch related published problems sharing topics (or fallback to same difficulty)
  const problemTopics = Array.isArray(problem.topics) ? problem.topics : [];
  const topicRelatedRaw = problemTopics.length > 0
    ? await Problem.find({
        _id: { $ne: problem._id },
        publicationStatus: 'published',
        topics: { $in: problemTopics }
      })
        .select('title slug difficulty topics acceptanceRate submissionCount acceptedCount')
        .limit(10)
        .lean()
    : [];

  const topicSet = new Set(problemTopics);
  const rankedTopicRelated = topicRelatedRaw
    .map((candidate) => {
      const overlapCount = (candidate.topics || []).filter((t) => topicSet.has(t)).length;
      const sameDifficultyBoost = candidate.difficulty === problem.difficulty ? 1 : 0;
      return { candidate, score: overlapCount * 10 + sameDifficultyBoost };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.candidate.submissionCount || 0) - (a.candidate.submissionCount || 0)
    )
    .map((entry) => entry.candidate)
    .slice(0, 4);

  let relatedCandidates = rankedTopicRelated;
  if (relatedCandidates.length < 3) {
    const excludeIds = [problem._id, ...relatedCandidates.map((r) => r._id)];
    const fallbackRelated = await Problem.find({
      _id: { $nin: excludeIds },
      publicationStatus: 'published',
      difficulty: problem.difficulty
    })
      .select('title slug difficulty topics acceptanceRate submissionCount acceptedCount')
      .limit(4 - relatedCandidates.length)
      .lean();
    relatedCandidates = [...relatedCandidates, ...fallbackRelated];
  }

  let userProgress = { status: 'Unsolved' };
  let isBookmarked = false;
  let relatedProgressMap = new Map();

  if (userId) {
    const relatedIds = relatedCandidates.map((r) => r._id);
    const [progress, bookmark, relatedProgressRecords] = await Promise.all([
      ProblemProgress.findOne({
        userId,
        problemId: problem._id
      }).lean(),
      Bookmark.findOne({
        userId,
        problemId: problem._id
      }).lean(),
      relatedIds.length > 0
        ? ProblemProgress.find({
            userId,
            problemId: { $in: relatedIds }
          })
            .select('problemId status')
            .lean()
        : Promise.resolve([])
    ]);

    if (progress) {
      userProgress = {
        status: progress.status,
        solvedAt: progress.solvedAt
      };
    }
    if (bookmark) {
      isBookmarked = true;
    }
    relatedProgressMap = new Map(
      relatedProgressRecords.map((rec) => [rec.problemId.toString(), rec.status])
    );
  }

  const relatedProblems = relatedCandidates.map((rp) => ({
    _id: rp._id,
    title: rp.title,
    slug: rp.slug,
    difficulty: rp.difficulty,
    topics: Array.isArray(rp.topics) ? rp.topics : [],
    ...formatProblemAcceptance(rp),
    status: userId ? relatedProgressMap.get(rp._id.toString()) || 'Unsolved' : 'Unsolved'
  }));

  return {
    ...problem,
    ...formatProblemAcceptance(problem),
    status: userProgress.status,
    userProgress,
    isBookmarked,
    relatedProblems
  };
}

/**
 * Admin: Retrieve problems (including drafts & archived) with optional filtering and pagination.
 * Returns a plain array when pagination is omitted for backward compatibility.
 */
export async function getAllAdminProblems(queryParams = {}) {
  const { search, difficulty, publicationStatus, topic, page, limit } = queryParams || {};
  const filter = {};

  if (typeof difficulty === 'string' && difficulty.trim() && difficulty.toLowerCase() !== 'all') {
    filter.difficulty =
      difficulty.trim().charAt(0).toUpperCase() + difficulty.trim().slice(1).toLowerCase();
  }
  if (
    typeof publicationStatus === 'string' &&
    publicationStatus.trim() &&
    publicationStatus !== 'all'
  ) {
    filter.publicationStatus = publicationStatus.trim().toLowerCase();
  }
  if (typeof topic === 'string' && topic.trim() && topic.trim().toLowerCase() !== 'all') {
    filter.topics = topic.trim();
  }
  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: regex }, { slug: regex }];
  }

  const isPaginated = page !== undefined || limit !== undefined;
  let problemsQuery = Problem.find(filter).sort({ createdAt: -1 });
  let totalItems = 0;
  let parsedPage = 1;
  let parsedLimit = 20;

  if (isPaginated) {
    parsedPage = Math.max(1, Number.parseInt(page, 10) || 1);
    parsedLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
    const skip = (parsedPage - 1) * parsedLimit;
    const [paged, count] = await Promise.all([
      problemsQuery.skip(skip).limit(parsedLimit).lean(),
      Problem.countDocuments(filter)
    ]);
    problemsQuery = paged;
    totalItems = count;
  } else {
    problemsQuery = await problemsQuery.lean();
  }

  const problems = problemsQuery;
  let annotated = [];

  if (problems.length > 0) {
    const problemIds = problems.map((p) => p._id);
    const submissionCounts = await Submission.aggregate([
      { $match: { problemId: { $in: problemIds } } },
      { $group: { _id: '$problemId', totalSubmissions: { $sum: 1 } } }
    ]);

    const countMap = new Map();
    submissionCounts.forEach((s) => countMap.set(s._id.toString(), s.totalSubmissions));

    annotated = problems.map((p) => ({
      ...p,
      totalSubmissions: countMap.get(p._id.toString()) || 0
    }));
  }

  if (!isPaginated) {
    return annotated;
  }

  return {
    items: annotated,
    meta: formatPaginationMeta(totalItems, parsedPage, parsedLimit)
  };
}

/**
 * Admin: Retrieve a single problem by ID or slug including judge test cases.
 */
export async function getAdminProblem(idOrSlug) {
  const isObjectId = mongoose.Types.ObjectId.isValid(idOrSlug);
  const query = isObjectId ? { _id: idOrSlug } : { slug: idOrSlug };

  const problem = await Problem.findOne(query)
    .select('+judgeTestCases')
    .lean();

  if (!problem) {
    throw new AppError(`Problem not found with identifier: '${idOrSlug}'`, 404, 'PROBLEM_NOT_FOUND');
  }

  const submissionCount = await Submission.countDocuments({ problemId: problem._id });
  return {
    ...problem,
    totalSubmissions: submissionCount
  };
}

/**
 * Admin: Create a new problem with judge test cases and audit logging.
 */
export async function createProblem(problemData, adminUser = null, ipAddress = '') {
  const slug = problemData.slug.trim().toLowerCase();
  const existing = await Problem.findOne({ slug });
  if (existing) {
    throw new AppError(`A problem with slug '${slug}' already exists`, 409, 'DUPLICATE_SLUG');
  }

  const problem = await Problem.create({
    ...problemData,
    slug
  });

  if (adminUser) {
    await AuditLog.create({
      action: 'CREATE_PROBLEM',
      targetType: 'Problem',
      targetId: problem._id,
      targetTitle: problem.title,
      adminId: adminUser._id,
      adminUsername: adminUser.username,
      ipAddress,
      details: {
        slug: problem.slug,
        difficulty: problem.difficulty,
        publicationStatus: problem.publicationStatus,
        testCasesCount: problemData.judgeTestCases?.length || 0
      }
    });
  }

  const problemObj = problem.toObject();
  delete problemObj.__v;
  return problemObj;
}

/**
 * Admin: Update an existing problem by ID or slug with audit logging.
 */
export async function updateProblem(idOrSlug, updateData, adminUser = null, ipAddress = '') {
  const isObjectId = mongoose.Types.ObjectId.isValid(idOrSlug);
  const query = isObjectId ? { _id: idOrSlug } : { slug: idOrSlug };

  const problem = await Problem.findOne(query).select('+judgeTestCases');
  if (!problem) {
    throw new AppError(`Problem not found with identifier: '${idOrSlug}'`, 404, 'PROBLEM_NOT_FOUND');
  }

  // If slug is being updated, verify it doesn't conflict with another problem
  if (updateData.slug && updateData.slug.toLowerCase() !== problem.slug) {
    const slugExists = await Problem.findOne({
      slug: updateData.slug.toLowerCase(),
      _id: { $ne: problem._id }
    });
    if (slugExists) {
      throw new AppError(`Slug '${updateData.slug}' is already taken by another problem`, 409, 'DUPLICATE_SLUG');
    }
  }

  const prevTitle = problem.title;
  const prevStatus = problem.publicationStatus;

  Object.assign(problem, updateData);
  await problem.save();

  if (adminUser) {
    await AuditLog.create({
      action: 'UPDATE_PROBLEM',
      targetType: 'Problem',
      targetId: problem._id,
      targetTitle: problem.title,
      adminId: adminUser._id,
      adminUsername: adminUser.username,
      ipAddress,
      details: {
        previousTitle: prevTitle,
        previousStatus: prevStatus,
        difficulty: problem.difficulty,
        publicationStatus: problem.publicationStatus,
        updatedFields: Object.keys(updateData)
      }
    });
  }

  const problemObj = problem.toObject();
  delete problemObj.__v;
  return problemObj;
}

/**
 * Admin: Toggle or set publication status with audit logging.
 */
export async function updatePublicationStatus(idOrSlug, publicationStatus, adminUser = null, ipAddress = '') {
  const isObjectId = mongoose.Types.ObjectId.isValid(idOrSlug);
  const query = isObjectId ? { _id: idOrSlug } : { slug: idOrSlug };

  const existing = await Problem.findOne(query);
  if (!existing) {
    throw new AppError(`Problem not found with identifier: '${idOrSlug}'`, 404, 'PROBLEM_NOT_FOUND');
  }

  const prevStatus = existing.publicationStatus;
  existing.publicationStatus = publicationStatus;
  await existing.save();

  if (adminUser) {
    await AuditLog.create({
      action: 'TOGGLE_PUBLICATION',
      targetType: 'Problem',
      targetId: existing._id,
      targetTitle: existing.title,
      adminId: adminUser._id,
      adminUsername: adminUser.username,
      ipAddress,
      details: {
        previousStatus: prevStatus,
        newStatus: publicationStatus
      }
    });
  }

  return existing.toJSON();
}

/**
 * Admin: Delete a problem with submission history protection and audit logging.
 */
export async function deleteProblem(idOrSlug, { force = false } = {}, adminUser = null, ipAddress = '') {
  const isObjectId = mongoose.Types.ObjectId.isValid(idOrSlug);
  const query = isObjectId ? { _id: idOrSlug } : { slug: idOrSlug };

  const problem = await Problem.findOne(query);
  if (!problem) {
    throw new AppError(`Problem not found with identifier: '${idOrSlug}'`, 404, 'PROBLEM_NOT_FOUND');
  }

  const submissionCount = await Submission.countDocuments({ problemId: problem._id });
  if (submissionCount > 0 && !force) {
    throw new AppError(
      `Cannot delete problem "${problem.title}" because it has ${submissionCount} submission record(s). Unpublish or archive the problem instead to preserve audit history, or confirm permanent deletion with force=true.`,
      409,
      'PROBLEM_HAS_SUBMISSIONS'
    );
  }

  await Problem.deleteOne({ _id: problem._id });
  await ProblemProgress.deleteMany({ problemId: problem._id });
  await Bookmark.deleteMany({ problemId: problem._id });
  if (force && submissionCount > 0) {
    await Submission.deleteMany({ problemId: problem._id });
  }

  if (adminUser) {
    await AuditLog.create({
      action: 'DELETE_PROBLEM',
      targetType: 'Problem',
      targetId: problem._id,
      targetTitle: problem.title,
      adminId: adminUser._id,
      adminUsername: adminUser.username,
      ipAddress,
      details: {
        forced: force,
        submissionsDeleted: submissionCount
      }
    });
  }

  return {
    deleted: true,
    id: problem._id,
    submissionsDeleted: force ? submissionCount : 0
  };
}

/**
 * Admin: Retrieve paginated, filterable audit logs for administrative oversight.
 */
export async function getAuditLogs({ page = 1, limit = 20, action, search } = {}) {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (parsedPage - 1) * parsedLimit;

  const filter = {};
  if (typeof action === 'string' && action && action !== 'all') {
    filter.action = action;
  }
  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ targetTitle: regex }, { adminUsername: regex }];
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    AuditLog.countDocuments(filter)
  ]);

  return {
    items: logs,
    pagination: {
      page: parsedPage,
      limit: parsedLimit,
      totalItems: total,
      totalPages: Math.ceil(total / parsedLimit) || 1
    }
  };
}
