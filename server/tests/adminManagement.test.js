const assert = require('node:assert/strict');
const test = require('node:test');
const User = require('../models/User');
const Attempt = require('../models/Attempt');
const Booking = require('../models/Booking');
const Question = require('../models/Question');
const adminRoutes = require('../routes/adminRoutes');
const bookingRoutes = require('../routes/bookingRoutes');
const { adminOnly, protect } = require('../middleware/authMiddleware');
const {
  getInterviewStatistics,
  getOverview,
  getUsers,
  parseUserListQuery
} = require('../controllers/adminController');
const {
  createQuestion,
  deleteQuestion,
  updateQuestion
} = require('../controllers/adminQuestionController');
const {
  cancelMyBooking,
  getAdminBookings,
  updateBooking
} = require('../controllers/bookingController');
const { startAttempt } = require('../controllers/attemptController');

const questionId = '507f1f77bcf86cd799439011';
const bookingObjectId = '507f1f77bcf86cd799439012';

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

function createQuery(result, onSelect) {
  const query = {
    select(fields) {
      if (onSelect) onSelect(fields);
      return query;
    },
    sort(value) {
      query.sortValue = value;
      return query;
    },
    skip(value) {
      query.skipValue = value;
      return query;
    },
    limit(value) {
      query.limitValue = value;
      return query;
    },
    populate() {
      return query;
    },
    lean() {
      return Promise.resolve(result);
    }
  };
  return query;
}

function createSelectedResult(result, onSelect) {
  return {
    select(fields) {
      if (onSelect) onSelect(fields);
      return Promise.resolve(result);
    }
  };
}

test('every admin API route uses authentication and admin authorization', () => {
  const adminApiRoutes = adminRoutes.stack.filter((layer) => layer.route);
  assert.ok(adminApiRoutes.length >= 8);
  for (const layer of adminApiRoutes) {
    assert.equal(layer.route.stack[0].handle, protect);
    assert.equal(layer.route.stack[1].handle, adminOnly);
  }

  const bookingAdminRoutes = bookingRoutes.stack
    .filter((layer) => layer.route && layer.route.path.includes('/admin'));
  assert.equal(bookingAdminRoutes.length, 2);
  for (const layer of bookingAdminRoutes) {
    assert.equal(layer.route.stack[0].handle, protect);
    assert.equal(layer.route.stack[1].handle, adminOnly);
  }
});

test('normal users are rejected by admin authorization middleware', () => {
  const response = createResponse();
  let nextCalled = false;
  adminOnly({ user: { _id: 'user-1', role: 'user' } }, response, () => {
    nextCalled = true;
  });

  assert.equal(response.statusCode, 403);
  assert.equal(nextCalled, false);
});

test('admin overview returns real aggregate counts and safe recent records', async () => {
  const originals = {
    userCount: User.countDocuments,
    userFind: User.find,
    attemptCount: Attempt.countDocuments,
    bookingCount: Booking.countDocuments,
    bookingFind: Booking.find,
    questionCount: Question.countDocuments
  };
  const userSelects = [];
  const userCounts = [];
  const bookingCounts = [];

  User.countDocuments = async (filter) => {
    userCounts.push(filter);
    return filter && filter.role === 'admin' ? 2 : 18;
  };
  User.find = () => createQuery([
    { _id: 'user-1', name: 'Recent User', email: 'recent@example.com', role: 'user' }
  ], (fields) => userSelects.push(fields));
  Attempt.countDocuments = async (filter) => {
    assert.deepEqual(filter, { status: 'completed' });
    return 32;
  };
  Booking.countDocuments = async (filter) => {
    bookingCounts.push(filter);
    if (!filter) return 14;
    if (filter.status.$in) return 8;
    return { Pending: 3, Confirmed: 4, Completed: 5 }[filter.status] || 0;
  };
  Booking.find = () => createQuery([
    {
      _id: 'booking-1',
      name: 'Candidate',
      email: 'candidate@example.com',
      status: 'Pending',
      paymentStatus: 'Pending'
    }
  ]);
  Question.countDocuments = async (filter) => {
    assert.deepEqual(filter, { isActive: { $ne: false } });
    return 67;
  };

  const response = createResponse();
  try {
    await getOverview({}, response);
  } finally {
    User.countDocuments = originals.userCount;
    User.find = originals.userFind;
    Attempt.countDocuments = originals.attemptCount;
    Booking.countDocuments = originals.bookingCount;
    Booking.find = originals.bookingFind;
    Question.countDocuments = originals.questionCount;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.stats, {
    totalUsers: 18,
    totalAdmins: 2,
    completedInterviews: 32,
    totalBookings: 14,
    activeBookings: 8,
    pendingBookings: 3,
    confirmedBookings: 4,
    completedBookings: 5,
    totalQuestions: 67
  });
  assert.deepEqual(userCounts, [undefined, { role: 'admin' }]);
  assert.deepEqual(bookingCounts, [
    undefined,
    { status: { $in: ['Pending', 'Approved', 'Confirmed'] } },
    { status: 'Pending' },
    { status: 'Confirmed' },
    { status: 'Completed' }
  ]);
  assert.equal(userSelects[0].includes('password'), false);
  assert.equal(response.body.recentUsers[0].email, 'recent@example.com');
});

test('user management validates search, applies role filters, and returns activity without hashes', async () => {
  const parsed = parseUserListQuery({
    search: 'name.*',
    role: 'user',
    page: '2',
    limit: '5'
  });
  assert.equal(parsed.filter.$or[0].name.test('name.*'), true);
  assert.equal(parsed.filter.$or[0].name.test('nameXXX'), false);
  assert.match(parseUserListQuery({ role: 'owner' }).error, /Role/);

  const originals = {
    userCount: User.countDocuments,
    userFind: User.find,
    attemptAggregate: Attempt.aggregate,
    bookingAggregate: Booking.aggregate
  };
  let queryFilter;
  let selectedFields;
  let requestedSkip;
  let requestedLimit;
  User.countDocuments = async (filter) => {
    queryFilter = filter;
    return 11;
  };
  User.find = (filter) => {
    assert.deepEqual(filter, queryFilter);
    const query = createQuery([{
      _id: 'user-7',
      name: 'Casey Candidate',
      email: 'casey@example.com',
      role: 'user',
      createdAt: new Date('2026-01-01T00:00:00.000Z')
    }], (fields) => {
      selectedFields = fields;
    });
    const originalSkip = query.skip;
    query.skip = (value) => {
      requestedSkip = value;
      return originalSkip(value);
    };
    const originalLimit = query.limit;
    query.limit = (value) => {
      requestedLimit = value;
      return originalLimit(value);
    };
    return query;
  };
  Attempt.aggregate = async (pipeline) => {
    assert.deepEqual(pipeline[0].$match, { user: { $in: ['user-7'] }, status: 'completed' });
    return [{ _id: 'user-7', completedInterviews: 4 }];
  };
  Booking.aggregate = async (pipeline) => {
    assert.deepEqual(pipeline[0].$match, { user: { $in: ['user-7'] } });
    return [{ _id: 'user-7', bookingCount: 2 }];
  };

  const response = createResponse();
  try {
    await getUsers({
      query: { search: 'casey', role: 'user', page: '2', limit: '5' }
    }, response);
  } finally {
    User.countDocuments = originals.userCount;
    User.find = originals.userFind;
    Attempt.aggregate = originals.attemptAggregate;
    Booking.aggregate = originals.bookingAggregate;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(queryFilter.role, 'user');
  assert.equal(queryFilter.$or[0].name.test('Casey'), true);
  assert.equal(requestedSkip, 5);
  assert.equal(requestedLimit, 5);
  assert.equal(selectedFields.includes('password'), false);
  assert.deepEqual(response.body.users[0].activity, {
    completedInterviews: 4,
    bookings: 2
  });
  assert.equal(response.body.pagination.totalPages, 3);
});

test('admin interview statistics use completed records and map score and popularity aggregates', async () => {
  const originalAggregate = Attempt.aggregate;
  const originalFind = Attempt.find;
  let aggregateCall = 0;
  Attempt.aggregate = async (pipeline) => {
    assert.deepEqual(pipeline[0].$match, { status: 'completed' });
    aggregateCall += 1;
    return [
      [{ completedInterviews: 3, averageScore: 76.666 }],
      [{ _id: '2026-11', count: 2 }, { _id: '2026-12', count: 1 }],
      [{ _id: 'Frontend', count: 2, averageScore: 80 }],
      [{ _id: 'JavaScript', count: 3 }]
    ][aggregateCall - 1];
  };
  Attempt.find = (filter) => {
    assert.deepEqual(filter, { status: 'completed' });
    return createQuery([{
      _id: { toString: () => 'attempt-1' },
      user: { name: 'Candidate', email: 'candidate@example.com' },
      role: 'Frontend',
      category: 'JavaScript',
      score: 90,
      submittedAt: new Date('2026-12-01T00:00:00.000Z')
    }]);
  };

  const response = createResponse();
  try {
    await getInterviewStatistics({}, response);
  } finally {
    Attempt.aggregate = originalAggregate;
    Attempt.find = originalFind;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.summary, {
    completedInterviews: 3,
    averageScore: 76.7
  });
  assert.deepEqual(response.body.attemptsOverTime, [
    { period: '2026-11', count: 2 },
    { period: '2026-12', count: 1 }
  ]);
  assert.deepEqual(response.body.popularRoles, [
    { role: 'Frontend', count: 2, averageScore: 80 }
  ]);
  assert.equal(response.body.popularCategories[0].category, 'JavaScript');
  assert.equal(response.body.recentActivity[0].user.name, 'Candidate');
});

test('question creation rejects missing fields and duplicate text', async () => {
  const originalFindOne = Question.findOne;
  const originalCreate = Question.create;
  let createCount = 0;
  let duplicateFilter;
  Question.findOne = (filter) => {
    duplicateFilter = filter;
    return createSelectedResult({ _id: questionId });
  };
  Question.create = async () => {
    createCount += 1;
    return { _id: questionId };
  };

  const invalidResponse = createResponse();
  const duplicateResponse = createResponse();
  try {
    await createQuestion({ body: { questionText: 'Incomplete' } }, invalidResponse);
    await createQuestion({
      body: {
        questionText: '  What is a closure?  ',
        role: 'Frontend',
        category: 'JavaScript',
        difficulty: 'Beginner',
        expectedAnswer: 'A closure retains lexical scope.',
        keywords: ['closure']
      }
    }, duplicateResponse);
  } finally {
    Question.findOne = originalFindOne;
    Question.create = originalCreate;
  }

  assert.equal(invalidResponse.statusCode, 400);
  assert.equal(duplicateResponse.statusCode, 409);
  assert.equal(duplicateFilter.questionText.$options, 'i');
  assert.equal(createCount, 0);
});

test('question creation stores validated fields and defaults the question to active', async () => {
  const originals = {
    findOne: Question.findOne,
    create: Question.create
  };
  let createdQuestion;
  Question.findOne = () => createSelectedResult(null);
  Question.create = async (question) => {
    createdQuestion = question;
    return { _id: questionId, ...question };
  };

  const response = createResponse();
  try {
    await createQuestion({
      body: {
        questionText: '  What is a closure? ',
        role: ' Frontend ',
        category: ' JavaScript ',
        difficulty: 'Beginner',
        expectedAnswer: ' A closure retains lexical scope. ',
        keywords: ['closure', 'closure', 'scope']
      }
    }, response);
  } finally {
    Question.findOne = originals.findOne;
    Question.create = originals.create;
  }

  assert.equal(response.statusCode, 201);
  assert.deepEqual(createdQuestion, {
    questionText: 'What is a closure?',
    role: 'Frontend',
    category: 'JavaScript',
    expectedAnswer: 'A closure retains lexical scope.',
    difficulty: 'Beginner',
    keywords: ['closure', 'scope'],
    isActive: true
  });
  assert.equal(response.body.question._id, questionId);
});

test('question updates validate and save edited fields without accepting arbitrary fields', async () => {
  const originals = {
    findOne: Question.findOne,
    update: Question.findByIdAndUpdate
  };
  let savedUpdate;
  Question.findOne = () => createSelectedResult(null);
  Question.findByIdAndUpdate = (id, update, options) => {
    assert.equal(id, questionId);
    savedUpdate = update;
    assert.equal(options.new, true);
    assert.equal(options.runValidators, true);
    return createSelectedResult({
      _id: id,
      ...update.$set
    });
  };

  const response = createResponse();
  try {
    await updateQuestion({
      params: { id: questionId },
      body: {
        questionText: 'Updated question text',
        role: 'Backend',
        category: 'Databases',
        difficulty: 'Advanced',
        expectedAnswer: 'Updated expected answer',
        keywords: ['indexes'],
        isActive: false,
        roleChange: 'admin'
      }
    }, response);
  } finally {
    Question.findOne = originals.findOne;
    Question.findByIdAndUpdate = originals.update;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(savedUpdate.$set, {
    questionText: 'Updated question text',
    role: 'Backend',
    category: 'Databases',
    expectedAnswer: 'Updated expected answer',
    difficulty: 'Advanced',
    keywords: ['indexes'],
    isActive: false
  });
});

test('referenced questions are safely deactivated instead of removed', async () => {
  const originals = {
    findById: Question.findById,
    update: Question.findByIdAndUpdate,
    delete: Question.findByIdAndDelete,
    attemptExists: Attempt.exists,
    userExists: User.exists
  };
  const question = { _id: questionId, isActive: true };
  let savedUpdate;
  let deleteCount = 0;
  Question.findById = () => createSelectedResult(question);
  Attempt.exists = async (filter) => {
    assert.deepEqual(filter, {
      $or: [{ questions: questionId }, { 'answers.question': questionId }]
    });
    return true;
  };
  User.exists = async () => false;
  Question.findByIdAndUpdate = (id, update, options) => {
    assert.equal(id, questionId);
    assert.equal(options.runValidators, true);
    savedUpdate = update;
    return createSelectedResult({ ...question, isActive: false });
  };
  Question.findByIdAndDelete = async () => {
    deleteCount += 1;
    return question;
  };

  const response = createResponse();
  try {
    await deleteQuestion({ params: { id: questionId } }, response);
  } finally {
    Question.findById = originals.findById;
    Question.findByIdAndUpdate = originals.update;
    Question.findByIdAndDelete = originals.delete;
    Attempt.exists = originals.attemptExists;
    User.exists = originals.userExists;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.action, 'deactivated');
  assert.deepEqual(savedUpdate, { $set: { isActive: false } });
  assert.equal(deleteCount, 0);
});

test('unreferenced questions are deactivated without deleting their records', async () => {
  const originals = {
    findById: Question.findById,
    update: Question.findByIdAndUpdate,
    attemptExists: Attempt.exists,
    userExists: User.exists
  };
  let savedUpdate;
  Question.findById = () => createSelectedResult({ _id: questionId, isActive: true });
  Attempt.exists = async () => false;
  User.exists = async () => false;
  Question.findByIdAndUpdate = (id, update, options) => {
    assert.equal(id, questionId);
    assert.equal(options.runValidators, true);
    savedUpdate = update;
    return createSelectedResult({ _id: id, isActive: false });
  };

  const response = createResponse();
  try {
    await deleteQuestion({ params: { id: questionId } }, response);
  } finally {
    Question.findById = originals.findById;
    Question.findByIdAndUpdate = originals.update;
    Attempt.exists = originals.attemptExists;
    User.exists = originals.userExists;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.action, 'deactivated');
  assert.deepEqual(savedUpdate, { $set: { isActive: false } });
  assert.match(response.body.message, /record was preserved/);
});

test('new practice attempts exclude deactivated questions', async () => {
  const originals = {
    questionFind: Question.find,
    attemptFind: Attempt.find,
    attemptCreate: Attempt.create
  };
  let questionFilter;
  Question.find = (filter) => {
    questionFilter = filter;
    return {
      select() {
        return Promise.resolve([{ _id: questionId, questionText: 'Active question' }]);
      }
    };
  };
  Attempt.find = (filter) => {
    assert.deepEqual(filter, {
      user: 'user-1',
      role: 'Frontend',
      difficulty: 'Any difficulty',
      status: 'completed'
    });
    return createSelectedResult([]);
  };
  Attempt.create = async (attempt) => ({
    ...attempt,
    _id: { toString: () => 'attempt-1' }
  });

  const response = createResponse();
  try {
    await startAttempt({
      body: {
        role: 'Frontend',
        category: 'Any category',
        difficulty: 'Any difficulty',
        questionCount: 1
      },
      user: { _id: 'user-1' }
    }, response);
  } finally {
    Question.find = originals.questionFind;
    Attempt.find = originals.attemptFind;
    Attempt.create = originals.attemptCreate;
  }

  assert.equal(response.statusCode, 201);
  assert.deepEqual(questionFilter, { role: 'Frontend', isActive: { $ne: false } });
  assert.equal(response.body.attempt.questions[0].questionText, 'Active question');
});

test('booking query validates and combines escaped search, status, payment, and pagination', async () => {
  const originalCountDocuments = Booking.countDocuments;
  const originalFind = Booking.find;
  let requestedFilter;
  let requestedSkip;
  let requestedLimit;
  Booking.countDocuments = async (filter) => {
    requestedFilter = filter;
    return 12;
  };
  Booking.find = (filter) => {
    assert.deepEqual(filter, requestedFilter);
    const query = createQuery([{ _id: 'booking-1', status: 'Confirmed' }]);
    const originalSkip = query.skip;
    query.skip = (value) => {
      requestedSkip = value;
      return originalSkip(value);
    };
    const originalLimit = query.limit;
    query.limit = (value) => {
      requestedLimit = value;
      return originalLimit(value);
    };
    return query;
  };

  const response = createResponse();
  try {
    await getAdminBookings({
      query: {
        search: 'candidate.*',
        status: 'Confirmed',
        paymentStatus: 'Pending',
        page: '2',
        limit: '5'
      }
    }, response);
  } finally {
    Booking.countDocuments = originalCountDocuments;
    Booking.find = originalFind;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(requestedFilter.$and[0].status, 'Confirmed');
  assert.equal(requestedFilter.$and[1].$or[0].bookingId.test('candidate.*'), true);
  assert.equal(requestedFilter.$and[1].$or[0].bookingId.test('candidateAAA'), false);
  assert.equal(requestedFilter.$and[2].$or[0].paymentStatus, 'Pending');
  assert.equal(requestedSkip, 5);
  assert.equal(requestedLimit, 5);
  assert.equal(response.body.pagination.totalPages, 3);
});

test('booking cancellation is allowed only for the owning user', async () => {
  const originalFindOne = Booking.findOne;
  let saveCount = 0;
  const booking = {
    _id: bookingObjectId,
    status: 'Pending',
    async save() {
      saveCount += 1;
    }
  };

  Booking.findOne = async (filter) => {
    assert.equal(filter._id, bookingObjectId);
    if (filter.user === 'user-a') return booking;
    return null;
  };

  const userBResponse = createResponse();
  const userAResponse = createResponse();
  try {
    await cancelMyBooking({
      params: { id: bookingObjectId },
      user: { _id: 'user-b' }
    }, userBResponse);

    assert.equal(booking.status, 'Pending');
    assert.equal(saveCount, 0);

    await cancelMyBooking({
      params: { id: bookingObjectId },
      user: { _id: 'user-a' }
    }, userAResponse);
  } finally {
    Booking.findOne = originalFindOne;
  }

  assert.equal(userBResponse.statusCode, 404);
  assert.equal(userBResponse.body.message, 'Booking was not found.');
  assert.equal(saveCount, 1);
  assert.equal(booking.status, 'Cancelled');
  assert.equal(userAResponse.statusCode, 200);
  assert.equal(userAResponse.body.booking.status, 'Cancelled');
});

test('booking status and manual payment updates remain independent', async () => {
  const originalFindById = Booking.findById;
  const booking = {
    _id: bookingObjectId,
    status: 'Pending',
    paymentStatus: 'Pending',
    paymentConfirmed: false,
    async save() {}
  };
  Booking.findById = async (id) => {
    assert.equal(id, bookingObjectId);
    return booking;
  };

  const confirmResponse = createResponse();
  const paymentResponse = createResponse();
  const completeResponse = createResponse();
  const observedStates = [];
  try {
    await updateBooking({
      params: { id: bookingObjectId },
      body: { action: 'confirm' }
    }, confirmResponse);
    observedStates.push({ status: booking.status, paymentStatus: booking.paymentStatus });
    await updateBooking({
      params: { id: bookingObjectId },
      body: { action: 'verify-payment' }
    }, paymentResponse);
    observedStates.push({ status: booking.status, paymentStatus: booking.paymentStatus });
    await updateBooking({
      params: { id: bookingObjectId },
      body: { action: 'complete' }
    }, completeResponse);
    observedStates.push({ status: booking.status, paymentStatus: booking.paymentStatus });
  } finally {
    Booking.findById = originalFindById;
  }

  assert.equal(confirmResponse.statusCode, 200);
  assert.deepEqual(observedStates[0], { status: 'Confirmed', paymentStatus: 'Pending' });
  assert.equal(paymentResponse.statusCode, 200);
  assert.deepEqual(observedStates[1], { status: 'Confirmed', paymentStatus: 'Verified' });
  assert.equal(paymentResponse.body.booking.paymentConfirmed, true);
  assert.equal(completeResponse.statusCode, 200);
  assert.deepEqual(observedStates[2], { status: 'Completed', paymentStatus: 'Verified' });
});
