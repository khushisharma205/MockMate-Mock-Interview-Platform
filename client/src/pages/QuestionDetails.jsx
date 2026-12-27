import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link, useParams } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { updateQuestionBookmark } from '../services/questions';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function QuestionDetails() {
  const { questionId } = useParams();
  const { token } = useAuth();
  const [question, setQuestion] = useState(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [bookmarkError, setBookmarkError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingBookmark, setIsSavingBookmark] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadQuestion() {
      setIsLoading(true);
      setQuestion(null);
      setErrorMessage('');
      setBookmarkError('');
      setSuccessMessage('');
      try {
        const response = await axios.get(`${API_URL}/questions/${questionId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (isMounted) {
          setQuestion(response.data.question);
          setIsBookmarked(response.data.isBookmarked);
        }
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load this question. Please try again.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadQuestion();
    return () => {
      isMounted = false;
    };
  }, [questionId, token]);

  async function handleBookmarkToggle() {
    const nextBookmarked = !isBookmarked;
    setIsSavingBookmark(true);
    setBookmarkError('');
    setSuccessMessage('');

    try {
      await updateQuestionBookmark(question._id, token, nextBookmarked);
      setIsBookmarked(nextBookmarked);
      setSuccessMessage(nextBookmarked ? 'Question bookmarked.' : 'Bookmark removed.');
    } catch (error) {
      const message =
        error.response && error.response.data
          ? error.response.data.message
          : 'Could not update this bookmark. Please try again.';
      setBookmarkError(message);
    } finally {
      setIsSavingBookmark(false);
    }
  }

  return (
    <main className="question-page question-detail-page">
      <Link className="back-link" to="/questions">Back to Question Bank</Link>
      {isLoading && <p className="question-state">Loading question details...</p>}
      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
      {!isLoading && question && (
        <article className="question-detail-card">
          <p className="eyebrow">Interview question</p>
          <h1>{question.questionText}</h1>
          <dl className="question-detail-meta">
            <div><dt>Role</dt><dd>{question.role}</dd></div>
            <div><dt>Category</dt><dd>{question.category}</dd></div>
            <div><dt>Difficulty</dt><dd>{question.difficulty}</dd></div>
          </dl>
          <p className="question-detail-note">
            Take a moment to explain your answer clearly. Your practice results will include
            feedback based on the key concepts in your response.
          </p>
          <div className="question-card-actions">
            <button
              className={isBookmarked ? 'bookmark-button bookmarked' : 'bookmark-button'}
              type="button"
              aria-pressed={isBookmarked}
              disabled={isSavingBookmark}
              onClick={handleBookmarkToggle}
            >
              {isSavingBookmark ? 'Saving...' : isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
            </button>
            <Link
              className="secondary-button"
              to={`/questions?role=${encodeURIComponent(question.role)}&category=${encodeURIComponent(question.category)}`}
            >
              Explore related questions
            </Link>
          </div>
          {bookmarkError && <p className="error-message" role="alert">{bookmarkError}</p>}
          {successMessage && <p className="success-message" role="status">{successMessage}</p>}
        </article>
      )}
    </main>
  );
}

export default QuestionDetails;
