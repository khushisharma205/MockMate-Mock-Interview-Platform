import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function formatCreatedAt(dateValue) {
  if (!dateValue) return 'Not available';

  const date = new Date(dateValue);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function Profile() {
  const { user, token, updateUser } = useAuth();
  const [profile, setProfile] = useState(user);
  const [name, setName] = useState(user.name);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const response = await axios.get(`${API_URL}/auth/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (isMounted) {
          setProfile(response.data.user);
          setName(response.data.user.name);
          updateUser(response.data.user);
        }
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load your profile. Please try again.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadProfile();
    return () => {
      isMounted = false;
    };
  }, [token]);

  async function handleSaveProfile(event) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);

    try {
      const response = await axios.patch(
        `${API_URL}/auth/profile`,
        { name },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setProfile(response.data.user);
      setName(response.data.user.name);
      updateUser(response.data.user);
      setSuccessMessage(response.data.message || 'Profile updated successfully.');
    } catch (error) {
      const message =
        error.response && error.response.data
          ? error.response.data.message
          : 'Could not update your profile. Please try again.';
      setErrorMessage(message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="account-page">
      <div className="account-page-heading">
        <div>
          <p className="eyebrow">Your MockMate account</p>
          <h1>Profile</h1>
          <p className="form-intro">View your account details and keep your name up to date.</p>
        </div>
        <Link className="secondary-button" to="/settings">Account settings</Link>
      </div>

      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
      {successMessage && <p className="success-message" role="status">{successMessage}</p>}
      {isLoading && <p className="account-state">Loading your profile...</p>}

      {!isLoading && profile && (
        <div className="account-layout">
          <section className="account-card profile-summary-card" aria-label="Profile summary">
            <div className="profile-avatar" aria-label={`${profile.name} avatar`}>
              {getInitials(profile.name)}
            </div>
            <h2>{profile.name}</h2>
            <p>{profile.email}</p>
            <span className="account-role-badge">
              {profile.role === 'admin' ? 'Administrator' : 'User'}
            </span>
            <p className="avatar-note">Your initials are shown as your profile image.</p>
          </section>

          <section className="account-card">
            <h2>Account information</h2>
            <dl className="account-details">
              <div>
                <dt>Full name</dt>
                <dd>{profile.name}</dd>
              </div>
              <div>
                <dt>Email address</dt>
                <dd>{profile.email}</dd>
              </div>
              <div>
                <dt>Account role</dt>
                <dd>{profile.role === 'admin' ? 'Administrator' : 'User'}</dd>
              </div>
              <div>
                <dt>Joined</dt>
                <dd>{formatCreatedAt(profile.createdAt)}</dd>
              </div>
            </dl>
          </section>

          <section className="account-card profile-edit-card">
            <h2>Edit profile</h2>
            <p className="account-help-text">Your account role and email address cannot be changed here.</p>
            <form onSubmit={handleSaveProfile}>
              <label htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                type="text"
                autoComplete="name"
                maxLength="80"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <button className="primary-button" type="submit" disabled={isSaving}>
                {isSaving ? 'Saving profile...' : 'Save changes'}
              </button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default Profile;
