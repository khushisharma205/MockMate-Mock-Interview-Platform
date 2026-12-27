const mongoose = require('mongoose');
const Attempt = require('../models/Attempt');
const Question = require('../models/Question');
const User = require('../models/User');

const questionFields =
  '_id questionText role category difficulty expectedAnswer keywords isActive createdAt updatedAt';
const validDifficulties = ['Beginner', 'Intermediate', 'Advanced'];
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

function isValidQuestionId(id) {
  return typeof id === 'string' && mongoose.isObjectIdOrHexString(id);
}

function parseQuestionListQuery(query) {
  const page = parsePageValue(query.page, 1, maximumPage);
  const limit = parsePageValue(query.limit, 20, maximumPageSize);
  const search = readFilterValue(query.search, 100);
  const role = readFilterValue(query.role, 100);
  const category = readFilterValue(query.category, 80);
  const difficulty = readFilterValue(query.difficulty, 20);
  const status = readFilterValue(query.status, 10);

  if (page === null || limit === null) {
    return { error: 'Page and limit must be valid positive numbers.' };
  }
  if ([search, role, category, difficulty, status].includes(null)) {
    return { error: 'Search and filter values must be valid text.' };
  }
  if (difficulty && !validDifficulties.includes(difficulty)) {
    return { error: 'Difficulty must be Beginner, Intermediate, or Advanced.' };
  }
  if (status && !['All', 'Active', 'Inactive'].includes(status)) {
    return { error: 'Question status must be All, Active, or Inactive.' };
  }

  const filter = {};
  if (role) filter.role = role;
  if (category) filter.category = category;
  if (difficulty) filter.difficulty = difficulty;
  if (status === 'Active') filter.isActive = { $ne: false };
  if (status === 'Inactive') filter.isActive = false;
  if (search) {
    const expression = new RegExp(escapeSearch(search), 'i');
    filter.$or = [
      { questionText: expression },
      { role: expression },
      { category: expression }
    ];
  }

  return { page, limit, filter };
}

function parseQuestionPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Provide question details.' };
  }

  const fields = [
    ['questionText', 1000],
    ['role', 100],
    ['category', 80],
    ['expectedAnswer', 10000]
  ];
  const question = {};
  for (const [field, maximumLength] of fields) {
    if (typeof body[field] !== 'string') {
      return { error: `${field} is required.` };
    }
    const value = body[field].trim();
    if (!value || value.length > maximumLength) {
      return { error: `${field} must be between 1 and ${maximumLength} characters.` };
    }
    question[field] = value;
  }

  if (!validDifficulties.includes(body.difficulty)) {
    return { error: 'Difficulty must be Beginner, Intermediate, or Advanced.' };
  }
  question.difficulty = body.difficulty;

  if (body.keywords !== undefined) {
    if (
      !Array.isArray(body.keywords) ||
      body.keywords.length > 50 ||
      body.keywords.some((keyword) =>
        typeof keyword !== 'string' || !keyword.trim() || keyword.trim().length > 100
      )
    ) {
      return { error: 'Keywords must be a list of up to 50 non-empty values.' };
    }
    question.keywords = Array.from(new Set(
      body.keywords.map((keyword) => keyword.trim())
    ));
  } else {
    question.keywords = [];
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') {
      return { error: 'Question active status must be true or false.' };
    }
    question.isActive = body.isActive;
  }

  return { question };
}

function duplicateQuestionFilter(questionText, excludeId) {
  const filter = {
    questionText: {
      $regex: `^${escapeSearch(questionText)}$`,
      $options: 'i'
    }
  };
  if (excludeId) filter._id = { $ne: excludeId };
  return filter;
}

async function getQuestions(req, res) {
  try {
    const parsedQuery = parseQuestionListQuery(req.query);
    if (parsedQuery.error) {
      return res.status(400).json({ message: parsedQuery.error });
    }

    const { page, limit, filter } = parsedQuery;
    const [totalCount, questions, roles, categories] = await Promise.all([
      Question.countDocuments(filter),
      Question.find(filter)
        .select(questionFields)
        .sort({ updatedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Question.distinct('role'),
      Question.distinct('category')
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / limit));
    return res.status(200).json({
      questions,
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
    console.error('Admin question list error:', error.message);
    return res.status(500).json({ message: 'Unable to load questions right now.' });
  }
}

async function createQuestion(req, res) {
  try {
    const parsedPayload = parseQuestionPayload(req.body);
    if (parsedPayload.error) {
      return res.status(400).json({ message: parsedPayload.error });
    }

    const duplicate = await Question.findOne(
      duplicateQuestionFilter(parsedPayload.question.questionText)
    ).select('_id');
    if (duplicate) {
      return res.status(409).json({ message: 'A question with this text already exists.' });
    }

    const question = await Question.create({
      ...parsedPayload.question,
      isActive: parsedPayload.question.isActive === undefined
        ? true
        : parsedPayload.question.isActive
    });
    return res.status(201).json({ message: 'Question created successfully.', question });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A question with this text already exists.' });
    }
    console.error('Admin question creation error:', error.message);
    return res.status(500).json({ message: 'Unable to create this question right now.' });
  }
}

async function updateQuestion(req, res) {
  try {
    if (!isValidQuestionId(req.params.id)) {
      return res.status(400).json({ message: 'Question ID is invalid.' });
    }

    const parsedPayload = parseQuestionPayload(req.body);
    if (parsedPayload.error) {
      return res.status(400).json({ message: parsedPayload.error });
    }

    const duplicate = await Question.findOne(
      duplicateQuestionFilter(parsedPayload.question.questionText, req.params.id)
    ).select('_id');
    if (duplicate) {
      return res.status(409).json({ message: 'A question with this text already exists.' });
    }

    const question = await Question.findByIdAndUpdate(
      req.params.id,
      { $set: parsedPayload.question },
      { new: true, runValidators: true }
    ).select(questionFields);

    if (!question) {
      return res.status(404).json({ message: 'Question was not found.' });
    }
    return res.status(200).json({ message: 'Question updated successfully.', question });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A question with this text already exists.' });
    }
    console.error('Admin question update error:', error.message);
    return res.status(500).json({ message: 'Unable to update this question right now.' });
  }
}

async function deleteQuestion(req, res) {
  try {
    if (!isValidQuestionId(req.params.id)) {
      return res.status(400).json({ message: 'Question ID is invalid.' });
    }

    const question = await Question.findById(req.params.id).select('_id isActive');
    if (!question) {
      return res.status(404).json({ message: 'Question was not found.' });
    }

    const [attemptReference, bookmarkReference] = await Promise.all([
      Attempt.exists({
        $or: [{ questions: question._id }, { 'answers.question': question._id }]
      }),
      User.exists({ bookmarks: question._id })
    ]);

    const deactivatedQuestion = question.isActive === false
      ? question
      : await Question.findByIdAndUpdate(
        question._id,
        { $set: { isActive: false } },
        { new: true, runValidators: true }
      ).select(questionFields);

    if (!deactivatedQuestion) {
      return res.status(404).json({ message: 'Question was not found.' });
    }
    return res.status(200).json({
      action: 'deactivated',
      message: attemptReference || bookmarkReference
        ? 'This question is used by interview history or a bookmark, so it was deactivated to preserve those records.'
        : 'Question deactivated and removed from the practice bank. Its record was preserved.',
      question: deactivatedQuestion
    });
  } catch (error) {
    console.error('Admin question deletion error:', error.message);
    return res.status(500).json({ message: 'Unable to delete this question right now.' });
  }
}

module.exports = {
  createQuestion,
  deleteQuestion,
  getQuestions,
  parseQuestionListQuery,
  parseQuestionPayload,
  updateQuestion
};
