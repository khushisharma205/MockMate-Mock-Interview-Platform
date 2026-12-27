import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function formatInterviewDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString();
}

function formatDuration(startedAt, submittedAt) {
  const startTime = new Date(startedAt).getTime();
  const endTime = new Date(submittedAt).getTime();
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) return 'Unavailable';

  const totalSeconds = Math.max(0, Math.floor((endTime - startTime) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes} min ${seconds} sec`;
}

function Results() {
  const { attemptId } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadResults() {
      try {
        const response = await axios.get(`${API_URL}/attempts/${attemptId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (!isMounted) return;
        if (response.data.attempt.status !== 'completed') {
          navigate(`/practice/${attemptId}`, { replace: true });
          return;
        }

        setAttempt(response.data.attempt);
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load results. Check that the server is running.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadResults();
    return () => {
      isMounted = false;
    };
  }, [attemptId, token, navigate]);

  if (isLoading) {
    return <main className="auth-card practice-card">Loading results...</main>;
  }

  if (!attempt) {
    return (
      <main className="auth-card practice-card">
        <p className="error-message" role="alert">{errorMessage}</p>
      </main>
    );
  }

  const totalQuestions = attempt.questions.length;
  const attemptedQuestions = attempt.answers.filter(
    (answer) => typeof answer.answer === 'string' && answer.answer.trim().length > 0
  ).length;
  const unansweredQuestions = totalQuestions - attemptedQuestions;
  const matchingAnswers = attempt.answers.filter(
    (answer) => answer.matchedKeywords && answer.matchedKeywords.length > 0
  ).length;

  return (
    <main className="auth-card practice-card">
      <p className="eyebrow">Practice results</p>
      <h1>Your score: {attempt.score}%</h1>
      <section className="result-summary" aria-label="Interview summary">
        <p><strong>Total questions:</strong> {totalQuestions}</p>
        <p><strong>Attempted:</strong> {attemptedQuestions}</p>
        <p><strong>Unanswered:</strong> {unansweredQuestions}</p>
        <p><strong>Interview date:</strong> {formatInterviewDate(attempt.startedAt)}</p>
        <p><strong>Duration:</strong> {formatDuration(attempt.startedAt, attempt.submittedAt)}</p>
        <p>
          <strong>Answers with keyword matches:</strong> {matchingAnswers} / {totalQuestions}
        </p>
      </section>
      <p>{attempt.feedback}</p>
      <p className="form-intro">
        Scores use a simple keyword match against expected concepts. This evaluation is rule-based,
        not AI-generated.
      </p>
      <p className="result-match-note">
        A matching answer contains at least one expected keyword. The overall score averages each
        question's keyword-match percentage.
      </p>

      <h2>Improvement tips</h2>
      <ul>
        {attempt.improvementTips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>

      <h2>Answer review</h2>
      {attempt.answers.map((item, index) => (
        <section className="result-question" key={item.question._id}>
          <h3>
            {index + 1}. {item.question.questionText}
          </h3>
          <p><strong>Your score:</strong> {item.score}%</p>
          <p><strong>Your answer:</strong> {item.answer || 'No answer provided.'}</p>
          <p><strong>Expected answer:</strong> {item.question.expectedAnswer}</p>
          <p>{item.feedback}</p>
        </section>
      ))}

      <div className="results-actions">
        <Link className="primary-button" to="/practice/setup">
          Practise again
        </Link>
        <Link className="secondary-button" to="/dashboard">
          Return to dashboard
        </Link>
      </div>
    </main>
  );
}

export default Results;
