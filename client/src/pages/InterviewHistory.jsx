import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const pageSize = 5;

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function InterviewHistory() {
  const { token } = useAuth();
  const [attempts, setAttempts] = useState([]);
  const [filters, setFilters] = useState({ role: '', category: '', difficulty: '' });
  const [appliedFilters, setAppliedFilters] = useState({ role: '', category: '', difficulty: '' });
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadHistory() {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const response = await axios.get(`${API_URL}/dashboard/history`, {
          headers: { Authorization: `Bearer ${token}` },
          params: { ...appliedFilters, sort, page, limit: pageSize }
        });

        if (isMounted) {
          setAttempts(response.data.attempts);
          setTotalCount(response.data.pagination.totalCount);
          setTotalPages(response.data.pagination.totalPages);
        }
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not connect to MockMate. Check that the server is running.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadHistory();
    return () => {
      isMounted = false;
    };
  }, [appliedFilters, page, sort, token]);

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((currentFilters) => ({ ...currentFilters, [name]: value }));
  }

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters(filters);
  }

  function clearFilters() {
    const emptyFilters = { role: '', category: '', difficulty: '' };
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setPage(1);
  }

  function updateSort(event) {
    setSort(event.target.value);
    setPage(1);
  }

  return (
    <main className="history-page">
      <div className="history-page-heading">
        <div>
          <p className="eyebrow">Your practice record</p>
          <h1>Interview history</h1>
          <p className="form-intro">Review your completed interviews and results.</p>
        </div>
        <Link className="primary-button history-practice-link" to="/practice/setup">
          Start practising
        </Link>
      </div>

      <form className="history-filters" onSubmit={applyFilters}>
        <label htmlFor="history-role">
          Role
          <input
            id="history-role"
            name="role"
            value={filters.role}
            onChange={updateFilter}
            maxLength="100"
            placeholder="All roles"
          />
        </label>
        <label htmlFor="history-category">
          Category
          <input
            id="history-category"
            name="category"
            value={filters.category}
            onChange={updateFilter}
            maxLength="80"
            placeholder="All categories"
          />
        </label>
        <label htmlFor="history-difficulty">
          Difficulty
          <select
            id="history-difficulty"
            name="difficulty"
            value={filters.difficulty}
            onChange={updateFilter}
          >
            <option value="">All difficulties</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
            <option value="Any difficulty">Any difficulty</option>
          </select>
        </label>
        <label htmlFor="history-sort">
          Sort by
          <select id="history-sort" value={sort} onChange={updateSort}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
        <div className="history-filter-actions">
          <button className="primary-button" type="submit">Apply filters</button>
          <button className="secondary-button" type="button" onClick={clearFilters}>
            Clear
          </button>
        </div>
      </form>

      <section className="dashboard-card complete-history-card" aria-label="Completed interviews">
        <div className="history-card-heading">
          <h2>Completed interviews</h2>
          <p>{totalCount} total</p>
        </div>

        {isLoading && <p>Loading interview history...</p>}
        {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}

        {!isLoading && !errorMessage && attempts.length === 0 && (
          <div className="empty-history">
            <p>
              {totalCount === 0
                ? 'You have not completed an interview yet.'
                : 'No completed interviews match these filters.'}
            </p>
            {totalCount === 0 && (
              <Link to="/practice/setup">Start your first practice interview</Link>
            )}
          </div>
        )}

        {!isLoading && !errorMessage && attempts.length > 0 && (
          <ul className="history-list complete-history-list">
            {attempts.map((attempt) => (
              <li key={attempt.id}>
                <div>
                  <strong>{attempt.role}</strong>
                  <span>{attempt.category} · {attempt.difficulty}</span>
                  <time dateTime={attempt.submittedAt}>{formatDate(attempt.submittedAt)}</time>
                </div>
                <strong className="history-score">{attempt.score}%</strong>
                <Link to={`/results/${attempt.id}`}>View Results</Link>
              </li>
            ))}
          </ul>
        )}

        {!isLoading && !errorMessage && totalCount > 0 && (
          <div className="history-pagination" aria-label="History pagination">
            <button
              className="secondary-button"
              type="button"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              Previous
            </button>
            <span>Page {page} of {totalPages}</span>
            <button
              className="secondary-button"
              type="button"
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

export default InterviewHistory;
