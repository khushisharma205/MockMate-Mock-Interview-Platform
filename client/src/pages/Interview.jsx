import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
}

function Interview() {
  const { attemptId } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const submissionStarted = useRef(false);
  const saveTimer = useRef(null);
  const saveQueue = useRef(Promise.resolve());
  const saveVersion = useRef(0);
  const [saveStatus, setSaveStatus] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadAttempt() {
      try {
        const response = await axios.get(`${API_URL}/attempts/${attemptId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (!isMounted) return;
        if (response.data.attempt.status === 'completed') {
          navigate(`/results/${attemptId}`, { replace: true });
          return;
        }

        setAttempt(response.data.attempt);
        const savedAnswers = {};
        for (const item of response.data.attempt.answers || []) {
          const questionId = item.question && item.question._id
            ? item.question._id
            : item.question;
          savedAnswers[String(questionId)] = item.answer || '';
        }
        setAnswers(savedAnswers);
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load this interview. Check that the server is running.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadAttempt();
    return () => {
      isMounted = false;
    };
  }, [attemptId, token, navigate]);

  useEffect(() => {
    submissionStarted.current = false;
  }, [attemptId]);

  useEffect(() => {
    if (!attempt) return undefined;

    function updateTimer() {
      const deadline = new Date(attempt.deadlineAt).getTime();
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
    }

    updateTimer();
    const timerId = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timerId);
  }, [attempt]);

  useEffect(() => {
    if (!attempt || isSubmitting || isExpired) return undefined;

    const version = saveVersion.current + 1;
    saveVersion.current = version;
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      const submittedAnswers = attempt.questions.map((question) => ({
        questionId: question._id,
        answer: answers[question._id] || ''
      }));

      setSaveStatus('Saving answers...');
      saveQueue.current = saveQueue.current
        .catch(() => {})
        .then(() =>
          axios.patch(
            `${API_URL}/attempts/${attemptId}/answers`,
            { answers: submittedAnswers },
            { headers: { Authorization: `Bearer ${token}` } }
          )
        )
        .then(() => {
          if (version === saveVersion.current && !submissionStarted.current) {
            setSaveStatus('Answers saved.');
            setErrorMessage('');
          }
        })
        .catch((error) => {
          if (version !== saveVersion.current || submissionStarted.current) return;
          const message =
            error.response && error.response.data
              ? error.response.data.message
              : 'Could not save your answers. Please check your connection.';
          setErrorMessage(message);
          setSaveStatus('');
          if (error.response && error.response.status === 410) {
            setIsExpired(true);
          }
        });
    }, 400);

    return () => {
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
    };
  }, [answers, attempt, attemptId, isExpired, isSubmitting, token]);

  useEffect(() => {
    if (secondsLeft === 0 && !submissionStarted.current) {
      handleSubmit();
    }
  }, [secondsLeft]);

  async function handleSubmit() {
    if (!attempt || submissionStarted.current) return;

    submissionStarted.current = true;
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    setIsSubmitting(true);
    setErrorMessage('');

    const submittedAnswers = attempt.questions.map((question) => ({
      questionId: question._id,
      answer: answers[question._id] || ''
    }));

    try {
      await axios.post(
        `${API_URL}/attempts/${attemptId}/submit`,
        { answers: submittedAnswers },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      navigate(`/results/${attemptId}`);
    } catch (error) {
      const message =
        error.response && error.response.data
          ? error.response.data.message
          : 'Could not submit your answers. Please try again.';
      setErrorMessage(message);
      if (error.response && error.response.status === 410) {
        setIsExpired(true);
      } else {
        submissionStarted.current = false;
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateAnswer(questionId, answer) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionId]: answer
    }));
  }

  if (isLoading) {
    return <main className="auth-card practice-card">Loading interview...</main>;
  }

  if (errorMessage && !attempt) {
    return (
      <main className="auth-card practice-card">
        <p className="error-message" role="alert">{errorMessage}</p>
      </main>
    );
  }

  if (!attempt) return null;

  if (!attempt.questions || attempt.questions.length === 0) {
    return (
      <main className="auth-card practice-card">
        <p className="error-message" role="alert">
          This interview has no available questions.
        </p>
        <Link className="secondary-button" to="/practice/setup">
          Start a new interview
        </Link>
      </main>
    );
  }

  const currentQuestion = attempt.questions[currentIndex];
  const isTimeUp = secondsLeft === 0;

  return (
    <main className="auth-card practice-card">
      <div className="practice-meta">
        <p className="eyebrow">
          Question {currentIndex + 1} of {attempt.questions.length}
        </p>
        <p className={isTimeUp ? 'timer expired' : 'timer'} role="timer" aria-label="Time remaining">
          Time left: {formatTime(secondsLeft || 0)}
        </p>
      </div>

      <h1>{currentQuestion.questionText}</h1>
      <p className="form-intro">
        {attempt.role} · {attempt.difficulty}
      </p>

      <label htmlFor="practice-answer">Your answer</label>
      <textarea
        id="practice-answer"
        rows="8"
        maxLength="5000"
        value={answers[currentQuestion._id] || ''}
        onChange={(event) => updateAnswer(currentQuestion._id, event.target.value)}
        disabled={isTimeUp || isSubmitting || isExpired}
      />

      {saveStatus && <p className="save-status" role="status">{saveStatus}</p>}
      {isTimeUp && !isExpired && (
        <p role="status">Time is up. Submitting your answers...</p>
      )}
      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
      {isExpired && (
        <Link className="secondary-button" to="/practice/setup">
          Start a new interview
        </Link>
      )}

      <div className="practice-actions">
        <button
          className="secondary-button"
          type="button"
          onClick={() => setCurrentIndex(currentIndex - 1)}
          disabled={currentIndex === 0 || isSubmitting || isExpired}
        >
          Previous
        </button>
        {currentIndex < attempt.questions.length - 1 && (
          <button
            className="primary-button"
            type="button"
            onClick={() => setCurrentIndex(currentIndex + 1)}
            disabled={isSubmitting || isExpired}
          >
            Next question
          </button>
        )}
        {currentIndex === attempt.questions.length - 1 && (
          <button
            className="primary-button"
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || isExpired}
          >
            {isSubmitting ? 'Submitting...' : 'Submit answers'}
          </button>
        )}
      </div>
    </main>
  );
}

export default Interview;
