import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import BookingCard from '../components/BookingCard';
import PerformanceAnalytics from '../components/PerformanceAnalytics';
import DailyQuestion from '../components/DailyQuestion';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function formatDate(dateValue) {
  return new Date(dateValue).toLocaleDateString();
}

function Dashboard() {
  const { user, token } = useAuth();
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [recentHistory, setRecentHistory] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [bookingError, setBookingError] = useState('');
  const [isBookingLoading, setIsBookingLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      try {
        const response = await axios.get(`${API_URL}/dashboard/stats`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (!response.data.analytics) {
          throw new Error('Performance analytics data is missing from the server response.');
        }

        if (isMounted) {
          setStats(response.data.stats);
          setAnalytics(response.data.analytics);
          setRecentHistory(response.data.recentHistory);
        }
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : error.message === 'Performance analytics data is missing from the server response.'
              ? error.message
              : 'Could not connect to MockMate. Check that the server is running.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadDashboard();
    return () => {
      isMounted = false;
    };
  }, [token]);

  useEffect(() => {
    let isMounted = true;

    async function loadBookings() {
      try {
        const response = await axios.get(`${API_URL}/bookings/mine`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (isMounted) setBookings(response.data.bookings);
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load your live interview bookings.';
        if (isMounted) setBookingError(message);
      } finally {
        if (isMounted) setIsBookingLoading(false);
      }
    }

    loadBookings();
    return () => {
      isMounted = false;
    };
  }, [token]);

  async function handleCancelBooking(bookingId) {
    setCancellingId(bookingId);
    setBookingError('');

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
    } catch (error) {
      const message =
        error.response && error.response.data
          ? error.response.data.message
          : 'Could not cancel this booking.';
      setBookingError(message);
    } finally {
      setCancellingId('');
    }
  }

  return (
    <main className="dashboard-page">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow">Your progress</p>
          <h1>Welcome, {user.name}</h1>
          <p className="form-intro">Keep practising to build interview confidence.</p>
        </div>
        <Link className="primary-button dashboard-practice-link" to="/practice/setup">
          Start practising
        </Link>
      </div>

      {isLoading && <p>Loading your dashboard...</p>}
      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}

      {!isLoading && !errorMessage && stats && analytics && (
        <>
          <section className="stats-grid" aria-label="Interview statistics">
            <article className="dashboard-card">
              <p className="stat-label">Total interviews</p>
              <p className="stat-value">{stats.totalInterviews}</p>
              <p className="stat-note">Completed practice sessions</p>
            </article>
            <article className="dashboard-card">
              <p className="stat-label">Average score</p>
              <p className="stat-value">{stats.averageScore}%</p>
              <p className="stat-note">Across completed interviews</p>
            </article>
            <article className="dashboard-card">
              <p className="stat-label">Best score</p>
              <p className="stat-value">{stats.bestScore}%</p>
              <p className="stat-note">Your highest interview score</p>
            </article>
            <article className="dashboard-card">
              <p className="stat-label">Latest interview score</p>
              <p className="stat-value">
                {analytics.latestScore === null ? '—' : `${analytics.latestScore}%`}
              </p>
              <p className="stat-note">Your most recent completed interview</p>
            </article>
            <article className="dashboard-card">
              <p className="stat-label">Questions attempted</p>
              <p className="stat-value">{stats.totalAttemptedQuestions}</p>
              <p className="stat-note">Across completed interviews</p>
            </article>
            <article className="dashboard-card">
              <p className="stat-label">Questions unanswered</p>
              <p className="stat-value">{stats.totalUnansweredQuestions}</p>
              <p className="stat-note">Across completed interviews</p>
            </article>
          </section>

          <DailyQuestion />
          <PerformanceAnalytics analytics={analytics} />

          <section className="dashboard-card history-card">
            <div className="history-card-heading">
              <h2>Recent interview activity</h2>
              <Link to="/history">View complete history</Link>
            </div>
            {recentHistory.length === 0 ? (
              <p className="empty-history">
                You have not completed an interview yet. Start practising to see your history here.
              </p>
            ) : (
              <ul className="history-list">
                {recentHistory.map((attempt) => (
                  <li key={attempt.id}>
                    <div>
                      <strong>{attempt.role}</strong>
                      <span>
                        {attempt.category} · {attempt.difficulty} · {attempt.questionCount} questions
                      </span>
                      <time dateTime={attempt.submittedAt}>{formatDate(attempt.submittedAt)}</time>
                    </div>
                    <strong className="history-score">{attempt.score}%</strong>
                    <Link to={`/results/${attempt.id}`}>View Results</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <section className="dashboard-card booking-dashboard-card">
        <div className="history-card-heading">
          <h2>My live interview bookings</h2>
          <Link className="dashboard-booking-link" to="/booking">
            Book an interview
          </Link>
        </div>
        {bookingError && <p className="error-message" role="alert">{bookingError}</p>}
        {isBookingLoading && <p>Loading your bookings...</p>}
        {!isBookingLoading && !bookingError && bookings.length === 0 && (
          <p className="empty-history">You do not have any live interview bookings yet.</p>
        )}
        {!isBookingLoading && bookings.length > 0 && (
          <div className="booking-list">
            {bookings.map((booking) => (
              <BookingCard
                key={booking._id}
                booking={booking}
                onCancel={handleCancelBooking}
                isCancelling={cancellingId === booking._id}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default Dashboard;
