const BASE_URL = import.meta.env.VITE_API_URL || '/api';

function getToken() {
  return localStorage.getItem('techassist_token');
}

export { getToken };

export function setToken(token) {
  if (token) {
    localStorage.setItem('techassist_token', token);
  } else {
    localStorage.removeItem('techassist_token');
  }
}

export function getStoredUser() {
  const raw = localStorage.getItem('techassist_user');
  return raw ? JSON.parse(raw) : null;
}

export function setStoredUser(user) {
  if (user) {
    localStorage.setItem('techassist_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('techassist_user');
  }
}

async function request(path, { method = 'GET', body, isFormData = false } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isFormData && body) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data;
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),

  listSessions: () => request('/chat/sessions'),
  createSession: (title) => request('/chat/sessions', { method: 'POST', body: { title } }),
  getMessages: (sessionId) => request(`/chat/sessions/${sessionId}/messages`),
  sendMessage: (sessionId, content) =>
    request(`/chat/sessions/${sessionId}/messages`, { method: 'POST', body: { content } }),
  deleteSession: (sessionId) => request(`/chat/sessions/${sessionId}`, { method: 'DELETE' }),

  listDocuments: () => request('/documents'),
  uploadDocument: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/documents', { method: 'POST', body: formData, isFormData: true });
  },
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),
};
