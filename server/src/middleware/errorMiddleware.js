const multer = require("multer");

function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.status = 404;
  next(error);
}

function errorHandler(error, _req, res, _next) {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "CSV file exceeds the 256 KB size limit" });
    }
    if (error.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({ message: "Only one CSV file may be uploaded" });
    }
    return res.status(400).json({ message: "CSV upload is invalid" });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: "Validation failed" });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: "Duplicate resource" });
  }

  const status = error.status || 500;
  const message = status === 500 ? "Internal server error" : error.message;
  return res.status(status).json({ message });
}

module.exports = { notFound, errorHandler };
