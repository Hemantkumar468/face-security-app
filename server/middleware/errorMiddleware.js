const multer = require('multer');

/**
 * Handles requests to routes that do not exist.
 */
const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.status = 404;
  next(error);
};

/**
 * Central Express error-handling middleware.
 */
const errorHandler = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: err.message });
  }

  const statusCode = err.status || (res.statusCode >= 400 ? res.statusCode : 500);

  return res.status(statusCode).json({
    message: err.message || 'Server Error',
  });
};

module.exports = { notFound, errorHandler };
