import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link, useSearchParams } from 'react-router';
import QuestionCard from '../components/QuestionCard';
import { useAuth } from '../context/AuthContext';
import { updateQuestionBookmark } from '../services/questions';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const pageSize = 10;

function QuestionBank() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(searchParams.get('search') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [role, setRole] = useState(searchParams.get('role') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [difficulty, setDifficulty] = useState(searchParams.get('difficulty') || '');
  const [page, setPage] = useState(1);
  const [questions, setQuestions] = useState([]);
  const [roles, setRoles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalCount: 0,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false
  });
  const [errorMessage, setErrorMessage] = useState('');
  const [bookmarkError, setBookmarkError] = useState('');
  const [bookmarkMessage, setBookmarkMessage] = useState('');
  const [savingQuestionId, setSavingQuestionId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const params = { page, limit: pageSize };
    if (search) params.search = search;
    if (role) params.role = role;
    if (category) params.category = category;
    if (difficulty) params.difficulty = difficulty;

    async function loadQuestions() {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const response = await axios.get(`${API_URL}/questions`, {
          headers: { Authorization: `Bearer ${token}` },
          params
        });
        if (isMounted) {
          setQuestions(response.data.questions);
          setRoles(response.data.filters.roles);
          setCategories(response.data.filters.categories);
          setPagination(response.data.pagination);
        }
      } catch (error) {
        const message =
          error.response && error.response.data
            ? error.response.data.message
            : 'Could not load the question bank. Please try again.';
        if (isMounted) setErrorMessage(message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadQuestions();
    return () => {
      isMounted = false;
    };
  }, [token, page, search, role, category, difficulty, reloadKey]);

  function updateUrl(nextSearch, nextRole, nextCategory, nextDifficulty) {
    const params = new URLSearchParams();
    if (nextSearch) params.set('search', nextSearch);
    if (nextRole) params.set('role', nextRole);
    if (nextCategory) params.set('category', nextCategory);
    if (nextDifficulty) params.set('difficulty', nextDifficulty);
    setSearchParams(params, { replace: true });
  }

  function handleSearch(event) {
    event.preventDefault();
    const nextSearch = searchText.trim();
    setPage(1);
    setSearch(nextSearch);
    updateUrl(nextSearch, role, category, difficulty);
  }

  function handleRoleChange(event) {
    const nextRole = event.target.value;
    setPage(1);
    setRole(nextRole);
    updateUrl(search, nextRole, category, difficulty);
  }

  function handleCategoryChange(event) {
    const nextCategory = event.target.value;
    setPage(1);
    setCategory(nextCategory);
    updateUrl(search, role, nextCategory, difficulty);
  }

  function handleDifficultyChange(event) {
    const nextDifficulty = event.target.value;
    setPage(1);
    setDifficulty(nextDifficulty);
    updateUrl(search, role, category, nextDifficulty);
  }

  function clearFilters() {
    setSearchText('');
    setSearch('');
    setRole('');
    setCategory('');
    setDifficulty('');
    setPage(1);
    setSearchParams({}, { replace: true });
  }

  async function handleBookmarkToggle(question) {
    const nextBookmarked = !question.isBookmarked;
    setSavingQuestionId(question._id);
    setBookmarkError('');
    setBookmarkMessage('');

    try {
      await updateQuestionBookmark(question._id, token, nextBookmarked);
      setQuestions((currentQuestions) =>
        currentQuestions.map((item) =>
          item._id === question._id ? { ...item, isBookmarked: nextBookmarked } : item
        )
      );
      setBookmarkMessage(nextBookmarked ? 'Question bookmarked.' : 'Bookmark removed.');
    } catch (error) {
      const message =
        error.response && error.response.data
          ? error.response.data.message
          : 'Could not update this bookmark. Please try again.';
      setBookmarkError(message);
    } finally {
      setSavingQuestionId('');
    }
  }

  return (
    <main className="question-page">
      <div className="question-page-heading">
        <div>
          <p className="eyebrow">Find your next practice prompt</p>
          <h1>Question Bank</h1>
          <p className="form-intro">Search and filter interview questions by role, topic, and level.</p>
        </div>
        <Link className="secondary-button" to="/bookmarks">View bookmarked questions</Link>
      </div>

      <form className="question-filters" onSubmit={handleSearch}>
        <label className="question-search-field" htmlFor="question-search">
          Search questions
          <input
            id="question-search"
            type="search"
            maxLength="100"
            placeholder="Try a keyword such as closure"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </label>
        <label htmlFor="question-role">
          Role
          <select id="question-role" value={role} onChange={handleRoleChange}>
            <option value="">All roles</option>
            {roles.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label htmlFor="question-category">
          Category
          <select id="question-category" value={category} onChange={handleCategoryChange}>
            <option value="">All categories</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label htmlFor="question-difficulty">
          Difficulty
          <select id="question-difficulty" value={difficulty} onChange={handleDifficultyChange}>
            <option value="">All levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </label>
        <div className="question-filter-actions">
          <button className="primary-button" type="submit">Search</button>
          <button className="secondary-button" type="button" onClick={clearFilters}>Clear</button>
        </div>
      </form>

      {bookmarkError && <p className="error-message" role="alert">{bookmarkError}</p>}
      {bookmarkMessage && <p className="success-message" role="status">{bookmarkMessage}</p>}
      {errorMessage && (
        <div className="question-load-error" role="alert">
          <p className="error-message">{errorMessage}</p>
          <button className="secondary-button" type="button" onClick={() => setReloadKey((value) => value + 1)}>
            Retry
          </button>
        </div>
      )}
      {isLoading && <p className="question-state">Loading questions...</p>}
      {!isLoading && !errorMessage && questions.length === 0 && (
        <div className="question-empty-state">
          <h2>No questions found</h2>
          <p>Try a different search or clear the filters to see all available questions.</p>
          <button className="secondary-button" type="button" onClick={clearFilters}>Clear filters</button>
        </div>
      )}
      {!isLoading && !errorMessage && questions.length > 0 && (
        <>
          <p className="question-result-count" aria-live="polite">
            {pagination.totalCount} question{pagination.totalCount === 1 ? '' : 's'} found
          </p>
          <div className="question-list">
            {questions.map((question) => (
              <QuestionCard
                key={question._id}
                question={question}
                isBookmarked={question.isBookmarked}
                isSaving={savingQuestionId === question._id}
                onToggleBookmark={handleBookmarkToggle}
              />
            ))}
          </div>
          {pagination.totalCount > 0 && (
            <nav className="question-pagination" aria-label="Question pages">
              <button
                className="secondary-button"
                type="button"
                disabled={!pagination.hasPreviousPage || isLoading}
                onClick={() => setPage((currentPage) => currentPage - 1)}
              >
                Previous
              </button>
              <span>Page {pagination.page} of {pagination.totalPages}</span>
              <button
                className="secondary-button"
                type="button"
                disabled={!pagination.hasNextPage || isLoading}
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

export default QuestionBank;
