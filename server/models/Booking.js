const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    whatsappNumber: {
      type: String,
      trim: true,
      default: ''
    },
    preferredRole: {
      type: String,
      required: true,
      trim: true
    },
    preferredAt: {
      type: Date
    },
    mode: {
      type: String,
      enum: ['Online', 'Offline']
    },
    message: {
      type: String,
      default: '',
      maxlength: 1000
    },
    bookingId: {
      type: String,
      unique: true,
      sparse: true
    },
    interviewer: {
      type: String,
      default: 'Khushi Kumari – Mock Interviewer'
    },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Confirmed', 'Rejected', 'Completed', 'Cancelled'],
      default: 'Pending'
    },
    paymentConfirmed: {
      type: Boolean,
      default: false
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Verified', 'Rejected'],
      default: function getPaymentStatus() {
        return this.paymentConfirmed ? 'Verified' : 'Pending';
      }
    },
    scheduledAt: {
      type: Date
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
