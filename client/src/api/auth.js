import http from './http.js';

export async function registerUser({ name, email, password }) {
  const { data } = await http.post('/api/auth/register', { name, email, password });
  return data;
}

export async function loginUser({ email, password }) {
  const { data } = await http.post('/api/auth/login', { email, password });
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await http.get('/api/auth/me');
  return data;
}
