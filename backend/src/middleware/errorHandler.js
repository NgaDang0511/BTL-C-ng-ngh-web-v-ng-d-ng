const logger = require('../utils/logger');

const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.status = 404;
  next(error);
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.status || err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // SQL Server errors
  if (err.number) {
    if (err.number === 2627 || err.number === 2601) {
      statusCode = 409;
      message = 'Record already exists (duplicate key)';
    } else if (err.number === 547) {
      statusCode = 409;
      message = 'Cannot delete/update: foreign key constraint';
    }
  }

  // Validation error
  if (err.name === 'ValidationError') {
    statusCode = 422;
  }

  if (statusCode >= 500) {
    logger.error({
      message: err.message,
      stack: err.stack,
      url: req.originalUrl,
      method: req.method,
      body: req.body,
      user: req.user?.id,
    });
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = { notFound, errorHandler };
