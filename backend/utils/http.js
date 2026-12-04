class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const isObjectId = (v) => /^[a-f\d]{24}$/i.test(String(v || ""));

const normalizePhone = (p) =>
  String(p || "").trim().replace(/[\s\-()]/g, "").replace(/^(\+88|88)/, "");

module.exports = { ApiError, asyncHandler, isObjectId, normalizePhone };
