const express = require('express');
const {
  startAttempt,
  getAttempt,
  saveAttemptAnswers,
  submitAttempt
} = require('../controllers/attemptController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/start', protect, startAttempt);
router.get('/:id', protect, getAttempt);
router.patch('/:id/answers', protect, saveAttemptAnswers);
router.post('/:id/submit', protect, submitAttempt);

module.exports = router;
