function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.status = 404;
  next(error);
}

function errorHandler(error, _req, res, _next) {
  const status = error.status || 500;
  const message =
    status === 500 ? "Internal server error" : error.message;
  res.status(status).json({ message });
}

module.exports = { notFound, errorHandler };
