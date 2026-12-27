import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { getBookingWhatsAppLink } from '../services/whatsapp';
import AdminSectionNav from '../components/AdminSectionNav';
import StatusBadge from '../components/StatusBadge';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const statusOptions = ['All', 'Pending', 'Confirmed', 'Rejected', 'Completed', 'Cancelled', 'Approved'];
const paymentStatusOptions = ['All', 'Pending', 'Verified', 'Rejected'];

function getErrorMessage(error, fallback) {
  if (error.response && error.response.data) {
    return error.response.data.message;
  }
  return fallback;
}

function formatDate(value) {
  if (!value) return 'Not provided';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function getLocalDateTime() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function AdminBookings() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [scheduleValues, setScheduleValues] = useState({});
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('All');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');

  async function loadBookings() {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await axios.get(`${API_URL}/bookings/admin`, {
        params: {
          status: statusFilter,
          paymentStatus: paymentStatusFilter,
          search,
          page,
          limit: 10
        },
        headers: { Authorization: `Bearer ${token}` }
      });
      setBookings(response.data.bookings);
      setPagination(response.data.pagination);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Could not load bookings. Check that the server is running.'));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, [token, statusFilter, paymentStatusFilter, search, page]);

  function handleSearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function handleAction(bookingId, action, scheduledAt) {
    setErrorMessage('');
    setSuccessMessage('');
    setUpdatingId(bookingId);

    try {
      await axios.patch(
        `${API_URL}/bookings/admin/${bookingId}`,
        { action, scheduledAt },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSuccessMessage('Booking updated successfully.');
      await loadBookings();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Could not update this booking.'));
    } finally {
      setUpdatingId('');
    }
  }

  function handleSchedule(bookingId) {
    const localDate = scheduleValues[bookingId];
    if (!localDate || new Date(localDate) <= new Date()) {
      setErrorMessage('Choose a future date and time before scheduling.');
      return;
    }
    handleAction(bookingId, 'schedule', new Date(localDate).toISOString());
  }

  function renderBookingActions(booking) {
    const canManageStatus = ['Pending', 'Approved', 'Confirmed'].includes(booking.status);
    const paymentStatus =
      booking.paymentStatus || (booking.paymentConfirmed ? 'Verified' : 'Pending');

    return (
      <div className="admin-booking-actions">
        {canManageStatus && (
          <div className="admin-status-actions">
            {(booking.status === 'Pending' || booking.status === 'Approved') && (
              <button
                className="primary-button"
                type="button"
                disabled={updatingId === booking._id}
                onClick={() => handleAction(booking._id, 'confirm')}
              >
                Confirm booking
              </button>
            )}
            {booking.status === 'Confirmed' && (
              <>
                <button
                  className="primary-button"
                  type="button"
                  disabled={updatingId === booking._id}
                  onClick={() => handleAction(booking._id, 'complete')}
                >
                  Mark completed
                </button>
                <label>
                  Schedule confirmed interview
                  <input
                    type="datetime-local"
                    min={getLocalDateTime()}
                    value={scheduleValues[booking._id] || ''}
                    onChange={(event) =>
                      setScheduleValues({
                        ...scheduleValues,
                        [booking._id]: event.target.value
                      })
                    }
                  />
                </label>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={updatingId === booking._id}
                  onClick={() => handleSchedule(booking._id)}
                >
                  Save schedule
                </button>
              </>
            )}
            <button
              className="secondary-button"
              type="button"
              disabled={updatingId === booking._id}
              onClick={() => handleAction(booking._id, 'reject-booking')}
            >
              Reject booking
            </button>
          </div>
        )}

        {!['Rejected', 'Cancelled'].includes(booking.status) && (
          <div className="admin-payment-actions">
            {paymentStatus !== 'Verified' && (
              <button
                className="primary-button"
                type="button"
                disabled={updatingId === booking._id}
                onClick={() => handleAction(booking._id, 'verify-payment')}
              >
                Verify payment
              </button>
            )}
            {paymentStatus !== 'Rejected' && (
              <button
                className="secondary-button"
                type="button"
                disabled={updatingId === booking._id}
                onClick={() => handleAction(booking._id, 'reject-payment')}
              >
                Reject payment
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <main className="admin-page">
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow">Admin booking management</p>
          <h1>Live interview bookings</h1>
          <p className="form-intro">
        Booking status and manual payment status are managed independently. No payment is
        collected by this page.
          </p>
        </div>
      </header>
      <AdminSectionNav />

      <form className="admin-filter-form admin-booking-filters" onSubmit={handleSearch}>
        <label>
          Search booking ID or candidate
          <input
            type="search"
            maxLength="100"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Name, email, phone, role, or ID"
          />
        </label>
        <label>
          Booking status
          <select
            id="booking-status-filter"
            value={statusFilter}
            onChange={(event) => {
              setPage(1);
              setStatusFilter(event.target.value);
            }}
          >
            {statusOptions.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label>
          Payment status
          <select
            value={paymentStatusFilter}
            onChange={(event) => {
              setPage(1);
              setPaymentStatusFilter(event.target.value);
            }}
          >
            {paymentStatusOptions.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <button className="primary-button" type="submit">Search</button>
      </form>

      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
      {successMessage && <p className="success-message" role="status">{successMessage}</p>}
      {isLoading && <p>Loading bookings...</p>}
      {!isLoading && !errorMessage && bookings.length === 0 && (
        <p className="empty-history">No bookings found for this status.</p>
      )}

      <div className="admin-booking-list">
        {!isLoading && bookings.map((booking) => {
          const whatsappLink = getBookingWhatsAppLink(booking);
          const paymentStatus =
            booking.paymentStatus || (booking.paymentConfirmed ? 'Verified' : 'Pending');

          return (
            <article className="admin-booking-card" key={booking._id}>
              <div className="admin-booking-details">
                <h2>{booking.name} — {booking.preferredRole}</h2>
                <p><strong>Booking ID:</strong> {booking.bookingId || booking._id}</p>
                <p><strong>Email:</strong> {booking.email}</p>
                <p><strong>WhatsApp:</strong> {booking.whatsappNumber || 'Not provided'}</p>
                <p><strong>Interviewer:</strong> {booking.interviewer}</p>
                <p><strong>Preferred date and time:</strong> {formatDate(booking.preferredAt)}</p>
                <p><strong>Mode:</strong> {booking.mode || 'Not recorded'}</p>
                <p><strong>Booking status:</strong> <StatusBadge status={booking.status} /></p>
                <p><strong>Payment status:</strong> <StatusBadge status={paymentStatus} /></p>
                {booking.scheduledAt && (
                  <p><strong>Scheduled interview:</strong> {formatDate(booking.scheduledAt)}</p>
                )}
                {booking.message && <p><strong>Candidate message:</strong> {booking.message}</p>}
              </div>

              {whatsappLink ? (
                <a
                  className="secondary-button admin-whatsapp-link"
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

              {renderBookingActions(booking)}
            </article>
          );
        })}
      </div>

      {!isLoading && !errorMessage && bookings.length > 0 && pagination && (
        <nav className="admin-pagination" aria-label="Booking list pages">
          <button
            className="secondary-button"
            type="button"
            disabled={!pagination.hasPreviousPage}
            onClick={() => setPage((currentPage) => currentPage - 1)}
          >
            Previous
          </button>
          <span>
            Page {pagination.page} of {pagination.totalPages} · {pagination.totalCount} bookings
          </span>
          <button
            className="secondary-button"
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() => setPage((currentPage) => currentPage + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </main>
  );
}

export default AdminBookings;
