const express = require('express');
const {
  createBooking,
  getMyBookings,
  cancelMyBooking,
  getAdminBookings,
  updateBooking
} = require('../controllers/bookingController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', protect, createBooking);
router.get('/mine', protect, getMyBookings);
router.patch('/:id/cancel', protect, cancelMyBooking);
router.get('/admin', protect, adminOnly, getAdminBookings);
router.patch('/admin/:id', protect, adminOnly, updateBooking);

module.exports = router;
