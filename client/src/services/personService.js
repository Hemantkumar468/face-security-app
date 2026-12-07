import api from '../api/axios';

/**
 * Fetches all registered persons (including descriptors) from GET /api/persons.
 */
export const getPersons = async () => {
  const response = await api.get('/persons');
  return response.data;
};

/**
 * Registers a new known person via POST /api/persons.
 * payload: { name, descriptors, photo? }
 */
export const createPerson = async (payload) => {
  const response = await api.post('/persons', payload);
  return response.data;
};

/**
 * Deletes a registered person and their photo via DELETE /api/persons/:id.
 */
export const deletePerson = async (id) => {
  const response = await api.delete(`/persons/${id}`);
  return response.data;
};
