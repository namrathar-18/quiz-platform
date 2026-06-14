const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

export const api = {
  signup: (body) => request('/api/auth/signup', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getQuizzes: (token) =>
    request('/api/quizzes', { headers: { Authorization: `Bearer ${token}` } }),
  createQuiz: (token, body) =>
    request('/api/quizzes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  updateQuiz: (token, id, body) =>
    request(`/api/quizzes/${id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  deleteQuiz: (token, id) =>
    request(`/api/quizzes/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }),
  createSession: (token, quizId) =>
    request('/api/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ quizId }),
    }),
  getSession: (joinCode) => request(`/api/sessions/${joinCode}`),
  getHistory: (playerId) => request(`/api/history/me?playerId=${playerId}`),
};
