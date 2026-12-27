import React, { useEffect, useState } from 'react';
import axios from 'axios';
import AdminSectionNav from '../components/AdminSectionNav';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function formatDate(value) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function AdminUsers() {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('All');
  const [page, setPage] = useState(1);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadUsers() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await axios.get(`${API_URL}/admin/users`, {
          params: { search, role, page, limit: 10 },
          headers: { Authorization: `Bearer ${token}` }
        });
        if (isMounted) {
          setUsers(response.data.users);
          setPagination(response.data.pagination);
        }
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load users. Check that the server is running.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadUsers();
    return () => {
      isMounted = false;
    };
  }, [token, search, role, page]);

  function handleSearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleRoleChange(event) {
    setPage(1);
    setRole(event.target.value);
  }

  return (
    <main className="admin-page">
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow">Admin user management</p>
          <h1>Registered users</h1>
          <p className="form-intro">Review registration details and activity. Account access is not changed here.</p>
        </div>
      </header>
      <AdminSectionNav />

      <form className="admin-filter-form" onSubmit={handleSearch}>
        <label>
          Search name or email
          <input
            type="search"
            maxLength="100"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search users"
          />
        </label>
        <label>
          Role
          <select value={role} onChange={handleRoleChange}>
            <option value="All">All roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <button className="primary-button" type="submit">Search</button>
      </form>

      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
      {isLoading && <p className="admin-state" role="status">Loading users...</p>}
      {!isLoading && !errorMessage && users.length === 0 && (
        <p className="admin-empty admin-panel">No users match these filters.</p>
      )}

      {!isLoading && !errorMessage && users.length > 0 && (
        <>
          <section className="admin-user-list" aria-label="Registered users">
            {users.map((user) => (
              <article className="admin-user-card" key={user._id}>
                <div className="admin-user-primary">
                  <h2>{user.name}</h2>
                  <span className={`admin-role-badge ${user.role === 'admin' ? 'admin-role-admin' : ''}`}>
                    {user.role === 'admin' ? 'Admin' : 'User'}
                  </span>
                </div>
                <dl className="admin-user-details">
                  <div>
                    <dt>Email</dt>
                    <dd>{user.email}</dd>
                  </div>
                  <div>
                    <dt>Registered</dt>
                    <dd>{formatDate(user.createdAt)}</dd>
                  </div>
                  <div>
                    <dt>Completed interviews</dt>
                    <dd>{user.activity.completedInterviews}</dd>
                  </div>
                  <div>
                    <dt>Bookings</dt>
                    <dd>{user.activity.bookings}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </section>

          {pagination && (
            <nav className="admin-pagination" aria-label="User list pages">
              <button
                className="secondary-button"
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((currentPage) => currentPage - 1)}
              >
                Previous
              </button>
              <span>
                Page {pagination.page} of {pagination.totalPages} · {pagination.totalCount} users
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
        </>
      )}
    </main>
  );
}

export default AdminUsers;
