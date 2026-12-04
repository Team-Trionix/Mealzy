const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const Message = require("../models/Message");
const { ApiError, asyncHandler } = require("../utils/http");

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { message: "Too many messages. Please try again later." },
});

router.post("/", limiter, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || "").trim();
  const email = String(b.email || "").trim();
  const message = String(b.message || "").trim();
  if (!name || !email || !message) throw new ApiError(400, "Please fill in all required fields.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Enter a valid email address.");
  await Message.create({ name, email, message, phone: String(b.phone || "").trim(), topic: String(b.topic || "").trim() });
  res.status(201).json({ message: "Message received." });
}));

module.exports = router;
