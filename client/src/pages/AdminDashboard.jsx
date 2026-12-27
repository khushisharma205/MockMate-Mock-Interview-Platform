import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import AdminSectionNav from '../components/AdminSectionNav';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function formatDate(value) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function DistributionList({ title, items, labelField }) {
  const maximumCount = Math.max(1, ...items.map((item) => item.count));

  return (
    <section className="admin-panel">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className="admin-empty">No completed interview data yet.</p>
      ) : (
        <ul className="admin-distribution-list">
          {items.map((item) => (
            <li key={item[labelField]}>
              <div className="admin-distribution-label">
                <strong>{item[labelField]}</strong>
                <span>{item.count} interview{item.count === 1 ? '' : 's'}</span>
              </div>
              <div
                className="admin-distribution-track"
                role="img"
                aria-label={`${item.count} interviews for ${item[labelField]}`}
              >
                <span style={{ width: `${(item.count / maximumCount) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AdminDashboard() {
  const { token } = useAuth();
  const [overview, setOverview] = useState(null);
  const [statistics, setStatistics] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadAdminData() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [overviewResponse, statisticsResponse] = await Promise.all([
          axios.get(`${API_URL}/admin/overview`, { headers }),
          axios.get(`${API_URL}/admin/statistics`, { headers })
        ]);
        if (isMounted) {
          setOverview(overviewResponse.data);
          setStatistics(statisticsResponse.data);
        }
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load admin data. Check that the server is running.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadAdminData();
    return () => {
      isMounted = false;
    };
  }, [token]);

  const stats = overview && overview.stats;
  const maximumMonthlyCount = statistics
    ? Math.max(1, ...statistics.attemptsOverTime.map((item) => item.count))
    : 1;
  const statCards = stats ? [
    { label: 'Registered users', value: stats.totalUsers },
    { label: 'Admin accounts', value: stats.totalAdmins },
    { label: 'Completed interviews', value: stats.completedInterviews },
    { label: 'Active bookings', value: stats.activeBookings },
    { label: 'Pending bookings', value: stats.pendingBookings },
    { label: 'Confirmed bookings', value: stats.confirmedBookings },
    { label: 'Completed bookings', value: stats.completedBookings },
    { label: 'Available questions', value: stats.totalQuestions }
  ] : [];

  return (
    <main className="admin-page">
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow">Admin tools</p>
          <h1>MockMate admin dashboard</h1>
          <p className="form-intro">Monitor platform activity and manage MockMate content.</p>
        </div>
      </header>

      <AdminSectionNav />
      {isLoading && <p className="admin-state" role="status">Loading dashboard data...</p>}
      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}

      {!isLoading && !errorMessage && overview && statistics && (
        <>
          <section className="admin-stat-grid" aria-label="Platform statistics">
            {statCards.map((item) => (
              <article className="admin-stat-card" key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </article>
            ))}
          </section>

          <div className="admin-content-grid">
            <section className="admin-panel admin-chart-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Interview attempts over time</h2>
                  <p>
                    {statistics.summary.completedInterviews} completed interviews ·{' '}
                    {statistics.summary.averageScore}% average score
                  </p>
                </div>
              </div>
              {statistics.attemptsOverTime.length === 0 ? (
                <p className="admin-empty">No completed interview activity yet.</p>
              ) : (
                <div className="admin-month-chart" role="list" aria-label="Monthly completed interviews">
                  {statistics.attemptsOverTime.map((item) => {
                    return (
                      <div className="admin-month-column" role="listitem" key={item.period}>
                        <strong>{item.count}</strong>
                        <span
                          className="admin-month-bar"
                          style={{ height: `${Math.max(4, (item.count / maximumMonthlyCount) * 100)}%` }}
                          aria-label={`${item.count} interviews`}
                        />
                        <time>{item.period}</time>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <DistributionList
              title="Most popular roles"
              items={statistics.popularRoles}
              labelField="role"
            />
            <DistributionList
              title="Most popular question categories"
              items={statistics.popularCategories}
              labelField="category"
            />
          </div>

          <div className="admin-content-grid admin-recent-grid">
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <h2>Recent registrations</h2>
                <Link to="/admin/users">View users</Link>
              </div>
              {overview.recentUsers.length === 0 ? (
                <p className="admin-empty">No users have registered yet.</p>
              ) : (
                <ul className="admin-activity-list">
                  {overview.recentUsers.map((user) => (
                    <li key={user._id}>
                      <div>
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </div>
                      <time>{formatDate(user.createdAt)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-panel">
              <div className="admin-panel-heading">
                <h2>Recent booking activity</h2>
                <Link to="/admin/bookings">Manage bookings</Link>
              </div>
              {overview.recentBookings.length === 0 ? (
                <p className="admin-empty">No bookings have been submitted yet.</p>
              ) : (
                <ul className="admin-activity-list">
                  {overview.recentBookings.map((booking) => (
                    <li key={booking._id}>
                      <div>
                        <strong>{booking.name} · {booking.preferredRole}</strong>
                        <span>{booking.bookingId || booking._id} · {booking.status}</span>
                      </div>
                      <time>{formatDate(booking.createdAt)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-panel admin-recent-interviews">
              <div className="admin-panel-heading">
                <h2>Recent interview activity</h2>
                <span>Latest completed attempts</span>
              </div>
              {statistics.recentActivity.length === 0 ? (
                <p className="admin-empty">No interviews have been completed yet.</p>
              ) : (
                <ul className="admin-activity-list">
                  {statistics.recentActivity.map((attempt) => (
                    <li key={attempt.id}>
                      <div>
                        <strong>{attempt.user ? attempt.user.name : 'User not found'}</strong>
                        <span>{attempt.role} · {attempt.category}</span>
                      </div>
                      <span className="admin-activity-score">
                        {attempt.score === null ? 'Score unavailable' : `${attempt.score}%`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}

export default AdminDashboard;
