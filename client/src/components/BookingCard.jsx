import React from 'react';
import { getBookingWhatsAppLink } from '../services/whatsapp';
import StatusBadge from './StatusBadge';

function formatDate(value) {
  if (!value) return 'Not scheduled yet';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function BookingCard({ booking, onCancel, isCancelling }) {
  const whatsappLink = getBookingWhatsAppLink(booking);
  const bookingId = booking.bookingId || booking._id;
  const paymentStatus =
    booking.paymentStatus || (booking.paymentConfirmed ? 'Verified' : 'Pending');

  return (
    <article className="booking-card">
      <div className="booking-card-details">
        <h3>{booking.preferredRole}</h3>
        <p><strong>Booking ID:</strong> {bookingId}</p>
        <p><strong>Preferred date and time:</strong> {formatDate(booking.preferredAt)}</p>
        {booking.scheduledAt && (
          <p><strong>Confirmed schedule:</strong> {formatDate(booking.scheduledAt)}</p>
        )}
        <p><strong>Mode:</strong> {booking.mode || 'Not recorded'}</p>
        <p><strong>Interviewer:</strong> {booking.interviewer}</p>
        <p><strong>Booking status:</strong> <StatusBadge status={booking.status} /></p>
        <p><strong>Payment status:</strong> <StatusBadge status={paymentStatus} /></p>
      </div>

      <div className="booking-card-actions">
        {whatsappLink ? (
          <a
            className="secondary-button"
            href={whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            Contact on WhatsApp
          </a>
        ) : (
          <p className="whatsapp-unavailable" role="status">
            WhatsApp contact is not configured. Set VITE_WHATSAPP_NUMBER in client/.env.
          </p>
        )}

        {booking.status === 'Pending' && onCancel && (
          <button
            className="secondary-button"
            type="button"
            onClick={() => onCancel(booking._id)}
            disabled={isCancelling}
          >
            {isCancelling ? 'Cancelling...' : 'Cancel booking'}
          </button>
        )}
      </div>
    </article>
  );
}

export default BookingCard;
