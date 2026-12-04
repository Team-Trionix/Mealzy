const mongoose = require("mongoose");
const env = require("../config/env");
const User = require("../models/User");

(async () => {
  await mongoose.connect(env.mongoUri);
  const users = await User.find().sort({ createdAt: 1 }).select("orgName email phone role verified");
  console.table(users.map((u) => ({ name: u.orgName, email: u.email, phone: u.phone, role: u.role, verified: u.verified })));
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
