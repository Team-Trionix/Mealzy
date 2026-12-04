const mongoose = require("mongoose");
const env = require("../config/env");
const User = require("../models/User");
const { normalizePhone } = require("../utils/http");

(async () => {
  const args = process.argv.slice(2);
  const remove = args.includes("--remove");
  const id = (args.find((a) => !a.startsWith("--")) || "").trim().toLowerCase();
  if (!id) {
    console.log("Usage: npm run make-admin -- <email or phone> [--remove]");
    process.exit(1);
  }
  await mongoose.connect(env.mongoUri);
  const user = await User.findOne({ $or: [{ email: id }, { phone: normalizePhone(id) }] });
  if (!user) {
    console.log("No user found for:", id);
  } else if (remove) {
    user.role = "donor";
    await user.save();
    console.log(`${user.email} is no longer an admin (role = donor).`);
  } else {
    user.role = "admin";
    user.verified = true;
    await user.save();
    console.log(`${user.email} is now an ADMIN. Sign in again to open the admin dashboard.`);
  }
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
