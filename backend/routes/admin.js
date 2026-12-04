const router = require("express").Router();
const User = require("../models/User");
const Food = require("../models/Food");
const Request = require("../models/Request");
const Message = require("../models/Message");
const env = require("../config/env");
const { protect, requireRole } = require("../middleware/auth");
const { ApiError, asyncHandler, isObjectId } = require("../utils/http");
const { foodJSON, idOf } = require("../utils/serialize");

router.use(protect, requireRole("admin"));

router.get("/users", asyncHandler(async (req, res) => {
  const users = await User.find({ role: { $ne: "admin" } }).sort({ createdAt: -1 });
  res.json(users.map((u) => u.toJSON()));
}));

router.patch("/users/:id/verify", asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, "User not found.");
  const u = await User.findById(req.params.id);
  if (!u) throw new ApiError(404, "User not found.");
  u.verified = !!req.body.verified;
  await u.save();
  res.json(u.toJSON());
}));

router.get("/foods", asyncHandler(async (req, res) => {
  const foods = await Food.find().sort({ createdAt: -1 }).populate("owner", "orgName verified phone");
  res.json(foods.map(foodJSON));
}));

router.patch("/foods/:id/suspend", asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, "Listing not found.");
  const f = await Food.findByIdAndUpdate(req.params.id, { suspended: !!req.body.suspended }, { new: true });
  if (!f) throw new ApiError(404, "Listing not found.");
  res.json(f.toJSON());
}));

router.delete("/foods/:id", asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, "Listing not found.");
  const f = await Food.findById(req.params.id);
  if (!f) throw new ApiError(404, "Listing not found.");
  await Request.updateMany(
    { food: f._id, status: { $in: Request.ACTIVE } },
    { $set: { status: "rejected", note: "[Listing removed by admin]" } }
  );
  await f.deleteOne();
  res.json({ message: "Listing removed." });
}));

router.get("/requests", asyncHandler(async (req, res) => {
  const list = await Request.find().sort({ createdAt: -1 })
    .populate("recipient", "orgName verified").populate("donor", "orgName verified");
  const counts = {};
  const key = (r) => `${idOf(r.recipient)}_${idOf(r.food)}`;
  list.forEach((r) => { counts[key(r)] = (counts[key(r)] || 0) + 1; });
  res.json(list.map((r) => ({
    id: idOf(r), _id: idOf(r),
    recipient: r.recipient && r.recipient.orgName ? r.recipient.orgName : "Recipient",
    recipientVerified: !!(r.recipient && r.recipient.verified),
    donor: r.donor && r.donor.orgName ? r.donor.orgName : "Donor",
    donorVerified: !!(r.donor && r.donor.verified),
    foodName: r.foodName,
    quantity: r.quantity,
    status: r.status,
    createdAt: r.createdAt,
    duplicate: counts[key(r)] > 1,
  })));
}));

router.post("/requests/:id/cancel", asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, "Request not found.");
  const r = await Request.findById(req.params.id);
  if (!r) throw new ApiError(404, "Request not found.");
  if (Request.ACTIVE.includes(r.status)) {
    await Food.updateOne({ _id: r.food }, { $inc: { quantity: r.quantity } });
  }
  r.status = "rejected";
  r.note = (r.note ? r.note + " " : "") + "[Cancelled by admin]";
  await r.save();
  res.json({ message: "Request cancelled." });
}));

const dayKey = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: env.timezone }).format(d); // YYYY-MM-DD

router.get("/stats", asyncHandler(async (req, res) => {
  const now = new Date();
  const [collected, orgs, unverified, activeListings, suspended, allReqs] = await Promise.all([
    Request.find({ status: "collected" }).select("quantity collectedAt"),
    User.countDocuments({ role: { $ne: "admin" } }),
    User.countDocuments({ role: { $ne: "admin" }, verified: false }),
    Food.countDocuments({ suspended: { $ne: true }, status: "active", deadline: { $gt: now } }),
    Food.countDocuments({ suspended: true }),
    Request.find().select("recipient food"),
  ]);

  const seen = new Set();
  let duplicates = 0;
  allReqs.forEach((r) => {
    const k = `${idOf(r.recipient)}_${idOf(r.food)}`;
    if (seen.has(k)) duplicates++; else seen.add(k);
  });

  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const k = dayKey(d);
    last7.push({
      label: new Intl.DateTimeFormat("en-US", { timeZone: env.timezone, weekday: "short" }).format(d),
      meals: collected.filter((r) => r.collectedAt && dayKey(r.collectedAt) === k)
        .reduce((s, r) => s + (r.quantity || 0), 0),
    });
  }

  res.json({
    totalDonations: collected.length,
    mealsSaved: collected.reduce((s, r) => s + (r.quantity || 0), 0),
    orgs, unverified, activeListings, suspended,
    duplicates,
    last7,
  });
}));

router.get("/report", asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const range = {};
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) range.$gte = new Date(`${from}T00:00:00${env.utcOffset}`);
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) range.$lte = new Date(`${to}T23:59:59${env.utcOffset}`);
  const filter = { status: "collected", collectedAt: { $ne: null, ...range } };

  const list = await Request.find(filter).sort({ collectedAt: -1 })
    .populate("food", "type").populate("recipient", "orgName").populate("donor", "orgName");
  res.json(list.map((r) => ({
    id: idOf(r),
    collectedAt: r.collectedAt,
    foodName: r.foodName,
    foodType: r.food && r.food.type ? r.food.type : "Meal",
    donor: r.donor && r.donor.orgName ? r.donor.orgName : "Donor",
    recipient: r.recipient && r.recipient.orgName ? r.recipient.orgName : "Recipient",
    quantity: r.quantity,
  })));
}));

const scheduler = require("../services/scheduler");
const expiry = require("../services/expiry");
const mutex = require("../utils/mutex");
const SchedulingRecord = require("../models/SchedulingRecord");

router.get("/os-metrics", asyncHandler(async (req, res) => {
  const queues = await scheduler.pendingQueues();
  await Request.populate(queues.rows.map((x) => x.r), [
    { path: "recipient", select: "orgName verified" },
    { path: "donor", select: "orgName" },
  ]);
  const row = (x, position) => ({
    id: idOf(x.r),
    position,
    fcfsPosition: x.fcfsPosition,
    priorityPosition: x.priorityPosition,
    recipient: x.r.recipient && x.r.recipient.orgName ? x.r.recipient.orgName : "Recipient",
    donor: x.r.donor && x.r.donor.orgName ? x.r.donor.orgName : "Donor",
    foodName: x.r.foodName,
    quantity: x.r.quantity,
    status: x.r.status,
    arrivalTime: x.r.createdAt,
    deadline: x.deadline,
    priorityScore: x.score,
    urgency: x.urgency,
  });

  const [totalRequests, reservations, conflicts, syncTests, expiredListings, autoDeclined, recent] = await Promise.all([
    Request.countDocuments(),
    SchedulingRecord.countDocuments({ event: "RESERVED" }),
    SchedulingRecord.countDocuments({ event: "CONFLICT" }),
    SchedulingRecord.countDocuments({ event: "SYNC_TEST" }),
    Food.countDocuments({ expired: true }),
    Request.countDocuments({ note: /Auto-declined/ }),
    SchedulingRecord.find().sort({ createdAt: -1 }).limit(25),
  ]);

  res.json({
    algorithmInfo: {
      fcfs: "FCFS: pending requests are served in arrival order (oldest first).",
      priority: "Priority: the request for food that expires soonest is served first (score = 10000 / minutes left). Ties fall back to FCFS.",
      synchronization: "Synchronization: each listing has a mutex (lock) and portions are taken with ONE atomic MongoDB test-and-decrement, so two recipients can never reserve the same last portion.",
    },
    activeLocks: mutex.info().locksHeld,
    lock: mutex.info(),
    totalRequestsInSystem: totalRequests,
    pendingCount: queues.rows.length,
    fcfsQueue: queues.fcfs.map((x, i) => row(x, i + 1)),
    priorityQueue: queues.priority.map((x, i) => row(x, i + 1)),
    reorderedCount: queues.rows.filter((x) => x.fcfsPosition !== x.priorityPosition).length,
    stats: { reservations, conflictsPrevented: conflicts, syncTests, expiredListings, autoDeclined },
    expiryJob: expiry.jobInfo(),
    recent: recent.map((m) => m.toJSON()),
  });
}));

router.get("/scheduling-records", asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
  const filter = req.query.event ? { event: String(req.query.event).toUpperCase() } : {};
  const list = await SchedulingRecord.find(filter).sort({ createdAt: -1 }).limit(limit);
  res.json(list.map((m) => m.toJSON()));
}));

router.post("/jobs/expiry/run", asyncHandler(async (req, res) => {
  res.json(await expiry.runExpiryJob("manual"));
}));

router.post("/sync-demo", asyncHandler(async (req, res) => {
  const attempts = Math.min(Math.max(parseInt(req.body.attempts, 10) || 20, 2), 100);
  const stock = Math.min(Math.max(parseInt(req.body.stock, 10) || 5, 1), 50);
  const demo = await Food.create({
    name: "[sync demo]", quantity: stock, total: stock, location: "demo", owner: req.user._id,
    deadline: new Date(Date.now() + 3600000), suspended: true,
  });
  try {
    const results = await Promise.all(Array.from({ length: attempts }, () =>
      mutex.run(demo._id, () => Food.updateOne({ _id: demo._id, quantity: { $gte: 1 } }, { $inc: { quantity: -1 } }))));
    const granted = results.filter((r) => r.modifiedCount === 1).length;
    const left = (await Food.findById(demo._id)).quantity;
    const lock = mutex.info();
    const out = {
      lock: { acquired: lock.acquired, peakWaiting: lock.peakWaiting },
      attempts, stock, granted, denied: attempts - granted, stockLeft: left,
      correct: granted === Math.min(attempts, stock) && left === Math.max(stock - attempts, 0),
    };
    await scheduler.log("SYNC_TEST", {
      algorithm: "SYSTEM", quantity: attempts,
      detail: `${attempts} simultaneous attempts on ${stock} portions: ${granted} granted, ${out.denied} denied, ${left} left - ${out.correct ? "no overselling" : "PROBLEM"}`,
    });
    res.json(out);
  } finally {
    await demo.deleteOne();
  }
}));

router.get("/messages", asyncHandler(async (req, res) => {
  const list = await Message.find().sort({ createdAt: -1 }).limit(500);
  res.json(list.map((m) => m.toJSON()));
}));

module.exports = router;
