const express = require('express');
const {
  listQuestions,
  getQuestionOfTheDay,
  getQuestion,
  getBookmarks,
  toggleBookmark,
  updateBookmark
} = require('../controllers/questionController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', listQuestions);
router.get('/today', getQuestionOfTheDay);
router.get('/bookmarks', getBookmarks);
router.get('/:id', getQuestion);
router.put('/:id/bookmark', (req, res) => updateBookmark(req, res, true));
router.delete('/:id/bookmark', (req, res) => updateBookmark(req, res, false));
router.post('/:id/bookmark', toggleBookmark);

module.exports = router;
