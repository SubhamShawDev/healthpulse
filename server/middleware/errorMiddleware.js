// Runs when no route matched the request URL
function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Central error handler: every controller calls next(error) and ends up here.
// It turns technical errors into clear messages for the user.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Invalid MongoDB id, e.g. /api/admin/users/abc
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'The requested record id is not valid.' });
  }

  // Unique index violation - the only unique field we have is the email address
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists.',
      errors: { email: 'An account with this email already exists.' },
    });
  }

  // Mongoose schema validation failed
  if (err.name === 'ValidationError') {
    const errors = {};
    Object.keys(err.errors).forEach((field) => {
      errors[field] = err.errors[field].message;
    });
    return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
  }

  // Body was not valid JSON
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'The request data is not valid JSON.' });
  }

  console.error(err);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.statusCode ? err.message : 'Something went wrong on the server. Please try again later.',
  });
}

module.exports = { notFound, errorHandler };
