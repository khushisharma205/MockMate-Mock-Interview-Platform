import React, { useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import Login from './pages/Login';
import Register from './pages/Register';
import PracticeSetup from './pages/PracticeSetup';
import Interview from './pages/Interview';
import Results from './pages/Results';
import Dashboard from './pages/Dashboard';
import InterviewHistory from './pages/InterviewHistory';
import Booking from './pages/Booking';
import AdminBookings from './pages/AdminBookings';
import AdminDashboard from './pages/AdminDashboard';
import AdminUsers from './pages/AdminUsers';
import AdminQuestions from './pages/AdminQuestions';
import Home from './pages/Home';
import QuestionBank from './pages/QuestionBank';
import BookmarkedQuestions from './pages/BookmarkedQuestions';
import QuestionDetails from './pages/QuestionDetails';
import Profile from './pages/Profile';
import AccountSettings from './pages/AccountSettings';
import { useAuth } from './context/AuthContext';
import AdminRoute from './components/AdminRoute';

function ProtectedRoute({ children }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function App() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const accountLabel = user && (user.name || user.email || 'My account');
  const accountInitial = accountLabel ? accountLabel.trim().charAt(0).toUpperCase() : 'U';
  const isAccountRoute = pathname === '/profile' || pathname === '/settings';

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" onClick={() => setMenuOpen(false)}>
          MockMate
        </Link>
        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close main navigation' : 'Open main navigation'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span className="menu-icon" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          {menuOpen ? 'Close' : 'Menu'}
        </button>
        <nav
          id="primary-navigation"
          className={menuOpen ? 'navigation-open' : ''}
          aria-label="Main navigation"
        >
          {user ? (
            <>
              <NavLink
                to="/dashboard"
                end
                className={({ isActive }) => isActive ? 'nav-active' : ''}
                onClick={() => setMenuOpen(false)}
              >
                Dashboard
              </NavLink>
              <NavLink
                to="/history"
                className={({ isActive }) => isActive ? 'nav-active' : ''}
                onClick={() => setMenuOpen(false)}
              >
                Interview history
              </NavLink>
              <NavLink
                to="/questions"
                className={({ isActive }) => isActive ? 'nav-active' : ''}
                onClick={() => setMenuOpen(false)}
              >
                Question Bank
              </NavLink>
              <NavLink
                to="/bookmarks"
                className={({ isActive }) => isActive ? 'nav-active' : ''}
                onClick={() => setMenuOpen(false)}
              >
                Bookmarks
              </NavLink>
              <NavLink
                to="/practice/setup"
                className={({ isActive }) => isActive ? 'nav-active' : ''}
                onClick={() => setMenuOpen(false)}
              >
                Self practice
              </NavLink>
              <NavLink
                to="/booking"
                className={({ isActive }) => isActive ? 'nav-active' : ''}
                onClick={() => setMenuOpen(false)}
              >
                Live interview
              </NavLink>
              {user.role === 'admin' && (
                <NavLink
                  to="/admin"
                  end
                  className={({ isActive }) => isActive ? 'nav-active' : ''}
                  onClick={() => setMenuOpen(false)}
                >
                  Admin dashboard
                </NavLink>
              )}
              <details
                className={isAccountRoute ? 'account-menu account-menu-active' : 'account-menu'}
                onClick={(event) => {
                  if (event.target.closest('a, button')) event.currentTarget.open = false;
                }}
              >
                <summary aria-label="Open account menu">
                  <span className="account-menu-avatar" aria-hidden="true">{accountInitial}</span>
                  <span className="account-menu-name">{accountLabel}</span>
                </summary>
                <div className="account-menu-panel">
                  <NavLink
                    to="/profile"
                    className={({ isActive }) => isActive ? 'nav-active' : ''}
                    onClick={() => setMenuOpen(false)}
                  >
                    Profile
                  </NavLink>
                  <NavLink
                    to="/settings"
                    className={({ isActive }) => isActive ? 'nav-active' : ''}
                    onClick={() => setMenuOpen(false)}
                  >
                    Account settings
                  </NavLink>
                  <button
                    className="account-menu-logout"
                    type="button"
                    onClick={() => {
                      logout();
                      setMenuOpen(false);
                    }}
                  >
                    Log out
                  </button>
                </div>
              </details>
            </>
          ) : (
            <>
              <NavLink
                to="/login"
                className={({ isActive }) => isActive ? 'nav-active' : ''}
                onClick={() => setMenuOpen(false)}
              >
                Log in
              </NavLink>
              <NavLink
                to="/register"
                className={({ isActive }) => isActive ? 'nav-signup nav-active' : 'nav-signup'}
                onClick={() => setMenuOpen(false)}
              >
                Create account
              </NavLink>
            </>
          )}
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <InterviewHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/questions"
          element={
            <ProtectedRoute>
              <QuestionBank />
            </ProtectedRoute>
          }
        />
        <Route
          path="/questions/:questionId"
          element={
            <ProtectedRoute>
              <QuestionDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookmarks"
          element={
            <ProtectedRoute>
              <BookmarkedQuestions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <AccountSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/booking"
          element={
            <ProtectedRoute>
              <Booking />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminDashboard />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <AdminRoute>
              <AdminUsers />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/questions"
          element={
            <AdminRoute>
              <AdminQuestions />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/bookings"
          element={
            <AdminRoute>
              <AdminBookings />
            </AdminRoute>
          }
        />
        <Route
          path="/practice/setup"
          element={
            <ProtectedRoute>
              <PracticeSetup />
            </ProtectedRoute>
          }
        />
        <Route
          path="/practice/:attemptId"
          element={
            <ProtectedRoute>
              <Interview />
            </ProtectedRoute>
          }
        />
        <Route
          path="/results/:attemptId"
          element={
            <ProtectedRoute>
              <Results />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </div>
  );
}

export default App;
