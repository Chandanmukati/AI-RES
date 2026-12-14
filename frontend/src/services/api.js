const BASE_URL = 'http://localhost:8080/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const handleResponse = async (res) => {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: `HTTP error ${res.status}` }));
    throw new Error(err.message || 'Something went wrong');
  }
  // 204 No Content
  if (res.status === 204) return null;
  return res.json();
};

// ─── Auth ─────────────────────────────────────────────
export const apiLogin = (email, password) =>
  fetch(`${BASE_URL}/auth/signin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).then(handleResponse);

export const apiSignup = (name, email, password) =>
  fetch(`${BASE_URL}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  }).then(handleResponse);

// ─── Resumes ───────────────────────────────────────────
export const apiGetResumes = () =>
  fetch(`${BASE_URL}/resumes`, { headers: getAuthHeaders() }).then(handleResponse);

export const apiCreateResume = (title, content, atsScore, template) =>
  fetch(`${BASE_URL}/resumes`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ title, content, atsScore, template }),
  }).then(handleResponse);

export const apiUpdateResume = (id, title, content, atsScore, template) =>
  fetch(`${BASE_URL}/resumes/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ title, content, atsScore, template }),
  }).then(handleResponse);

export const apiDeleteResume = (id) =>
  fetch(`${BASE_URL}/resumes/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  }).then(handleResponse);

// ─── ATS ───────────────────────────────────────────────
export const apiAnalyzeAts = (resumeText, jobDescription) =>
  fetch(`${BASE_URL}/ats/analyze`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ resumeText, jobDescription }),
  }).then(handleResponse);
