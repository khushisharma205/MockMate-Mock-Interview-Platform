const mongoose = require('mongoose');
const Question = require('../models/Question');
const User = require('../models/User');

const publicQuestionFields = '_id questionText role category difficulty';
const validDifficulties = ['Beginner', 'Intermediate', 'Advanced'];
const maximumPage = 10000;
const maximumPageSize = 50;
const defaultPageSize = 12;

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

function escapeSearch(search) {
  return search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseQuestionListQuery(query) {
  const page = parsePageValue(query.page, 1, maximumPage);
  const limit = parsePageValue(query.limit, defaultPageSize, maximumPageSize);
  const search = readFilterValue(query.search, 100);
  const role = readFilterValue(query.role, 100);
  const category = readFilterValue(query.category, 80);
  const difficulty = readFilterValue(query.difficulty, 20);

  if (page === null || limit === null) {
    return { error: 'Page and limit must be valid positive numbers.' };
  }

  if (search === null || role === null || category === null || difficulty === null) {
    return { error: 'Search and filter values must be valid text.' };
  }

  if (difficulty && !validDifficulties.includes(difficulty)) {
    return { error: 'Difficulty must be Beginner, Intermediate, or Advanced.' };
  }

  const filter = {};
  if (role) filter.role = role;
  if (category) filter.category = category;
  if (difficulty) filter.difficulty = difficulty;
  if (search) {
    const searchRegex = new RegExp(escapeSearch(search), 'i');
    filter.$or = [
      { questionText: searchRegex },
      { keywords: searchRegex }
    ];
  }

  return { page, limit, filter };
}

function getDailyQuestionIndex(date, count) {
  if (count < 1) return -1;

  const dayNumber = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000
  );
  return dayNumber % count;
}

function selectDailyQuestion(questions, date = new Date()) {
  if (questions.length === 0) return null;
  return questions[getDailyQuestionIndex(date, questions.length)];
}

function isValidQuestionId(id) {
  return typeof id === 'string' && mongoose.isObjectIdOrHexString(id);
}

async function listQuestions(req, res) {
  try {
    const parsedQuery = parseQuestionListQuery(req.query);
    if (parsedQuery.error) {
      return res.status(400).json({ message: parsedQuery.error });
    }

    const { page, limit, filter } = parsedQuery;
    const [totalCount, questions, roles, categories, user] = await Promise.all([
      Question.countDocuments({ ...filter, isActive: { $ne: false } }),
      Question.find({ ...filter, isActive: { $ne: false } })
        .select(publicQuestionFields)
        .sort({ role: 1, category: 1, difficulty: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Question.distinct('role', { isActive: { $ne: false } }),
      Question.distinct('category', { isActive: { $ne: false } }),
      User.findById(req.user._id).select('bookmarks').lean()
    ]);

    if (!user) {
      return res.status(404).json({ message: 'User account was not found.' });
    }

    const bookmarkIds = new Set((user.bookmarks || []).map((id) => id.toString()));
    const totalPages = Math.max(1, Math.ceil(totalCount / limit));

    return res.status(200).json({
      questions: questions.map((question) => ({
        ...question,
        isBookmarked: bookmarkIds.has(question._id.toString())
      })),
      filters: {
        roles: roles.sort((first, second) => first.localeCompare(second)),
        categories: categories.sort((first, second) => first.localeCompare(second))
      },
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
    console.error('Question list error:', error.message);
    return res.status(500).json({ message: 'Unable to load questions right now.' });
  }
}

async function getQuestionOfTheDay(req, res) {
  try {
    const [questions, user] = await Promise.all([
      Question.find({ isActive: { $ne: false } })
        .select(publicQuestionFields)
        .sort({ _id: 1 })
        .lean(),
      User.findById(req.user._id).select('bookmarks').lean()
    ]);

    if (questions.length === 0) {
      return res.status(404).json({ message: 'No questions are available yet.' });
    }
    if (!user) {
      return res.status(404).json({ message: 'User account was not found.' });
    }

    const question = selectDailyQuestion(questions);
    const bookmarkIds = new Set((user.bookmarks || []).map((id) => id.toString()));

    return res.status(200).json({
      question,
      isBookmarked: bookmarkIds.has(question._id.toString())
    });
  } catch (error) {
    console.error('Question of the day error:', error.message);
    return res.status(500).json({ message: 'Unable to load the question of the day.' });
  }
}

async function getQuestion(req, res) {
  try {
    if (!isValidQuestionId(req.params.id)) {
      return res.status(400).json({ message: 'Question ID is invalid.' });
    }

    const [question, user] = await Promise.all([
      Question.findOne({
        _id: req.params.id,
        isActive: { $ne: false }
      }).select(publicQuestionFields).lean(),
      User.findById(req.user._id).select('bookmarks').lean()
    ]);

    if (!question) {
      return res.status(404).json({ message: 'Question was not found.' });
    }
    if (!user) {
      return res.status(404).json({ message: 'User account was not found.' });
    }

    const isBookmarked = (user.bookmarks || []).some(
      (id) => id.toString() === question._id.toString()
    );
    return res.status(200).json({ question, isBookmarked });
  } catch (error) {
    console.error('Question lookup error:', error.message);
    return res.status(500).json({ message: 'Unable to load this question right now.' });
  }
}

async function getBookmarks(req, res) {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'bookmarks',
      select: publicQuestionFields
    }).lean();

    if (!user) {
      return res.status(404).json({ message: 'User account was not found.' });
    }

    const uniqueQuestions = new Map();
    for (const question of user.bookmarks || []) {
      if (question && question._id) {
        uniqueQuestions.set(question._id.toString(), question);
      }
    }

    return res.status(200).json({ questions: Array.from(uniqueQuestions.values()) });
  } catch (error) {
    console.error('Bookmark list error:', error.message);
    return res.status(500).json({ message: 'Unable to load bookmarks right now.' });
  }
}

async function updateBookmark(req, res, isBookmarked) {
  try {
    if (!isValidQuestionId(req.params.id)) {
      return res.status(400).json({ message: 'Question ID is invalid.' });
    }

    const question = await Question.findById(req.params.id).select('_id isActive').lean();
    if (!question) {
      return res.status(404).json({ message: 'Question was not found.' });
    }
    if (isBookmarked && question.isActive === false) {
      return res.status(404).json({ message: 'This question is no longer available to bookmark.' });
    }

    const update = isBookmarked
      ? { $addToSet: { bookmarks: question._id } }
      : { $pull: { bookmarks: question._id } };
    const user = await User.findByIdAndUpdate(req.user._id, update, {
      new: true,
      runValidators: true
    }).select('_id');

    if (!user) {
      return res.status(404).json({ message: 'User account was not found.' });
    }

    return res.status(200).json({ bookmarked: isBookmarked });
  } catch (error) {
    console.error('Bookmark update error:', error.message);
    return res.status(500).json({ message: 'Unable to update this bookmark right now.' });
  }
}

async function toggleBookmark(req, res) {
  try {
    if (!isValidQuestionId(req.params.id)) {
      return res.status(400).json({ message: 'Question ID is invalid.' });
    }

    const question = await Question.findById(req.params.id).select('_id').lean();
    if (!question) {
      return res.status(404).json({ message: 'Question was not found.' });
    }

    const user = await User.findById(req.user._id).select('bookmarks').lean();
    if (!user) {
      return res.status(404).json({ message: 'User account was not found.' });
    }

    const isBookmarked = (user.bookmarks || []).some(
      (id) => id.toString() === question._id.toString()
    );
    return updateBookmark(req, res, !isBookmarked);
  } catch (error) {
    console.error('Bookmark update error:', error.message);
    return res.status(500).json({ message: 'Unable to update this bookmark right now.' });
  }
}

module.exports = {
  getBookmarks,
  getDailyQuestionIndex,
  getQuestion,
  getQuestionOfTheDay,
  listQuestions,
  parseQuestionListQuery,
  selectDailyQuestion,
  toggleBookmark,
  updateBookmark
};
