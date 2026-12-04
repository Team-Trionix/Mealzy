const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const User = require("../models/User");
const { signToken, protect } = require("../middleware/auth");
const { ApiError, asyncHandler, normalizePhone } = require("../utils/http");

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again in a few minutes." },
});

const session = (user) => ({ ...user.toJSON(), token: signToken(user) });

router.post("/register", limiter, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const role = String(b.role || "");
  if (!["donor", "recipient"].includes(role)) throw new ApiError(400, "Please choose Donor or Recipient.");

  const orgName = String(b.orgName || "").trim();
  const orgType = String(b.orgType || "").trim();
  const phone = normalizePhone(b.phone);
  const email = String(b.email || "").trim().toLowerCase();
  const address = String(b.address || "").trim();
  const password = String(b.password || "");

  if (orgName.length < 3) throw new ApiError(400, "Name must be at least 3 characters.");
  if (!orgType) throw new ApiError(400, "Please choose an organization type.");
  if (!/^01[3-9]\d{8}$/.test(phone)) throw new ApiError(400, "Enter a valid 11-digit Bangladeshi number.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Enter a valid email address.");
  if (address.length < 3) throw new ApiError(400, "Please enter a valid address.");
  if (password.length < 8 || password.length > 64) throw new ApiError(400, "Password must be at least 8 characters.");

  if (await User.exists({ phone })) throw new ApiError(409, "An account with this phone number already exists.");
  if (await User.exists({ email })) throw new ApiError(409, "An account with this email already exists.");

  const user = await User.create({
    orgName, orgType, role, phone, email, address, password,
    regNo: String(b.regNo || "").trim(),
    about: String(b.about || "").trim().slice(0, 1000),
    verified: false,
  });
  res.status(201).json(session(user));
}));

router.post("/login", limiter, asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier ?? req.body.phone ?? req.body.email ?? "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!identifier || !password) throw new ApiError(400, "Phone/Email and password are required.");

  const phone = normalizePhone(identifier);
  const user = await User.findOne({ $or: [{ email: identifier }, { phone }] }).select("+password");
  if (!user || !(await user.checkPassword(password))) {
    throw new ApiError(401, "Incorrect phone/email or password.");
  }
  user.lastLoginAt = new Date();
  await user.save();
  res.json(session(user));
}));

router.get("/me", protect, (req, res) => res.json(req.user.toJSON()));

module.exports = router;
