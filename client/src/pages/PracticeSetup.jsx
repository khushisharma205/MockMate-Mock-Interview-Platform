import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function PracticeSetup() {
  const [role, setRole] = useState('Frontend Developer');
  const [category, setCategory] = useState('Any category');
  const [difficulty, setDifficulty] = useState('Any difficulty');
  const [questionCount, setQuestionCount] = useState('1');
  const [errorMessage, setErrorMessage] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const { token } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setIsStarting(true);

    try {
      const response = await axios.post(
        `${API_URL}/attempts/start`,
        {
          role,
          category,
          difficulty,
          questionCount: Number(questionCount)
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      navigate(`/practice/${response.data.attempt.id}`);
    } catch (error) {
      const message =
        error.response && error.response.data
          ? error.response.data.message
          : 'Could not connect to MockMate. Check that the server is running.';
      setErrorMessage(message);
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <main className="auth-card practice-card">
      <p className="eyebrow">Self practice</p>
      <h1>Set up an interview</h1>
      <p className="form-intro">You will have 60 seconds per question.</p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="practice-role">Role</label>
        <select id="practice-role" value={role} onChange={(event) => setRole(event.target.value)}>
          <option>Frontend Developer</option>
          <option>Backend Developer</option>
          <option>Full Stack Developer</option>
        </select>

        <label htmlFor="practice-category">Category</label>
        <select
          id="practice-category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option>Any category</option>
          <option>JavaScript</option>
          <option>React</option>
          <option>Node.js</option>
          <option>Express</option>
          <option>MongoDB</option>
          <option>APIs</option>
          <option>Behavioral</option>
          <option>HTML</option>
          <option>CSS</option>
        </select>

        <label htmlFor="practice-difficulty">Difficulty</label>
        <select
          id="practice-difficulty"
          value={difficulty}
          onChange={(event) => setDifficulty(event.target.value)}
        >
          <option>Any difficulty</option>
          <option>Beginner</option>
          <option>Intermediate</option>
          <option>Advanced</option>
        </select>

        <label htmlFor="practice-count">Number of questions</label>
        <select
          id="practice-count"
          value={questionCount}
          onChange={(event) => setQuestionCount(event.target.value)}
        >
          <option value="1">1 question</option>
          <option value="2">2 questions</option>
          <option value="3">3 questions</option>
          <option value="4">4 questions</option>
          <option value="5">5 questions</option>
        </select>

        {errorMessage && (
          <p className="error-message" role="alert">
            {errorMessage}
          </p>
        )}

        <button className="primary-button" type="submit" disabled={isStarting}>
          {isStarting ? 'Preparing questions...' : 'Start practice'}
        </button>
      </form>
    </main>
  );
}

export default PracticeSetup;
