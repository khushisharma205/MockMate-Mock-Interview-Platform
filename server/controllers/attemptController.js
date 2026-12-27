const mongoose = require('mongoose');
const Attempt = require('../models/Attempt');
const Question = require('../models/Question');

const publicQuestionFields = '_id questionText role category difficulty';
const submissionGraceMilliseconds = 5000;

function shuffleQuestions(questions) {
  const shuffled = [...questions];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }

  return shuffled;
}

async function getLastSeenQuestionDates(userId, role, difficulty) {
  const completedAttempts = await Attempt.find({
    user: userId,
    role,
    difficulty,
    status: 'completed'
  }).select('questions submittedAt createdAt');

  const lastSeenDates = new Map();
  for (const attempt of completedAttempts) {
    const seenAt = attempt.submittedAt || attempt.createdAt;
    for (const questionId of attempt.questions) {
      const id = questionId.toString();
      const lastSeenAt = lastSeenDates.get(id);
      if (!lastSeenAt || seenAt > lastSeenAt) {
        lastSeenDates.set(id, seenAt);
      }
    }
  }

  return lastSeenDates;
}

function selectInterviewQuestions(questions, lastSeenDates, questionCount) {
  const uniqueQuestions = Array.from(
    new Map(questions.map((question) => [question._id.toString(), question])).values()
  );
  const newQuestions = uniqueQuestions.filter(
    (question) => !lastSeenDates.has(question._id.toString())
  );
  const selectedQuestions = shuffleQuestions(newQuestions).slice(0, questionCount);
  const questionsStillNeeded = questionCount - selectedQuestions.length;

  if (questionsStillNeeded === 0) return selectedQuestions;

  const olderQuestions = uniqueQuestions
    .filter((question) => lastSeenDates.has(question._id.toString()))
    .map((question) => ({
      question,
      lastSeenAt: lastSeenDates.get(question._id.toString()).getTime(),
      randomOrder: Math.random()
    }))
    .sort((first, second) =>
      first.lastSeenAt - second.lastSeenAt || first.randomOrder - second.randomOrder
    )
    .slice(0, questionsStillNeeded)
    .map((item) => item.question);

  return [...selectedQuestions, ...olderQuestions];
}

async function startAttempt(req, res) {
  try {
    const body = req.body || {};
    const role = typeof body.role === 'string' ? body.role.trim() : '';
    const categoryValue = body.category || 'Any category';
    const difficultyValue = body.difficulty || 'Any difficulty';
    const questionCount = Number(body.questionCount);

    if (!role || role.length > 100) {
      return res.status(400).json({ message: 'Please choose a role.' });
    }

    if (typeof categoryValue !== 'string' || categoryValue.trim().length > 80) {
      return res.status(400).json({ message: 'Please choose a valid category.' });
    }

    const category = categoryValue.trim();
    if (!category) {
      return res.status(400).json({ message: 'Please choose a valid category.' });
    }

    const validDifficulties = ['Any difficulty', 'Beginner', 'Intermediate', 'Advanced'];
    const difficulty =
      typeof difficultyValue === 'string' ? difficultyValue.trim() : '';
    if (!validDifficulties.includes(difficulty)) {
      return res.status(400).json({ message: 'Please choose a valid difficulty.' });
    }

    if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 10) {
      return res.status(400).json({ message: 'Choose between 1 and 10 questions.' });
    }

    const filter = { role };
    if (category !== 'Any category') filter.category = category;
    if (difficulty !== 'Any difficulty') filter.difficulty = difficulty;

    const availableQuestions = await Question.find({
      ...filter,
      isActive: { $ne: false }
    }).select(publicQuestionFields);
    if (availableQuestions.length < questionCount) {
      return res.status(400).json({
        message: `Only ${availableQuestions.length} matching questions are available. Choose fewer questions.`
      });
    }

    const lastSeenDates = await getLastSeenQuestionDates(req.user._id, role, difficulty);
    const selectedQuestions = selectInterviewQuestions(
      availableQuestions,
      lastSeenDates,
      questionCount
    );
    const startedAt = new Date();
    const durationSeconds = questionCount * 60;
    const attempt = await Attempt.create({
      user: req.user._id,
      role,
      category,
      difficulty,
      questions: selectedQuestions.map((question) => question._id),
      durationSeconds,
      startedAt,
      deadlineAt: new Date(startedAt.getTime() + durationSeconds * 1000)
    });

    return res.status(201).json({
      attempt: {
        id: attempt._id,
        role: attempt.role,
        category: attempt.category,
        difficulty: attempt.difficulty,
        status: attempt.status,
        durationSeconds: attempt.durationSeconds,
        startedAt: attempt.startedAt,
        deadlineAt: attempt.deadlineAt,
        questions: selectedQuestions
      }
    });
  } catch (error) {
    console.error('Attempt start error:', error.message);
    return res.status(500).json({ message: 'Unable to start an interview right now.' });
  }
}

async function getAttempt(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Attempt ID is invalid.' });
    }

    const attempt = await Attempt.findOne({
      _id: req.params.id,
      user: req.user._id
    }).populate('questions', publicQuestionFields);

    if (!attempt) {
      return res.status(404).json({ message: 'Interview attempt was not found.' });
    }

    if (attempt.status === 'completed') {
      await attempt.populate({
        path: 'answers.question',
        select: 'questionText expectedAnswer'
      });
    }

    return res.status(200).json({ attempt });
  } catch (error) {
    console.error('Attempt lookup error:', error.message);
    return res.status(500).json({ message: 'Unable to load this interview attempt.' });
  }
}

function buildScoredAnswers(questionIds, questions, submittedAnswers) {
  const draftResult = buildAnswerDraft(questionIds, submittedAnswers);
  if (draftResult.error) return draftResult;

  const questionsById = new Map(questions.map((question) => [question._id.toString(), question]));
  const answers = draftResult.answers.map((draftAnswer) => {
    const question = questionsById.get(draftAnswer.question.toString());
    const normalizedAnswer = draftAnswer.answer.toLowerCase();
    const uniqueKeywords = [];

    for (const keyword of question.keywords) {
      const cleanKeyword = keyword.trim();
      const isAlreadyIncluded = uniqueKeywords.some(
        (existingKeyword) => existingKeyword.toLowerCase() === cleanKeyword.toLowerCase()
      );

      if (cleanKeyword && !isAlreadyIncluded) {
        uniqueKeywords.push(cleanKeyword);
      }
    }

    const matchedKeywords = uniqueKeywords.filter((keyword) =>
      normalizedAnswer.includes(keyword.toLowerCase())
    );
    const score = uniqueKeywords.length
      ? Math.round((matchedKeywords.length / uniqueKeywords.length) * 100)
      : 0;

    return {
      ...draftAnswer,
      score,
      matchedKeywords,
      feedback: getAnswerFeedback(score, draftAnswer.answer)
    };
  });

  return { answers };
}

function buildAnswerDraft(questionIds, submittedAnswers) {
  if (!Array.isArray(submittedAnswers)) {
    return { error: 'Answers must be provided as a list.' };
  }

  const attemptQuestionIds = new Set(questionIds.map((id) => id.toString()));
  const answersById = new Map();

  for (const item of submittedAnswers) {
    if (
      !item ||
      typeof item.questionId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(item.questionId) ||
      typeof item.answer !== 'string'
    ) {
      return { error: 'Each answer needs a valid question ID and text.' };
    }

    const questionId = item.questionId;
    const belongsToAttempt = attemptQuestionIds.has(questionId);

    if (!belongsToAttempt || answersById.has(questionId)) {
      return { error: 'Answers must match this attempt without duplicate questions.' };
    }

    if (item.answer.length > 5000) {
      return { error: 'Each answer must be 5,000 characters or fewer.' };
    }

    answersById.set(questionId, item.answer.trim());
  }

  const answers = questionIds.map((questionId) => {
    const id = questionId.toString();
    return {
      question: questionId,
      answer: answersById.get(id) || ''
    };
  });

  return { answers };
}

function getAnswerFeedback(score, answer) {
  if (!answer) return 'No answer was provided for this question.';
  if (score >= 80) return 'Your answer covered most of the expected key concepts.';
  if (score >= 50) return 'Your answer covered some key concepts; add a little more detail.';
  return 'Review the expected answer and include more of its key concepts.';
}

function buildOverallResult(answers) {
  const totalScore = answers.reduce((total, answer) => total + answer.score, 0);
  const score = answers.length ? Math.round(totalScore / answers.length) : 0;
  let feedback = 'Review the key concepts and practise explaining them in your own words.';
  let improvementTips = [
    'Read the expected answers and note the concepts missing from your responses.',
    'Practise explaining one idea at a time using clear examples.'
  ];

  if (score >= 80) {
    feedback = 'Strong keyword coverage. Keep practising clear explanations with examples.';
    improvementTips = [
      'Keep structuring answers with a main idea and a supporting example.',
      'Practise explaining the same concepts in a concise way.'
    ];
  } else if (score >= 50) {
    feedback = 'You included some expected concepts. Add detail to make your answers stronger.';
    improvementTips = [
      'Review the expected answers and add any missing key concepts.',
      'Support technical points with a short example.'
    ];
  }

  return { score, feedback, improvementTips };
}

async function getInProgressAttempt(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(400).json({ message: 'Attempt ID is invalid.' });
    return null;
  }

  const attempt = await Attempt.findOne({
    _id: req.params.id,
    user: req.user._id
  });

  if (!attempt) {
    res.status(404).json({ message: 'Interview attempt was not found.' });
    return null;
  }
  if (attempt.status === 'completed') {
    res.status(409).json({ message: 'This interview attempt has already been submitted.' });
    return null;
  }

  const deadlineWithGrace =
    new Date(attempt.deadlineAt).getTime() + submissionGraceMilliseconds;
  if (Date.now() > deadlineWithGrace) {
    res.status(410).json({
      message: 'The interview time has expired. Start a new practice session.'
    });
    return null;
  }

  return attempt;
}

async function saveAttemptAnswers(req, res) {
  try {
    const attempt = await getInProgressAttempt(req, res);
    if (!attempt) return;

    const result = buildAnswerDraft(
      attempt.questions,
      req.body && req.body.answers
    );
    if (result.error) return res.status(400).json({ message: result.error });

    const savedAttempt = await Attempt.findOneAndUpdate(
      {
        _id: attempt._id,
        user: req.user._id,
        status: 'in-progress'
      },
      { $set: { answers: result.answers } },
      { new: true, runValidators: true }
    );

    if (!savedAttempt) {
      return res.status(409).json({ message: 'This interview attempt has already been submitted.' });
    }

    return res.status(200).json({ answers: savedAttempt.answers });
  } catch (error) {
    console.error('Attempt answer save error:', error.message);
    return res.status(500).json({ message: 'Unable to save your answers right now.' });
  }
}

async function submitAttempt(req, res) {
  try {
    const attempt = await getInProgressAttempt(req, res);
    if (!attempt) return;

    const questions = await Question.find({ _id: { $in: attempt.questions } });
    if (questions.length !== attempt.questions.length) {
      return res.status(409).json({ message: 'A question in this attempt is no longer available.' });
    }

    const result = buildScoredAnswers(attempt.questions, questions, req.body && req.body.answers);
    if (result.error) return res.status(400).json({ message: result.error });

    const summary = buildOverallResult(result.answers);
    const completedAttempt = await Attempt.findOneAndUpdate(
      {
        _id: attempt._id,
        user: req.user._id,
        status: 'in-progress'
      },
      {
        $set: {
          answers: result.answers,
          score: summary.score,
          feedback: summary.feedback,
          improvementTips: summary.improvementTips,
          status: 'completed',
          submittedAt: new Date()
        }
      },
      { new: true, runValidators: true }
    );

    if (!completedAttempt) {
      return res.status(409).json({ message: 'This interview attempt has already been submitted.' });
    }

    await completedAttempt.populate('questions', publicQuestionFields);
    await completedAttempt.populate({
      path: 'answers.question',
      select: 'questionText expectedAnswer'
    });

    return res.status(200).json({ attempt: completedAttempt });
  } catch (error) {
    console.error('Attempt submission error:', error.message);
    return res.status(500).json({ message: 'Unable to submit this interview attempt.' });
  }
}

module.exports = { startAttempt, getAttempt, saveAttemptAnswers, submitAttempt };
