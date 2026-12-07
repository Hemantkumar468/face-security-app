import api from '../api/axios';

/**
 * Uploads a stranger snapshot Blob to POST /api/alerts.
 */
export const createAlert = async (blob, message) => {
  const formData = new FormData();
  formData.append('snapshot', blob, 'stranger.jpg');
  if (message) {
    formData.append('message', message);
  }

  const response = await api.post('/alerts', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

/**
 * Fetches saved security alerts (newest first).
 */
export const getAlerts = async (limit = 50) => {
  const response = await api.get('/alerts', {
    params: { limit },
  });
  return response.data;
};

/**
 * Fetches a single stranger alert by ID from GET /api/alerts/:id.
 */
export const getAlertById = async (id) => {
  const response = await api.get(`/alerts/${id}`);
  return response.data;
};

/**
 * Triggers POST /api/alerts/test-notification to verify WhatsApp setup.
 */
export const sendTestNotification = async () => {
  const response = await api.post('/alerts/test-notification');
  return response.data;
};

/**
 * Deletes an alert record and its snapshot file by ID.
 */
export const deleteAlert = async (id) => {
  const response = await api.delete(`/alerts/${id}`);
  return response.data;
};
