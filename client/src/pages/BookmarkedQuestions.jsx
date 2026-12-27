import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router';
import QuestionCard from '../components/QuestionCard';
import { useAuth } from '../context/AuthContext';
import { updateQuestionBookmark } from '../services/questions';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function BookmarkedQuestions() {
  const { token } = useAuth();
  const [questions, setQuestions] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [bookmarkError, setBookmarkError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [savingQuestionId, setSavingQuestionId] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadBookmarks() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await axios.get(`${API_URL}/questions/bookmarks`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (isMounted) setQuestions(response.data.questions);
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load your bookmarks. Please try again.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadBookmarks();
    return () => {
      isMounted = false;
    };
  }, [token]);

  async function handleRemoveBookmark(question) {
    setSavingQuestionId(question._id);
    setBookmarkError('');
    setSuccessMessage('');

    try {
      await updateQuestionBookmark(question._id, token, false);
      setQuestions((currentQuestions) =>
        currentQuestions.filter((item) => item._id !== question._id)
      );
      setSuccessMessage('Bookmark removed.');
    } catch (error) {
      const message =
        error.response && error.response.data
          ? error.response.data.message
          : 'Could not remove this bookmark. Please try again.';
      setBookmarkError(message);
    } finally {
      setSavingQuestionId('');
    }
  }

  return (
    <main className="question-page">
      <div className="question-page-heading">
        <div>
          <p className="eyebrow">Saved for later</p>
          <h1>Bookmarked Questions</h1>
          <p className="form-intro">Your saved questions stay with your account when you sign out.</p>
        </div>
        <Link className="secondary-button" to="/questions">Browse question bank</Link>
      </div>

      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
      {bookmarkError && <p className="error-message" role="alert">{bookmarkError}</p>}
      {successMessage && <p className="success-message" role="status">{successMessage}</p>}
      {isLoading && <p className="question-state">Loading your bookmarks...</p>}
      {!isLoading && !errorMessage && questions.length === 0 && (
        <div className="question-empty-state">
          <h2>No bookmarks yet</h2>
          <p>Save questions from the bank or your daily question and they will appear here.</p>
          <Link className="primary-button" to="/questions">Explore questions</Link>
        </div>
      )}
      {!isLoading && !errorMessage && questions.length > 0 && (
        <div className="question-list">
          {questions.map((question) => (
            <QuestionCard
              key={question._id}
              question={question}
              isBookmarked
              isSaving={savingQuestionId === question._id}
              onToggleBookmark={handleRemoveBookmark}
            />
          ))}
        </div>
      )}
    </main>
  );
}

export default BookmarkedQuestions;
