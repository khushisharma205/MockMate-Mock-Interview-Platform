const User = require('../models/User');
const Attempt = require('../models/Attempt');
const Booking = require('../models/Booking');
const Question = require('../models/Question');

const userFields = '_id name email role createdAt';
const recentBookingFields = '_id bookingId name preferredRole status createdAt';
const maximumPage = 10000;
const maximumPageSize = 100;

function parsePageValue(value, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;

  const parsedValue = Number(value);
  return Number.isSafeInteger(parsedValue) && parsedValue >= 1 && parsedValue <= maximum
    ? parsedValue
    : null;
}

function readFilterValue(value, maximumLength) {
  if (value === undefined) return '';
  if (typeof value !== 'string') return null;

  const trimmedValue = value.trim();
  return trimmedValue.length <= maximumLength ? trimmedValue : null;
}

function escapeSearch(search) {
  return search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function roundAverage(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
}

function parseUserListQuery(query) {
  const page = parsePageValue(query.page, 1, maximumPage);
  const limit = parsePageValue(query.limit, 20, maximumPageSize);
  const search = readFilterValue(query.search, 100);
  const role = readFilterValue(query.role, 10);

  if (page === null || limit === null) {
    return { error: 'Page and limit must be valid positive numbers.' };
  }
  if (search === null || role === null) {
    return { error: 'Search and role filters must be valid text.' };
  }
  if (role && !['All', 'user', 'admin'].includes(role)) {
    return { error: 'Role must be All, user, or admin.' };
  }

  const filter = {};
  if (role && role !== 'All') filter.role = role;
  if (search) {
    const expression = new RegExp(escapeSearch(search), 'i');
    filter.$or = [{ name: expression }, { email: expression }];
  }

  return { page, limit, search, role: role || 'All', filter };
}

async function getOverview(req, res) {
  try {
    const [totalUsers, totalAdmins, completedInterviews, totalBookings, activeBookings,
      pendingBookings, confirmedBookings, completedBookings, totalQuestions, recentUsers,
      recentBookings] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'admin' }),
      Attempt.countDocuments({ status: 'completed' }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: { $in: ['Pending', 'Approved', 'Confirmed'] } }),
      Booking.countDocuments({ status: 'Pending' }),
      Booking.countDocuments({ status: 'Confirmed' }),
      Booking.countDocuments({ status: 'Completed' }),
      Question.countDocuments({ isActive: { $ne: false } }),
      User.find()
        .select(userFields)
        .sort({ createdAt: -1, _id: -1 })
        .limit(6)
        .lean(),
      Booking.find()
        .select(recentBookingFields)
        .sort({ createdAt: -1, _id: -1 })
        .limit(6)
        .lean()
    ]);

    return res.status(200).json({
      stats: {
        totalUsers,
        totalAdmins,
        completedInterviews,
        totalBookings,
        activeBookings,
        pendingBookings,
        confirmedBookings,
        completedBookings,
        totalQuestions
      },
      recentUsers,
      recentBookings
    });
  } catch (error) {
    console.error('Admin overview error:', error.message);
    return res.status(500).json({ message: 'Unable to load admin dashboard right now.' });
  }
}

async function getUsers(req, res) {
  try {
    const parsedQuery = parseUserListQuery(req.query);
    if (parsedQuery.error) {
      return res.status(400).json({ message: parsedQuery.error });
    }

    const { page, limit, filter } = parsedQuery;
    const [totalCount, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select(userFields)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
    ]);

    const userIds = users.map((user) => user._id);
    const [attemptActivity, bookingActivity] = userIds.length
      ? await Promise.all([
        Attempt.aggregate([
          { $match: { user: { $in: userIds }, status: 'completed' } },
          { $group: { _id: '$user', completedInterviews: { $sum: 1 } } }
        ]),
        Booking.aggregate([
          { $match: { user: { $in: userIds } } },
          { $group: { _id: '$user', bookingCount: { $sum: 1 } } }
        ])
      ])
      : [[], []];

    const interviewsByUser = new Map(
      attemptActivity.map((item) => [item._id.toString(), item.completedInterviews])
    );
    const bookingsByUser = new Map(
      bookingActivity.map((item) => [item._id.toString(), item.bookingCount])
    );
    const totalPages = Math.max(1, Math.ceil(totalCount / limit));

    return res.status(200).json({
      users: users.map((user) => ({
        ...user,
        activity: {
          completedInterviews: interviewsByUser.get(user._id.toString()) || 0,
          bookings: bookingsByUser.get(user._id.toString()) || 0
        }
      })),
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasPreviousPage: page > 1,
        hasNextPage: page < totalPages
      }
    });
  } catch (error) {
    console.error('Admin user list error:', error.message);
    return res.status(500).json({ message: 'Unable to load users right now.' });
  }
}

async function getAttempts(req, res) {
  try {
    const attempts = await Attempt.find()
      .populate('user', 'name email')
      .select('user role category difficulty status score submittedAt questions')
      .sort({ createdAt: -1 });

    const attemptList = attempts.map((attempt) => ({
      id: attempt._id,
      user: attempt.user
        ? { name: attempt.user.name, email: attempt.user.email }
        : null,
      role: attempt.role,
      category: attempt.category,
      difficulty: attempt.difficulty,
      status: attempt.status,
      score: attempt.score,
      questionCount: attempt.questions.length,
      submittedAt: attempt.submittedAt
    }));

    return res.status(200).json({ attempts: attemptList });
  } catch (error) {
    console.error('Admin attempt list error:', error.message);
    return res.status(500).json({ message: 'Unable to load attempts right now.' });
  }
}

function buildInterviewStatistics(
  summary,
  attemptsOverTime,
  roleDistribution,
  categoryDistribution,
  recentAttempts
) {
  return {
    summary: {
      completedInterviews: summary.completedInterviews || 0,
      averageScore: roundAverage(summary.averageScore)
    },
    attemptsOverTime: attemptsOverTime.map((item) => ({
      period: item._id,
      count: item.count
    })),
    popularRoles: roleDistribution.map((item) => ({
      role: item._id,
      count: item.count,
      averageScore: roundAverage(item.averageScore)
    })),
    popularCategories: categoryDistribution.map((item) => ({
      category: item._id,
      count: item.count
    })),
    recentActivity: recentAttempts.map((attempt) => ({
      id: attempt._id.toString(),
      user: attempt.user ? { name: attempt.user.name, email: attempt.user.email } : null,
      role: attempt.role,
      category: attempt.category,
      score: Number.isFinite(attempt.score) ? attempt.score : null,
      submittedAt: attempt.submittedAt || attempt.createdAt
    }))
  };
}

async function getInterviewStatistics(req, res) {
  try {
    const completedFilter = { status: 'completed' };
    const [summaryResults, attemptsOverTime, roleDistribution, categoryDistribution, recentAttempts] =
      await Promise.all([
        Attempt.aggregate([
          { $match: completedFilter },
          {
            $group: {
              _id: null,
              completedInterviews: { $sum: 1 },
              averageScore: { $avg: '$score' }
            }
          }
        ]),
        Attempt.aggregate([
          { $match: completedFilter },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: '%Y-%m',
                  date: { $ifNull: ['$submittedAt', '$createdAt'] }
                }
              },
              count: { $sum: 1 }
            }
          },
          { $sort: { _id: 1 } }
        ]),
        Attempt.aggregate([
          { $match: completedFilter },
          {
            $group: {
              _id: '$role',
              count: { $sum: 1 },
              averageScore: { $avg: '$score' }
            }
          },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 8 }
        ]),
        Attempt.aggregate([
          { $match: completedFilter },
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 8 }
        ]),
        Attempt.find(completedFilter)
          .populate('user', 'name email')
          .select('user role category score submittedAt createdAt')
          .sort({ submittedAt: -1, _id: -1 })
          .limit(8)
          .lean()
      ]);

    return res.status(200).json(buildInterviewStatistics(
      summaryResults[0] || {},
      attemptsOverTime,
      roleDistribution,
      categoryDistribution,
      recentAttempts
    ));
  } catch (error) {
    console.error('Admin interview statistics error:', error.message);
    return res.status(500).json({ message: 'Unable to load interview statistics right now.' });
  }
}

module.exports = {
  buildInterviewStatistics,
  getAttempts,
  getInterviewStatistics,
  getOverview,
  getUsers,
  parseUserListQuery
};
