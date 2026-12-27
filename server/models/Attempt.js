const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true
    },
    answer: {
      type: String,
      default: ''
    },
    score: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    matchedKeywords: {
      type: [String],
      default: []
    },
    feedback: {
      type: String,
      default: ''
    }
  },
  { _id: false }
);

const attemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      required: true
    },
    category: {
      type: String,
      required: true
    },
    difficulty: {
      type: String,
      required: true
    },
    questions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
        required: true
      }
    ],
    answers: {
      type: [answerSchema],
      default: []
    },
    durationSeconds: {
      type: Number,
      required: true
    },
    startedAt: {
      type: Date,
      required: true
    },
    deadlineAt: {
      type: Date,
      required: true
    },
    status: {
      type: String,
      enum: ['in-progress', 'completed'],
      default: 'in-progress'
    },
    score: {
      type: Number,
      min: 0,
      max: 100
    },
    feedback: {
      type: String,
      default: ''
    },
    improvementTips: {
      type: [String],
      default: []
    },
    submittedAt: {
      type: Date
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Attempt', attemptSchema);
