const Attempt = require('../models/Attempt');

function parsePageValue(value, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;

  const parsedValue = Number(value);
  if (!Number.isSafeInteger(parsedValue) || parsedValue < 1 || parsedValue > maximum) {
    return null;
  }

  return parsedValue;
}

function readFilterValue(value, maximumLength) {
  if (value === undefined) return '';
  if (typeof value !== 'string') return null;

  const trimmedValue = value.trim();
  if (trimmedValue.length > maximumLength) return null;
  return trimmedValue;
}

function roundAverage(total, count) {
  return count ? Math.round((total / count) * 10) / 10 : 0;
}

function getRolePerformance(attempts) {
  const scoresByRole = new Map();

  for (const attempt of attempts) {
    if (!Number.isFinite(attempt.score)) continue;
    const scores = scoresByRole.get(attempt.role) || { total: 0, count: 0 };
    scores.total += attempt.score;
    scores.count += 1;
    scoresByRole.set(attempt.role, scores);
  }

  return Array.from(scoresByRole, ([role, scores]) => ({
    role,
    averageScore: roundAverage(scores.total, scores.count),
    interviewCount: scores.count
  })).sort((first, second) => second.averageScore - first.averageScore);
}

function getQuestionPerformance(attempts, field) {
  const scoresByValue = new Map();

  for (const attempt of attempts) {
    for (const answer of attempt.answers) {
      const question = answer.question;
      const value = question && question[field];
      if (typeof value !== 'string' || !value || !Number.isFinite(answer.score)) continue;

      const scores = scoresByValue.get(value) || {
        total: 0,
        questionCount: 0,
        attemptedCount: 0,
        unansweredCount: 0
      };
      scores.total += answer.score;
      scores.questionCount += 1;

      if (typeof answer.answer === 'string' && answer.answer.trim()) {
        scores.attemptedCount += 1;
      } else {
        scores.unansweredCount += 1;
      }

      scoresByValue.set(value, scores);
    }
  }

  return Array.from(scoresByValue, ([label, scores]) => ({
    [field]: label,
    averageScore: roundAverage(scores.total, scores.questionCount),
    questionCount: scores.questionCount,
    attemptedCount: scores.attemptedCount,
    unansweredCount: scores.unansweredCount
  })).sort((first, second) => second.averageScore - first.averageScore);
}

function getCategoryPerformance(attempts) {
  return getQuestionPerformance(attempts, 'category');
}

function getScoreTrend(attempts) {
  return attempts
    .filter((attempt) => Number.isFinite(attempt.score))
    .map((attempt) => ({
      id: attempt._id.toString(),
      role: attempt.role,
      score: attempt.score,
      submittedAt: attempt.submittedAt || attempt.createdAt
    }))
    .sort((first, second) =>
      new Date(first.submittedAt).getTime() - new Date(second.submittedAt).getTime() ||
      first.id.localeCompare(second.id)
    );
}

function getImprovementSuggestions(
  stats,
  rolePerformance,
  categoryPerformance,
  difficultyPerformance
) {
  if (stats.totalInterviews === 0) {
    return ['Complete a practice interview to start building your performance analytics.'];
  }

  const suggestions = [];

  if (stats.totalUnansweredQuestions > 0) {
    suggestions.push(
      `Try to answer every question. You left ${stats.totalUnansweredQuestions} question(s) unanswered.`
    );
  }

  const practiceCategory = [...categoryPerformance]
    .filter((topic) => topic.averageScore < 80)
    .sort((first, second) => first.averageScore - second.averageScore)[0];
  if (practiceCategory) {
    suggestions.push(
      `Practise ${practiceCategory.category}: its average is ${practiceCategory.averageScore}% across ${practiceCategory.questionCount} evaluated question(s), below the 80% strong-topic benchmark.`
    );
  }

  const weakestRole = [...rolePerformance].sort(
    (first, second) => first.averageScore - second.averageScore
  )[0];
  if (weakestRole && weakestRole.averageScore < 80) {
    suggestions.push(
      `Practise the ${weakestRole.role} role: its average score is ${weakestRole.averageScore}% across ${weakestRole.interviewCount} interview(s).`
    );
  }

  const practiceDifficulty = [...difficultyPerformance]
    .filter((difficulty) => difficulty.averageScore < 80)
    .sort((first, second) => first.averageScore - second.averageScore)[0];
  if (practiceDifficulty) {
    suggestions.push(
      `Review ${practiceDifficulty.difficulty} questions: the average score is ${practiceDifficulty.averageScore}% across ${practiceDifficulty.questionCount} evaluated question(s).`
    );
  }

  if (suggestions.length === 0) {
    suggestions.push('Your scored topics and roles are at or above 80%. Keep practising to maintain your results.');
  }

  return suggestions;
}

function buildAnalytics(attempts, stats) {
  const rolePerformance = getRolePerformance(attempts);
  const categoryPerformance = getCategoryPerformance(attempts);
  const difficultyPerformance = getQuestionPerformance(attempts, 'difficulty');
  const scoreTrend = getScoreTrend(attempts);
  const weakTopics = categoryPerformance
    .filter((topic) => topic.averageScore < 50)
    .sort((first, second) => first.averageScore - second.averageScore);

  return {
    latestScore: scoreTrend.length ? scoreTrend[scoreTrend.length - 1].score : null,
    scoreTrend,
    rolePerformance,
    categoryPerformance,
    difficultyPerformance,
    strongTopics: categoryPerformance.filter((topic) => topic.averageScore >= 80),
    weakTopics,
    improvementSuggestions: getImprovementSuggestions(
      stats,
      rolePerformance,
      categoryPerformance,
      difficultyPerformance
    )
  };
}

function buildStats(attempts) {
  let totalScore = 0;
  let scoredInterviewCount = 0;
  let bestScore = 0;
  let totalQuestions = 0;
  let totalAttemptedQuestions = 0;

  for (const attempt of attempts) {
    if (Number.isFinite(attempt.score)) {
      totalScore += attempt.score;
      scoredInterviewCount += 1;
      bestScore = Math.max(bestScore, attempt.score);
    }

    totalQuestions += attempt.questions.length;
    for (const answer of attempt.answers) {
      if (typeof answer.answer === 'string' && answer.answer.trim()) {
        totalAttemptedQuestions += 1;
      }
    }
  }

  return {
    totalInterviews: attempts.length,
    averageScore: roundAverage(totalScore, scoredInterviewCount),
    bestScore,
    totalAttemptedQuestions,
    totalUnansweredQuestions: Math.max(0, totalQuestions - totalAttemptedQuestions)
  };
}

async function getDashboardStats(req, res) {
  try {
    const filter = { user: req.user._id, status: 'completed' };
    const [completedAttempts, recentAttempts] = await Promise.all([
      Attempt.find(filter)
        .select('role score questions answers.question answers.answer answers.score submittedAt createdAt')
        .populate({ path: 'answers.question', select: 'category difficulty' })
        .sort({ submittedAt: 1, _id: 1 })
        .lean(),
      Attempt.find(filter)
        .sort({ submittedAt: -1, _id: -1 })
        .limit(5)
        .select('role category difficulty score submittedAt questions')
        .lean()
    ]);

    const stats = buildStats(completedAttempts);
    const analytics = buildAnalytics(completedAttempts, stats);
    const recentHistory = recentAttempts.map((attempt) => ({
      id: attempt._id.toString(),
      role: attempt.role,
      category: attempt.category,
      difficulty: attempt.difficulty,
      score: attempt.score,
      questionCount: attempt.questions.length,
      submittedAt: attempt.submittedAt
    }));

    return res.status(200).json({
      stats,
      recentHistory,
      analytics
    });
  } catch (error) {
    console.error('Dashboard stats error:', error.message);
    return res.status(500).json({ message: 'Unable to load dashboard stats right now.' });
  }
}

async function getAttemptHistory(req, res) {
  try {
    const page = parsePageValue(req.query.page, 1, 10000);
    const limit = parsePageValue(req.query.limit, 10, 50);
    const role = readFilterValue(req.query.role, 100);
    const category = readFilterValue(req.query.category, 80);
    const difficulty = readFilterValue(req.query.difficulty, 80);
    const sort = req.query.sort === undefined ? 'newest' : req.query.sort;

    if (page === null || limit === null) {
      return res.status(400).json({ message: 'Page and limit must be valid positive numbers.' });
    }

    if (role === null || category === null || difficulty === null) {
      return res.status(400).json({ message: 'History filters must be valid text values.' });
    }

    if (!['newest', 'oldest'].includes(sort)) {
      return res.status(400).json({ message: 'Sort must be newest or oldest.' });
    }

    if (
      difficulty &&
      !['Beginner', 'Intermediate', 'Advanced', 'Any difficulty'].includes(difficulty)
    ) {
      return res.status(400).json({ message: 'Difficulty filter is invalid.' });
    }

    const filter = { user: req.user._id, status: 'completed' };
    if (role) filter.role = role;
    if (category) filter.category = category;
    if (difficulty) filter.difficulty = difficulty;

    const sortDirection = sort === 'oldest' ? 1 : -1;
    const skip = (page - 1) * limit;
    const [totalCount, attempts] = await Promise.all([
      Attempt.countDocuments(filter),
      Attempt.find(filter)
        .sort({ submittedAt: sortDirection, _id: sortDirection })
        .skip(skip)
        .limit(limit)
        .select('role category difficulty score submittedAt')
        .lean()
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / limit));
    const history = attempts.map((attempt) => ({
      id: attempt._id.toString(),
      role: attempt.role,
      category: attempt.category,
      difficulty: attempt.difficulty,
      score: attempt.score,
      submittedAt: attempt.submittedAt
    }));

    return res.status(200).json({
      attempts: history,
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
    console.error('Attempt history error:', error.message);
    return res.status(500).json({ message: 'Unable to load interview history right now.' });
  }
}

module.exports = {
  buildAnalytics,
  buildStats,
  getDashboardStats,
  getAttemptHistory
};
