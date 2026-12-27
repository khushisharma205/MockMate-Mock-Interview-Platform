import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function updateQuestionBookmark(questionId, token, isBookmarked) {
  const url = `${API_URL}/questions/${questionId}/bookmark`;
  const config = { headers: { Authorization: `Bearer ${token}` } };

  return isBookmarked ? axios.put(url, {}, config) : axios.delete(url, config);
}
