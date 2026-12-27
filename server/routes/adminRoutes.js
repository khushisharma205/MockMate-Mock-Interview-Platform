const express = require('express');
const {
  getAttempts,
  getInterviewStatistics,
  getOverview,
  getUsers
} = require('../controllers/adminController');
const {
  createQuestion,
  deleteQuestion,
  getQuestions,
  updateQuestion
} = require('../controllers/adminQuestionController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/overview', protect, adminOnly, getOverview);
router.get('/users', protect, adminOnly, getUsers);
router.get('/attempts', protect, adminOnly, getAttempts);
router.get('/statistics', protect, adminOnly, getInterviewStatistics);
router.get('/questions', protect, adminOnly, getQuestions);
router.post('/questions', protect, adminOnly, createQuestion);
router.patch('/questions/:id', protect, adminOnly, updateQuestion);
router.delete('/questions/:id', protect, adminOnly, deleteQuestion);

module.exports = router;
