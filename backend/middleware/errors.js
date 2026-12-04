const { ApiError } = require("../utils/http");

function notFound(req, res, next) {
  next(new ApiError(404, "Route not found."));
}

function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || "Server error.";

  if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(" ");
  } else if (err.name === "CastError") {
    status = 400;
    message = "Invalid ID.";
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0];
    message = field === "email" ? "An account with this email already exists."
      : field === "phone" ? "An account with this phone number already exists."
      : "That record already exists.";
  } else if (err.type === "entity.too.large") {
    status = 413;
    message = "The upload is too large.";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid request body.";
  }

  if (status >= 500) console.error("[error]", err);
  res.status(status).json({ message });
}

module.exports = { notFound, errorHandler };
