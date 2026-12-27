import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import QuestionCard from './QuestionCard';
import { updateQuestionBookmark } from '../services/questions';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function DailyQuestion() {
  const { token } = useAuth();
  const [question, setQuestion] = useState(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isEmpty, setIsEmpty] = useState(false);
  const [bookmarkError, setBookmarkError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingBookmark, setIsSavingBookmark] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadDailyQuestion() {
      setIsLoading(true);
      setErrorMessage('');
      setIsEmpty(false);
      try {
        const response = await axios.get(`${API_URL}/questions/today`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (isMounted) {
          setQuestion(response.data.question);
          setIsBookmarked(response.data.isBookmarked);
        }
      } catch (error) {
        if (
          error.response &&
          error.response.status === 404 &&
          error.response.data &&
          error.response.data.message === 'No questions are available yet.'
        ) {
          if (isMounted) setIsEmpty(true);
          return;
        }
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load today’s question. Please try again.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadDailyQuestion();
    return () => {
      isMounted = false;
    };
  }, [token]);

  async function handleBookmarkToggle() {
    const nextBookmarked = !isBookmarked;
    setIsSavingBookmark(true);
    setBookmarkMessage('');
    setBookmarkError('');

    try {
      await updateQuestionBookmark(question._id, token, nextBookmarked);
      setIsBookmarked(nextBookmarked);
      setBookmarkMessage(nextBookmarked ? 'Daily question bookmarked.' : 'Bookmark removed.');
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

  const relatedQuestionsUrl = question
    ? `/questions?role=${encodeURIComponent(question.role)}&category=${encodeURIComponent(question.category)}`
    : '/questions';

  return (
    <section className="daily-question-section" aria-labelledby="daily-question-heading">
      <div className="daily-question-heading">
        <div>
          <p className="eyebrow">A little practice each day</p>
          <h2 id="daily-question-heading">Question of the day</h2>
        </div>
        <Link to="/questions">Explore question bank</Link>
      </div>
      {isLoading && <p className="question-state">Loading today’s question...</p>}
      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
      {!isLoading && isEmpty && (
        <p className="empty-history">No questions are available yet. Please check back soon.</p>
      )}
      {!isLoading && question && (
        <>
          <QuestionCard
            question={question}
            isBookmarked={isBookmarked}
            isSaving={isSavingBookmark}
            onToggleBookmark={handleBookmarkToggle}
          />
          {bookmarkError && <p className="error-message" role="alert">{bookmarkError}</p>}
          {bookmarkMessage && <p className="success-message" role="status">{bookmarkMessage}</p>}
          <Link className="daily-related-link" to={relatedQuestionsUrl}>
            Explore more {question.category} questions for {question.role}
          </Link>
        </>
      )}
    </section>
  );
}

export default DailyQuestion;
