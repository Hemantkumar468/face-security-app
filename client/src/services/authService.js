import api from '../api/axios';

/**
 * Authenticates the admin user and returns { token, user }.
 */
export const login = async (email, password) => {
  const response = await api.post('/auth/login', { email, password });
  return response.data;
};

/**
 * Fetches the currently authenticated user using the stored JWT.
 */
export const getMe = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

/**
 * Clears the stored JWT from localStorage.
 */
export const logout = () => {
  localStorage.removeItem('token');
};
