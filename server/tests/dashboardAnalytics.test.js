const assert = require('node:assert/strict');
const test = require('node:test');
const Attempt = require('../models/Attempt');
const {
  buildAnalytics,
  buildStats,
  getDashboardStats
} = require('../controllers/dashboardController');

function createAttempt({ id, role, score, submittedAt, answers, questionCount }) {
  return {
    _id: { toString: () => id },
    role,
    score,
    submittedAt: new Date(submittedAt),
    createdAt: new Date(submittedAt),
    questions: Array.from({ length: questionCount }, (_, index) => `question-${id}-${index}`),
    answers
  };
}

const attempts = [
  createAttempt({
    id: 'attempt-1',
    role: 'Frontend',
    score: 60,
    submittedAt: '2026-01-01T10:00:00.000Z',
    questionCount: 2,
    answers: [
      {
        question: { category: 'JavaScript', difficulty: 'Beginner' },
        answer: 'A response',
        score: 20
      },
      {
        question: { category: 'JavaScript', difficulty: 'Intermediate' },
        answer: '',
        score: 40
      }
    ]
  }),
  createAttempt({
    id: 'attempt-2',
    role: 'Backend',
    score: 90,
    submittedAt: '2026-01-02T10:00:00.000Z',
    questionCount: 1,
    answers: [
      {
        question: { category: 'JavaScript', difficulty: 'Beginner' },
        answer: 'A response',
        score: 90
      }
    ]
  }),
  createAttempt({
    id: 'attempt-3',
    role: 'Backend',
    score: 80,
    submittedAt: '2026-01-03T10:00:00.000Z',
    questionCount: 1,
    answers: [
      {
        question: { category: 'Databases', difficulty: 'Advanced' },
        answer: 'A response',
        score: 80
      }
    ]
  })
];

test('zero interviews return empty metrics and a first-interview suggestion', () => {
  const stats = buildStats([]);
  const analytics = buildAnalytics([], stats);

  assert.deepEqual(stats, {
    totalInterviews: 0,
    averageScore: 0,
    bestScore: 0,
    totalAttemptedQuestions: 0,
    totalUnansweredQuestions: 0
  });
  assert.equal(analytics.latestScore, null);
  assert.deepEqual(analytics.scoreTrend, []);
  assert.match(analytics.improvementSuggestions[0], /Complete a practice interview/);
});

test('multiple interviews calculate aggregate, role, category, and difficulty results', () => {
  const stats = buildStats(attempts);
  const analytics = buildAnalytics([...attempts].reverse(), stats);

  assert.deepEqual(stats, {
    totalInterviews: 3,
    averageScore: 76.7,
    bestScore: 90,
    totalAttemptedQuestions: 3,
    totalUnansweredQuestions: 1
  });
  assert.equal(analytics.latestScore, 80);
  assert.deepEqual(analytics.scoreTrend.map((item) => item.score), [60, 90, 80]);
  assert.deepEqual(analytics.rolePerformance, [
    { role: 'Backend', averageScore: 85, interviewCount: 2 },
    { role: 'Frontend', averageScore: 60, interviewCount: 1 }
  ]);
  assert.deepEqual(analytics.categoryPerformance, [
    {
      category: 'Databases',
      averageScore: 80,
      questionCount: 1,
      attemptedCount: 1,
      unansweredCount: 0
    },
    {
      category: 'JavaScript',
      averageScore: 50,
      questionCount: 3,
      attemptedCount: 2,
      unansweredCount: 1
    }
  ]);
  assert.deepEqual(analytics.difficultyPerformance.map((item) => [
    item.difficulty,
    item.averageScore
  ]), [
    ['Advanced', 80],
    ['Beginner', 55],
    ['Intermediate', 40]
  ]);
  assert.ok(analytics.improvementSuggestions.some((suggestion) =>
    suggestion.includes('JavaScript') && suggestion.includes('50%')
  ));
  assert.ok(analytics.improvementSuggestions.some((suggestion) =>
    suggestion.includes('Intermediate') && suggestion.includes('40%')
  ));
});

test('dashboard analytics queries are scoped to the authenticated user', async () => {
  const originalFind = Attempt.find;
  const queryFilters = [];
  const userAttempts = attempts.slice(0, 1);
  const query = (result) => ({
    select() { return this; },
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve(result); }
  });

  Attempt.find = (filter) => {
    queryFilters.push(filter);
    return query(userAttempts);
  };

  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await getDashboardStats({ user: { _id: 'authenticated-user-id' } }, response);
  } finally {
    Attempt.find = originalFind;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(queryFilters.length, 2);
  for (const filter of queryFilters) {
    assert.deepEqual(filter, { user: 'authenticated-user-id', status: 'completed' });
  }
  assert.equal(response.body.stats.totalInterviews, userAttempts.length);
});
