import React from 'react';
import { Link } from 'react-router';

function QuestionCard({ question, isBookmarked, isSaving, onToggleBookmark }) {
  return (
    <article className="question-card">
      <div className="question-card-tags">
        <span>{question.role}</span>
        <span>{question.category}</span>
        <span className={`difficulty-tag difficulty-${question.difficulty.toLowerCase()}`}>
          {question.difficulty}
        </span>
      </div>
      <h2>{question.questionText}</h2>
      <div className="question-card-actions">
        <Link className="secondary-button" to={`/questions/${question._id}`}>
          View details
        </Link>
        <button
          className={isBookmarked ? 'bookmark-button bookmarked' : 'bookmark-button'}
          type="button"
          aria-pressed={isBookmarked}
          disabled={isSaving}
          onClick={() => onToggleBookmark(question)}
        >
          {isSaving ? 'Saving...' : isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
        </button>
      </div>
    </article>
  );
}

export default QuestionCard;
