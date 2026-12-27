const assert = require('node:assert/strict');
const test = require('node:test');
const Question = require('../models/Question');
const User = require('../models/User');
const questionRoutes = require('../routes/questionRoutes');
const { protect } = require('../middleware/authMiddleware');
const {
  getBookmarks,
  getDailyQuestionIndex,
  getQuestionOfTheDay,
  getQuestion,
  listQuestions,
  parseQuestionListQuery,
  selectDailyQuestion,
  updateBookmark
} = require('../controllers/questionController');

const questionId = '507f1f77bcf86cd799439011';

function createResponse() {
  return {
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
}

function createQuestionQuery(result) {
  return {
    select() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve(result); }
  };
}

function createUserQuery(result) {
  return {
    select() { return this; },
    populate() { return this; },
    lean() { return Promise.resolve(result); }
  };
}

test('question list validates inputs and escapes search operators', () => {
  const parsed = parseQuestionListQuery({
    search: 'useEffect.*',
    role: 'Frontend Developer',
    category: 'React',
    difficulty: 'Intermediate',
    page: '2',
    limit: '5'
  });

  assert.equal(parsed.page, 2);
  assert.equal(parsed.limit, 5);
  assert.equal(parsed.filter.role, 'Frontend Developer');
  assert.equal(parsed.filter.category, 'React');
  assert.equal(parsed.filter.difficulty, 'Intermediate');
  assert.equal(parsed.filter.$or[0].questionText.test('useEffect.*'), true);
  assert.equal(parsed.filter.$or[0].questionText.test('useEffectZZ'), false);
  assert.match(parseQuestionListQuery({ difficulty: 'Expert' }).error, /Difficulty/);
  assert.match(parseQuestionListQuery({ page: '0' }).error, /Page and limit/);
});

test('all question bank routes use the existing authentication middleware', () => {
  assert.equal(questionRoutes.stack[0].handle, protect);
  assert.equal(questionRoutes.stack.filter((layer) => layer.route).length, 7);
});

test('question list applies filters, pagination, and the authenticated user bookmarks', async () => {
  const originalCountDocuments = Question.countDocuments;
  const originalFind = Question.find;
  const originalDistinct = Question.distinct;
  const originalUserFindById = User.findById;
  const queryFilter = {};
  const questions = [
    { _id: questionId, questionText: 'What is a closure?', role: 'Frontend Developer' }
  ];
  let skipValue;
  let limitValue;

  Question.countDocuments = async (filter) => {
    Object.assign(queryFilter, filter);
    return 13;
  };
  Question.find = () => {
    const query = createQuestionQuery(questions);
    query.skip = (value) => {
      skipValue = value;
      return query;
    };
    query.limit = (value) => {
      limitValue = value;
      return query;
    };
    return query;
  };
  Question.distinct = async (field) =>
    field === 'role' ? ['Frontend Developer'] : ['JavaScript'];
  User.findById = (id) => {
    assert.equal(id, 'user-123');
    return createUserQuery({ bookmarks: [questionId] });
  };

  const response = createResponse();
  try {
    await listQuestions({
      query: {
        search: 'closure',
        role: 'Frontend Developer',
        category: 'JavaScript',
        difficulty: 'Beginner',
        page: '2',
        limit: '5'
      },
      user: { _id: 'user-123' }
    }, response);
  } finally {
    Question.countDocuments = originalCountDocuments;
    Question.find = originalFind;
    Question.distinct = originalDistinct;
    User.findById = originalUserFindById;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(queryFilter.role, 'Frontend Developer');
  assert.equal(queryFilter.category, 'JavaScript');
  assert.equal(queryFilter.difficulty, 'Beginner');
  assert.deepEqual(queryFilter.isActive, { $ne: false });
  assert.equal(queryFilter.$or[0].questionText.test('closure'), true);
  assert.equal(skipValue, 5);
  assert.equal(limitValue, 5);
  assert.equal(response.body.questions[0].isBookmarked, true);
  assert.deepEqual(response.body.filters, {
    roles: ['Frontend Developer'],
    categories: ['JavaScript']
  });
  assert.equal(response.body.pagination.totalPages, 3);
  assert.equal(response.body.pagination.hasPreviousPage, true);
  assert.equal(response.body.pagination.hasNextPage, true);
});

test('daily question selection stays fixed for a given UTC date', () => {
  const questions = [
    { _id: 'question-1' },
    { _id: 'question-2' },
    { _id: 'question-3' }
  ];
  const firstDay = new Date('2026-12-05T00:01:00.000Z');
  const sameDay = new Date('2026-12-05T23:59:00.000Z');

  assert.equal(getDailyQuestionIndex(firstDay, 3), getDailyQuestionIndex(sameDay, 3));
  assert.equal(
    selectDailyQuestion(questions, firstDay)._id,
    selectDailyQuestion(questions, sameDay)._id
  );
  assert.equal(selectDailyQuestion([], firstDay), null);
});

test('daily question endpoint returns an existing bookmarked question consistently', async () => {
  const originalFind = Question.find;
  const originalUserFindById = User.findById;
  const questions = [
    { _id: 'question-1', questionText: 'Existing question one' },
    { _id: 'question-2', questionText: 'Existing question two' }
  ];
  Question.find = (filter) => {
    assert.deepEqual(filter, { isActive: { $ne: false } });
    return createQuestionQuery(questions);
  };
  User.findById = () => createUserQuery({ bookmarks: [questions[0]._id, questions[1]._id] });

  const firstResponse = createResponse();
  const secondResponse = createResponse();
  try {
    await getQuestionOfTheDay({ user: { _id: 'user-1' } }, firstResponse);
    await getQuestionOfTheDay({ user: { _id: 'user-1' } }, secondResponse);
  } finally {
    Question.find = originalFind;
    User.findById = originalUserFindById;
  }

  assert.equal(firstResponse.statusCode, 200);
  assert.equal(firstResponse.body.question._id, secondResponse.body.question._id);
  assert.equal(firstResponse.body.isBookmarked, true);
});

test('direct question lookup excludes inactive questions', async () => {
  const originalFindOne = Question.findOne;
  const originalUserFindById = User.findById;
  let databaseFilter = null;

  Question.findOne = (filter) => {
    databaseFilter = filter;
    return {
      select() {
        return {
          lean() {
            return Promise.resolve(null);
          }
        };
      }
    };
  };
  User.findById = () => createUserQuery({ bookmarks: [] });

  const response = createResponse();
  try {
    await getQuestion({
      params: { id: questionId },
      user: { _id: 'user-123' }
    }, response);
  } finally {
    Question.findOne = originalFindOne;
    User.findById = originalUserFindById;
  }

  assert.deepEqual(databaseFilter, {
    _id: questionId,
    isActive: { $ne: false }
  });
  assert.equal(response.statusCode, 404);
});

test('bookmark add and remove are atomic and scoped to the requested user', async () => {
  const originalQuestionFindById = Question.findById;
  const originalUserFindByIdAndUpdate = User.findByIdAndUpdate;
  const updates = [];

  Question.findById = (id) => {
    assert.equal(id, questionId);
    return createQuestionQuery({ _id: questionId });
  };
  User.findByIdAndUpdate = (userId, update, options) => {
    updates.push({ userId, update, options });
    return {
      select() { return Promise.resolve({ _id: userId }); }
    };
  };

  const firstUserResponse = createResponse();
  const secondUserResponse = createResponse();
  const removeResponse = createResponse();
  try {
    await updateBookmark({ params: { id: questionId }, user: { _id: 'user-1' } }, firstUserResponse, true);
    await updateBookmark({ params: { id: questionId }, user: { _id: 'user-1' } }, secondUserResponse, true);
    await updateBookmark({ params: { id: questionId }, user: { _id: 'user-2' } }, removeResponse, false);
  } finally {
    Question.findById = originalQuestionFindById;
    User.findByIdAndUpdate = originalUserFindByIdAndUpdate;
  }

  assert.deepEqual(updates.map((item) => item.userId), ['user-1', 'user-1', 'user-2']);
  assert.deepEqual(updates[0].update, { $addToSet: { bookmarks: questionId } });
  assert.deepEqual(updates[1].update, { $addToSet: { bookmarks: questionId } });
  assert.deepEqual(updates[2].update, { $pull: { bookmarks: questionId } });
  assert.equal(updates[0].options.runValidators, true);
  assert.equal(firstUserResponse.body.bookmarked, true);
  assert.equal(secondUserResponse.body.bookmarked, true);
  assert.equal(removeResponse.body.bookmarked, false);
});

test('bookmark endpoint rejects invalid and missing question IDs', async () => {
  const originalQuestionFindById = Question.findById;
  let databaseLookups = 0;
  Question.findById = () => {
    databaseLookups += 1;
    return createQuestionQuery(null);
  };

  const invalidResponse = createResponse();
  const missingResponse = createResponse();
  try {
    await updateBookmark({
      params: { id: 'not-an-object-id' },
      user: { _id: 'user-1' }
    }, invalidResponse, true);
    await updateBookmark({
      params: { id: questionId },
      user: { _id: 'user-1' }
    }, missingResponse, true);
  } finally {
    Question.findById = originalQuestionFindById;
  }

  assert.equal(invalidResponse.statusCode, 400);
  assert.equal(missingResponse.statusCode, 404);
  assert.equal(databaseLookups, 1);
});

test('bookmark list reads and deduplicates only the authenticated user bookmarks', async () => {
  const originalUserFindById = User.findById;
  let requestedUserId;
  const savedQuestion = { _id: questionId, questionText: 'Saved question' };
  User.findById = (id) => {
    requestedUserId = id;
    return createUserQuery({ bookmarks: [savedQuestion, savedQuestion, null] });
  };

  const response = createResponse();
  try {
    await getBookmarks({ user: { _id: 'user-2' } }, response);
  } finally {
    User.findById = originalUserFindById;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(requestedUserId, 'user-2');
  assert.deepEqual(response.body.questions, [savedQuestion]);
});
