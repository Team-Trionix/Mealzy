require("dotenv").config();

const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/mealzy",
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientOrigins: (process.env.CLIENT_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean),
  expiryJobSec: Number(process.env.EXPIRY_JOB_INTERVAL_SEC) || 60,
  timezone: process.env.APP_TIMEZONE || "Asia/Dhaka",
  utcOffset: process.env.APP_UTC_OFFSET || "+06:00",
  frontendDir: process.env.FRONTEND_DIR || require("path").join(__dirname, "..", "..", "frontend"),
};

if (!env.jwtSecret || env.jwtSecret.length < 16) {
  console.error("\n[config] JWT_SECRET is missing or too short. Copy .env.example to .env and set JWT_SECRET.\n");
  process.exit(1);
}

module.exports = env;
