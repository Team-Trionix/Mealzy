const jwt = require("jsonwebtoken");
const env = require("../config/env");
const User = require("../models/User");
const { ApiError, asyncHandler } = require("../utils/http");

const signToken = (user) =>
  jwt.sign({ id: String(user._id) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new ApiError(401, "Please sign in first.");

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (e) {
    throw new ApiError(401, "Your session has expired. Please sign in again.");
  }
  const user = await User.findById(payload.id);
  if (!user) throw new ApiError(401, "This account no longer exists.");
  req.user = user;
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, "You do not have permission to do that."));
  }
  next();
};

module.exports = { signToken, protect, requireRole };
