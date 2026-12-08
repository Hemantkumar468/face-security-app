/**
 * Resolves a stored image path (S3 presigned HTTPS URL or relative /uploads/... path)
 * without hardcoding localhost in frontend components.
 */
export const resolveMediaUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  const apiUrl = import.meta.env.VITE_API_URL || '';
  const origin = apiUrl.startsWith('http') ? apiUrl.replace(/\/api\/?$/, '') : '';
  return `${origin}${path}`;
};
