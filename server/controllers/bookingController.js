const mongoose = require('mongoose');
const crypto = require('crypto');
const Booking = require('../models/Booking');

const interviewerName = 'Khushi Kumari – Mock Interviewer';
const bookingStatuses = ['Pending', 'Approved', 'Confirmed', 'Rejected', 'Completed', 'Cancelled'];
const paymentStatuses = ['Pending', 'Verified', 'Rejected'];

function parsePageValue(value, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;

  const parsedValue = Number(value);
  return Number.isSafeInteger(parsedValue) && parsedValue >= 1 && parsedValue <= maximum
    ? parsedValue
    : null;
}

function escapeSearch(search) {
  return search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseAdminBookingQuery(query) {
  const status = query.status === undefined ? 'All' : query.status;
  const paymentStatus = query.paymentStatus === undefined ? 'All' : query.paymentStatus;
  const search = query.search === undefined ? '' : query.search;
  const page = parsePageValue(query.page, 1, 10000);
  const limit = parsePageValue(query.limit, 20, 100);

  if (
    typeof status !== 'string' ||
    !['All', ...bookingStatuses].includes(status) ||
    typeof paymentStatus !== 'string' ||
    !['All', ...paymentStatuses].includes(paymentStatus) ||
    typeof search !== 'string' ||
    search.trim().length > 100 ||
    page === null ||
    limit === null
  ) {
    return { error: 'Booking filters and pagination values are invalid.' };
  }

  const clauses = [];
  if (status !== 'All') clauses.push({ status });
  const normalizedSearch = search.trim();
  if (normalizedSearch) {
    const expression = new RegExp(escapeSearch(normalizedSearch), 'i');
    clauses.push({
      $or: [
        { bookingId: expression },
        { name: expression },
        { email: expression },
        { whatsappNumber: expression },
        { preferredRole: expression }
      ]
    });
  }
  if (paymentStatus === 'Verified') {
    clauses.push({
      $or: [
        { paymentStatus: 'Verified' },
        { paymentStatus: { $exists: false }, paymentConfirmed: true }
      ]
    });
  } else if (paymentStatus === 'Pending') {
    clauses.push({
      $or: [
        { paymentStatus: 'Pending' },
        { paymentStatus: { $exists: false }, paymentConfirmed: { $ne: true } }
      ]
    });
  } else if (paymentStatus === 'Rejected') {
    clauses.push({ paymentStatus: 'Rejected' });
  }

  return {
    page,
    limit,
    filter: clauses.length > 1 ? { $and: clauses } : clauses[0] || {}
  };
}

function createBookingId() {
  return `MM-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

async function createBooking(req, res) {
  try {
    const body = req.body || {};
    const preferredRole =
      typeof body.preferredRole === 'string' ? body.preferredRole.trim() : '';
    const preferredAt =
      typeof body.preferredAt === 'string' ? new Date(body.preferredAt) : null;
    const mode = typeof body.mode === 'string' ? body.mode.trim() : '';
    const message = body.message === undefined ? '' : body.message;

    if (!preferredRole || preferredRole.length > 100) {
      return res.status(400).json({ message: 'Enter a valid interview role.' });
    }

    if (!preferredAt || Number.isNaN(preferredAt.getTime())) {
      return res.status(400).json({ message: 'Choose a valid preferred interview date and time.' });
    }

    if (preferredAt <= new Date()) {
      return res.status(400).json({ message: 'The preferred interview time must be in the future.' });
    }

    if (!['Online', 'Offline'].includes(mode)) {
      return res.status(400).json({ message: 'Choose Online or Offline interview mode.' });
    }

    if (typeof message !== 'string' || message.length > 1000) {
      return res.status(400).json({ message: 'The optional message must be 1,000 characters or fewer.' });
    }

    const existingBooking = await Booking.findOne({
      user: req.user._id,
      preferredRole,
      preferredAt,
      status: { $in: ['Pending', 'Approved', 'Confirmed'] }
    });

    if (existingBooking) {
      return res.status(409).json({
        message: 'A booking for this role and time is already awaiting or has received confirmation.'
      });
    }

    const booking = await Booking.create({
      user: req.user._id,
      name: req.user.name,
      email: req.user.email,
      preferredRole,
      preferredAt,
      mode,
      message: message.trim(),
      bookingId: createBookingId(),
      interviewer: interviewerName
    });

    return res.status(201).json({
      message: 'Booking request submitted. Its status is Pending and payment is not collected here.',
      booking
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A booking with this ID already exists. Please try again.' });
    }

    console.error('Booking creation error:', error.message);
    return res.status(500).json({ message: 'Unable to submit your booking right now.' });
  }
}

async function getMyBookings(req, res) {
  try {
    const bookings = await Booking.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json({ bookings });
  } catch (error) {
    console.error('User bookings error:', error.message);
    return res.status(500).json({ message: 'Unable to load your bookings right now.' });
  }
}

async function getAdminBookings(req, res) {
  try {
    const parsedQuery = parseAdminBookingQuery(req.query);
    if (parsedQuery.error) {
      return res.status(400).json({ message: parsedQuery.error });
    }

    const { filter, page, limit } = parsedQuery;
    const [totalCount, bookings] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .populate('user', 'name email')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / limit));
    return res.status(200).json({
      bookings,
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
    console.error('Admin bookings error:', error.message);
    return res.status(500).json({ message: 'Unable to load bookings right now.' });
  }
}

function applyBookingAction(booking, body) {
  if (
    body.action === 'confirm' &&
    (booking.status === 'Pending' || booking.status === 'Approved')
  ) {
    booking.status = 'Confirmed';
    return null;
  }

  if (
    body.action === 'reject-booking' &&
    ['Pending', 'Approved', 'Confirmed'].includes(booking.status)
  ) {
    booking.status = 'Rejected';
    return null;
  }

  if (body.action === 'complete' && booking.status === 'Confirmed') {
    booking.status = 'Completed';
    return null;
  }

  if (
    body.action === 'verify-payment' &&
    booking.paymentStatus !== 'Verified' &&
    !['Rejected', 'Cancelled'].includes(booking.status)
  ) {
    booking.paymentStatus = 'Verified';
    booking.paymentConfirmed = true;
    return null;
  }

  if (
    body.action === 'reject-payment' &&
    booking.paymentStatus !== 'Rejected' &&
    !['Rejected', 'Cancelled'].includes(booking.status)
  ) {
    booking.paymentStatus = 'Rejected';
    booking.paymentConfirmed = false;
    return null;
  }

  if (body.action === 'schedule' && booking.status === 'Confirmed') {
    const scheduledAt = new Date(body.scheduledAt);
    if (!body.scheduledAt || Number.isNaN(scheduledAt.getTime())) {
      return 'Provide a valid interview date and time.';
    }
    if (scheduledAt <= new Date()) {
      return 'The interview must be scheduled for a future date and time.';
    }

    booking.scheduledAt = scheduledAt;
    return null;
  }

  return 'This action is not allowed for the booking’s current status.';
}

async function cancelMyBooking(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Booking ID is invalid.' });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      user: req.user._id
    });

    if (!booking) return res.status(404).json({ message: 'Booking was not found.' });
    if (booking.status !== 'Pending') {
      return res.status(409).json({ message: 'Only pending bookings can be cancelled.' });
    }

    booking.status = 'Cancelled';
    await booking.save();
    return res.status(200).json({ booking });
  } catch (error) {
    console.error('Booking cancellation error:', error.message);
    return res.status(500).json({ message: 'Unable to cancel this booking right now.' });
  }
}

async function updateBooking(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Booking ID is invalid.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking was not found.' });
    }

    const errorMessage = applyBookingAction(booking, req.body || {});
    if (errorMessage) {
      return res.status(400).json({ message: errorMessage });
    }

    await booking.save();
    return res.status(200).json({ booking });
  } catch (error) {
    console.error('Booking update error:', error.message);
    return res.status(500).json({ message: 'Unable to update this booking right now.' });
  }
}

module.exports = {
  createBooking,
  getMyBookings,
  cancelMyBooking,
  getAdminBookings,
  parseAdminBookingQuery,
  updateBooking
};
