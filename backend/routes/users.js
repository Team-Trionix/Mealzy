const router = require("express").Router();
const User = require("../models/User");
const Food = require("../models/Food");
const { protect } = require("../middleware/auth");
const { ApiError, asyncHandler, normalizePhone } = require("../utils/http");

router.use(protect);

router.get("/me", (req, res) => res.json(req.user.toJSON()));

router.put("/me", asyncHandler(async (req, res) => {
  const b = req.body || {};
  const u = req.user;

  if (b.orgName !== undefined) {
    const v = String(b.orgName).trim();
    if (v.length < 3) throw new ApiError(400, "Name must be at least 3 characters.");
    u.orgName = v;
  }
  if (b.orgType !== undefined && String(b.orgType).trim()) u.orgType = String(b.orgType).trim();
  if (b.address !== undefined) {
    const v = String(b.address).trim();
    if (v.length < 3) throw new ApiError(400, "Please enter a valid address.");
    u.address = v;
  }
  if (b.about !== undefined) u.about = String(b.about).trim().slice(0, 1000);
  if (b.regNo !== undefined) u.regNo = String(b.regNo).trim();

  if (b.phone !== undefined) {
    const phone = normalizePhone(b.phone);
    if (!/^01[3-9]\d{8}$/.test(phone)) throw new ApiError(400, "Enter a valid 11-digit Bangladeshi number.");
    if (phone !== u.phone && (await User.exists({ phone, _id: { $ne: u._id } }))) {
      throw new ApiError(409, "An account with this phone number already exists.");
    }
    u.phone = phone;
  }
  if (b.email !== undefined && String(b.email).trim()) {
    const email = String(b.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Enter a valid email address.");
    if (email !== u.email && (await User.exists({ email, _id: { $ne: u._id } }))) {
      throw new ApiError(409, "An account with this email already exists.");
    }
    u.email = email;
  }

  await u.save();
  res.json(u.toJSON());
}));

module.exports = router;
