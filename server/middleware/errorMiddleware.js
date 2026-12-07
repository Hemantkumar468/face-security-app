import multer from 'multer';

/**
 * Handles requests to routes that do not exist.
 * Creates a 404 error and forwards it to the central error handler.
 */
export const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.status = 404;
  next(error);
};

/**
 * Central Express error-handling middleware.
 * Formats Multer upload errors as 400 Bad Request and falls back
 * to err.status or 500 Internal Server Error for all other errors.
 */
export const errorHandler = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: err.message });
  }

  const statusCode = err.status || (res.statusCode >= 400 ? res.statusCode : 500);

  return res.status(statusCode).json({
    message: err.message || 'Server Error',
  });
};
