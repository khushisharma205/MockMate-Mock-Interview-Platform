const express = require('express');
const {
  getDashboardStats,
  getAttemptHistory
} = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/stats', protect, getDashboardStats);
router.get('/history', protect, getAttemptHistory);

module.exports = router;
