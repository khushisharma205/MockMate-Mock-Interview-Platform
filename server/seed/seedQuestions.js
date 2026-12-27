require('dotenv').config();

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Question = require('../models/Question');
const questions = require('./questions');

async function seedQuestions() {
  try {
    await connectDB();

    let insertedCount = 0;

    for (const question of questions) {
      const result = await Question.updateOne(
        { questionText: question.questionText },
        { $setOnInsert: question },
        { upsert: true, runValidators: true }
      );
      insertedCount += result.upsertedCount;
    }

    console.log(`Added ${insertedCount} missing questions; existing questions were kept.`);
  } catch (error) {
    console.error('Question seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedQuestions();
