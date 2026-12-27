import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import BookingCard from '../components/BookingCard';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getTodayDate() {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().slice(0, 10);
}

function getErrorMessage(error, fallback) {
  if (error.response && error.response.data) {
    return error.response.data.message;
  }
  return fallback;
}

function Booking() {
  const { user, token } = useAuth();
  const [preferredRole, setPreferredRole] = useState('Frontend Developer');
  const [customRole, setCustomRole] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [mode, setMode] = useState('Online');
  const [message, setMessage] = useState('');
  const [bookings, setBookings] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadBookings() {
      try {
        const response = await axios.get(`${API_URL}/bookings/mine`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (isMounted) setBookings(response.data.bookings);
      } catch (error) {
        if (isMounted) {
          setHistoryError(
            getErrorMessage(error, 'Could not load your bookings. Check that the server is running.')
          );
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadBookings();
    return () => {
      isMounted = false;
    };
  }, [token]);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const roleToSubmit = preferredRole === 'Other' ? customRole.trim() : preferredRole;
    if (!roleToSubmit) {
      setErrorMessage('Enter your preferred interview role.');
      return;
    }

    const preferredAt = new Date(`${preferredDate}T${preferredTime}`);
    if (Number.isNaN(preferredAt.getTime()) || preferredAt <= new Date()) {
      setErrorMessage('Choose a future date and time for your interview.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await axios.post(
        `${API_URL}/bookings`,
        { preferredRole: roleToSubmit, preferredAt: preferredAt.toISOString(), mode, message },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBookings((currentBookings) => [response.data.booking, ...currentBookings]);
      setSuccessMessage(
        `${response.data.message} Your booking ID is ${response.data.booking.bookingId}.`
      );
      setPreferredDate('');
      setPreferredTime('');
      setMessage('');
    } catch (error) {
      setErrorMessage(
        getErrorMessage(error, 'Could not submit your booking. Check that the server is running.')
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancel(bookingId) {
    setCancellingId(bookingId);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      await axios.patch(
        `${API_URL}/bookings/${bookingId}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setBookings((currentBookings) =>
        currentBookings.map((booking) =>
          booking._id === bookingId ? { ...booking, status: 'Cancelled' } : booking
        )
      );
      setSuccessMessage('Your pending booking has been cancelled.');
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Could not cancel this booking.'));
    } finally {
      setCancellingId('');
    }
  }

  return (
    <main className="booking-page">
      <section className="auth-card practice-card booking-form-card">
        <p className="eyebrow">Live interview</p>
        <h1>Book a mock interview</h1>
        <p><strong>Interviewer:</strong> Khushi Kumari – Mock Interviewer</p>
        <p className="form-intro">
          Request a session. No payment is collected here; an admin will update your booking
          and payment status separately.
        </p>

        <form className="booking-form" onSubmit={handleSubmit}>
          <label htmlFor="booking-name">Candidate name</label>
          <input id="booking-name" value={user.name} readOnly />

          <label htmlFor="booking-email">Email</label>
          <input id="booking-email" type="email" value={user.email} readOnly />

          <label htmlFor="booking-role">Interview role</label>
          <select
            id="booking-role"
            value={preferredRole}
            onChange={(event) => setPreferredRole(event.target.value)}
            required
          >
            <option>Frontend Developer</option>
            <option>Backend Developer</option>
            <option>Full Stack Developer</option>
            <option>JavaScript Developer</option>
            <option>Other</option>
          </select>

          {preferredRole === 'Other' && (
            <input
              aria-label="Enter your preferred role"
              maxLength={100}
              value={customRole}
              onChange={(event) => setCustomRole(event.target.value)}
              placeholder="Enter your preferred role"
              required
            />
          )}

          <div className="booking-date-fields">
            <div>
              <label htmlFor="booking-date">Preferred date</label>
              <input
                id="booking-date"
                type="date"
                min={getTodayDate()}
                value={preferredDate}
                onChange={(event) => setPreferredDate(event.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="booking-time">Preferred time</label>
              <input
                id="booking-time"
                type="time"
                value={preferredTime}
                onChange={(event) => setPreferredTime(event.target.value)}
                required
              />
            </div>
          </div>

          <label htmlFor="booking-mode">Interview mode</label>
          <select
            id="booking-mode"
            value={mode}
            onChange={(event) => setMode(event.target.value)}
          >
            <option>Online</option>
            <option>Offline</option>
          </select>

          <label htmlFor="booking-message">Optional message</label>
          <textarea
            id="booking-message"
            maxLength={1000}
            rows={4}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />

          {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
          {successMessage && <p className="success-message" role="status">{successMessage}</p>}

          <button className="primary-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting request...' : 'Request a booking'}
          </button>
        </form>
      </section>

      <section className="dashboard-card booking-history-section">
        <h2>My booking requests</h2>
        {historyError && <p className="error-message" role="alert">{historyError}</p>}
        {isLoading && <p>Loading your bookings...</p>}
        {!isLoading && !historyError && bookings.length === 0 && (
          <p className="empty-history">No booking requests yet.</p>
        )}
        {!isLoading && bookings.length > 0 && (
          <div className="booking-list">
            {bookings.map((booking) => (
              <BookingCard
                key={booking._id}
                booking={booking}
                onCancel={handleCancel}
                isCancelling={cancellingId === booking._id}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default Booking;
