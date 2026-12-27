import React, { useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getPasswordStrength(password) {
  if (!password) return { label: 'Not entered', level: 0 };
  if (new TextEncoder().encode(password).length > 72) {
    return { label: 'Maximum is 72 UTF-8 bytes', level: 1 };
  }
  if (password.length < 8) return { label: 'Needs at least 8 characters', level: 1 };
  if (password.length < 12) return { label: 'Good', level: 2 };
  return { label: 'Strong', level: 3 };
}

function AccountSettings() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const strength = getPasswordStrength(newPassword);
  const passwordBytes = new TextEncoder().encode(newPassword).length;
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const isNewPasswordValid = newPassword.length >= 8 && passwordBytes <= 72;

  async function handleChangePassword(event) {
    event.preventDefault();
    setErrorMessage('');

    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setIsSaving(true);
    try {
      const response = await axios.patch(
        `${API_URL}/auth/profile/password`,
        { currentPassword, newPassword, confirmPassword },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const message = response.data.message || 'Password changed successfully.';
      navigate('/login', {
        state: { message: `${message} Please log in again with your new password.` }
      });
      // Let the login route receive its notice before logout triggers the protected-route redirect.
      window.setTimeout(logout, 0);
    } catch (error) {
      const message =
        error.response && error.response.data
          ? error.response.data.message
          : 'Could not change your password. Please try again.';
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <main className="account-page">
      <div className="account-page-heading">
        <div>
          <p className="eyebrow">Keep your account secure</p>
          <h1>Account settings</h1>
          <p className="form-intro">Change your password or sign out of MockMate.</p>
        </div>
        <Link className="secondary-button" to="/profile">Back to profile</Link>
      </div>

      <div className="settings-layout">
        <section className="account-card password-settings-card">
          <h2>Change password</h2>
          <p className="account-help-text">
            Enter your current password first. Your new password must be at least 8 characters.
          </p>
          {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
          <form onSubmit={handleChangePassword}>
            <label htmlFor="current-password">Current password</label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />

            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength="8"
              maxLength="72"
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              aria-describedby="password-strength password-requirement"
            />
            <div className="password-strength" aria-live="polite">
              <span className={`password-strength-meter strength-level-${strength.level}`}>
                <span />
              </span>
              <span id="password-strength">{strength.label}</span>
            </div>
            <p id="password-requirement" className="account-help-text">
              Use at least 8 characters and no more than 72 UTF-8 bytes.
            </p>

            <label htmlFor="confirm-password">Confirm new password</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength="8"
              maxLength="72"
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              aria-describedby="password-match"
            />
            {confirmPassword && (
              <p
                id="password-match"
                className={passwordsMatch ? 'password-match success-text' : 'password-match error-message'}
                role={passwordsMatch ? 'status' : 'alert'}
              >
                {passwordsMatch ? 'Passwords match.' : 'Passwords do not match yet.'}
              </p>
            )}

            <button
              className="primary-button"
              type="submit"
              disabled={isSaving || !currentPassword || !isNewPasswordValid || !passwordsMatch}
            >
              {isSaving ? 'Changing password...' : 'Change password'}
            </button>
          </form>
        </section>

        <section className="account-card signout-card">
          <h2>Sign out</h2>
          <p className="account-help-text">
            Sign out of this device. Your profile, bookmarks, and interview history remain saved.
          </p>
          <button className="secondary-button" type="button" onClick={handleLogout}>
            Log out
          </button>
        </section>
      </div>
    </main>
  );
}

export default AccountSettings;
