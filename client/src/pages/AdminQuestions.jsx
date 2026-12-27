import React, { useEffect, useState } from 'react';
import axios from 'axios';
import AdminSectionNav from '../components/AdminSectionNav';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const emptyForm = {
  questionText: '',
  role: '',
  category: '',
  difficulty: 'Beginner',
  expectedAnswer: '',
  keywords: '',
  isActive: true
};

function getErrorMessage(error, fallback) {
  return error.response && error.response.data
    ? error.response.data.message
    : fallback;
}

function AdminQuestions() {
  const { token } = useAuth();
  const [questions, setQuestions] = useState([]);
  const [filters, setFilters] = useState({ roles: [], categories: [] });
  const [pagination, setPagination] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [status, setStatus] = useState('Active');
  const [page, setPage] = useState(1);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  async function loadQuestions() {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await axios.get(`${API_URL}/admin/questions`, {
        params: { search, role, category, difficulty, status, page, limit: 10 },
        headers: { Authorization: `Bearer ${token}` }
      });
      setQuestions(response.data.questions);
      setFilters(response.data.filters);
      setPagination(response.data.pagination);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Could not load questions. Check that the server is running.'));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadQuestions();
  }, [token, search, role, category, difficulty, status, page]);

  function updateForm(field, value) {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  }

  function handleFilterSubmit(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function startEditing(question) {
    setEditingId(question._id);
    setForm({
      questionText: question.questionText,
      role: question.role,
      category: question.category,
      difficulty: question.difficulty,
      expectedAnswer: question.expectedAnswer,
      keywords: (question.keywords || []).join(', '),
      isActive: question.isActive !== false
    });
    setErrorMessage('');
    setSuccessMessage('');
  }

  function cancelEditing() {
    setEditingId('');
    setForm(emptyForm);
  }

  async function handleSave(event) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    const payload = {
      ...form,
      keywords: form.keywords.split(',').map((keyword) => keyword.trim()).filter(Boolean)
    };

    try {
      const response = editingId
        ? await axios.patch(`${API_URL}/admin/questions/${editingId}`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        })
        : await axios.post(`${API_URL}/admin/questions`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
      setSuccessMessage(response.data.message);
      cancelEditing();
      await loadQuestions();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Could not save this question.'));
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const response = await axios.delete(
        `${API_URL}/admin/questions/${pendingDelete._id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSuccessMessage(response.data.message);
      setPendingDelete(null);
      await loadQuestions();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Could not delete or deactivate this question.'));
      setPendingDelete(null);
    }
  }

  function updateFilter(setter, value) {
    setPage(1);
    setter(value);
  }

  return (
    <main className="admin-page">
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow">Admin question management</p>
          <h1>Question bank</h1>
          <p className="form-intro">
            Manage practice questions. Questions used by interview history or bookmarks are deactivated, not removed.
          </p>
        </div>
      </header>
      <AdminSectionNav />

      {errorMessage && <p className="error-message" role="alert">{errorMessage}</p>}
      {successMessage && <p className="success-message" role="status">{successMessage}</p>}

      <section className="admin-panel admin-question-editor">
        <h2>{editingId ? 'Edit question' : 'Add a question'}</h2>
        <form className="admin-question-form" onSubmit={handleSave}>
          <label className="admin-question-wide">
            Question
            <textarea
              required
              maxLength="1000"
              value={form.questionText}
              onChange={(event) => updateForm('questionText', event.target.value)}
            />
          </label>
          <label>
            Role
            <input
              required
              maxLength="100"
              value={form.role}
              onChange={(event) => updateForm('role', event.target.value)}
            />
          </label>
          <label>
            Category
            <input
              required
              maxLength="80"
              value={form.category}
              onChange={(event) => updateForm('category', event.target.value)}
            />
          </label>
          <label>
            Difficulty
            <select
              value={form.difficulty}
              onChange={(event) => updateForm('difficulty', event.target.value)}
            >
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </label>
          <label className="admin-question-wide">
            Expected answer
            <textarea
              required
              maxLength="10000"
              value={form.expectedAnswer}
              onChange={(event) => updateForm('expectedAnswer', event.target.value)}
            />
          </label>
          <label className="admin-question-wide">
            Keywords (comma-separated)
            <input
              value={form.keywords}
              onChange={(event) => updateForm('keywords', event.target.value)}
              placeholder="Example: closure, lexical scope"
            />
          </label>
          {editingId && (
            <label className="admin-checkbox-label">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => updateForm('isActive', event.target.checked)}
              />
              Available to candidates
            </label>
          )}
          <div className="admin-question-form-actions admin-question-wide">
            <button className="primary-button" type="submit" disabled={isSaving}>
              {isSaving ? 'Saving...' : editingId ? 'Save question' : 'Add question'}
            </button>
            {editingId && (
              <button className="secondary-button" type="button" onClick={cancelEditing}>
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>

      <form className="admin-filter-form admin-question-filters" onSubmit={handleFilterSubmit}>
        <label>
          Search question, role, or category
          <input
            type="search"
            maxLength="100"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search questions"
          />
        </label>
        <label>
          Role
          <select value={role} onChange={(event) => updateFilter(setRole, event.target.value)}>
            <option value="">All roles</option>
            {filters.roles.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>
          Category
          <select value={category} onChange={(event) => updateFilter(setCategory, event.target.value)}>
            <option value="">All categories</option>
            {filters.categories.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>
          Difficulty
          <select value={difficulty} onChange={(event) => updateFilter(setDifficulty, event.target.value)}>
            <option value="">All difficulties</option>
            <option>Beginner</option>
            <option>Intermediate</option>
            <option>Advanced</option>
          </select>
        </label>
        <label>
          Availability
          <select value={status} onChange={(event) => updateFilter(setStatus, event.target.value)}>
            <option>Active</option>
            <option>Inactive</option>
            <option>All</option>
          </select>
        </label>
        <button className="primary-button" type="submit">Search</button>
      </form>

      {isLoading && <p className="admin-state" role="status">Loading questions...</p>}
      {!isLoading && !errorMessage && questions.length === 0 && (
        <p className="admin-empty admin-panel">No questions match these filters.</p>
      )}

      {!isLoading && !errorMessage && questions.length > 0 && (
        <>
          <section className="admin-question-list" aria-label="Managed questions">
            {questions.map((question) => (
              <article className="admin-panel admin-question-card" key={question._id}>
                <div className="admin-question-card-heading">
                  <div>
                    <span className={`admin-role-badge ${question.isActive === false ? 'admin-status-inactive' : ''}`}>
                      {question.isActive === false ? 'Inactive' : 'Active'}
                    </span>
                    <h2>{question.questionText}</h2>
                    <p>{question.role} · {question.category} · {question.difficulty}</p>
                  </div>
                  <div className="admin-question-actions">
                    <button className="secondary-button" type="button" onClick={() => startEditing(question)}>
                      Edit
                    </button>
                    <button
                      className="secondary-button admin-danger-button"
                      type="button"
                      onClick={() => setPendingDelete(question)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <details>
                  <summary>View expected answer and keywords</summary>
                  <p>{question.expectedAnswer}</p>
                  <p><strong>Keywords:</strong> {(question.keywords || []).join(', ') || 'None'}</p>
                </details>
              </article>
            ))}
          </section>

          {pagination && (
            <nav className="admin-pagination" aria-label="Question list pages">
              <button
                className="secondary-button"
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((currentPage) => currentPage - 1)}
              >
                Previous
              </button>
              <span>
                Page {pagination.page} of {pagination.totalPages} · {pagination.totalCount} questions
              </span>
              <button
                className="secondary-button"
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((currentPage) => currentPage + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}

      {pendingDelete && (
        <div className="admin-confirm-backdrop">
          <section className="admin-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-question-title">
            <h2 id="delete-question-title">Remove this question?</h2>
            <p>
              It will be deactivated and removed from the practice bank. The question record, interview history,
              and any bookmarks will be preserved.
            </p>
            <div className="admin-question-form-actions">
              <button className="admin-danger-button" type="button" onClick={confirmDelete}>
                Confirm remove
              </button>
              <button className="secondary-button" type="button" onClick={() => setPendingDelete(null)}>
                Keep question
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default AdminQuestions;
