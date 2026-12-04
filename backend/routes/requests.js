const router = require("express").Router();
const Food = require("../models/Food");
const Request = require("../models/Request");
const { protect, requireRole } = require("../middleware/auth");
const { ApiError, asyncHandler, isObjectId } = require("../utils/http");
const { recipientView, donorView, idOf } = require("../utils/serialize");
const scheduler = require("../services/scheduler");
const mutex = require("../utils/mutex");

router.use(protect);

const FOOD_FIELDS = "name icon image type location deadline instructions";

async function loadRequest(id) {
  if (!isObjectId(id)) throw new ApiError(404, "Request not found.");
  const r = await Request.findById(id);
  if (!r) throw new ApiError(404, "Request not found.");
  return r;
}

async function restorePortions(r) {
  if (Request.ACTIVE.includes(r.status)) {
    await Food.updateOne({ _id: r.food }, { $inc: { quantity: r.quantity } });
  }
}

router.post("/", requireRole("recipient"), asyncHandler(async (req, res) => {
  const { foodId, note } = req.body || {};
  const qty = Math.floor(Number(req.body.quantity));
  if (!isObjectId(foodId) || !qty || qty < 1) throw new ApiError(400, "Food ID and a valid quantity are required.");

  const food = await Food.findById(foodId);
  if (!food) throw new ApiError(404, "Food listing not found.");
  if (food.suspended || food.status === "unavailable" || food.expired || food.deadline <= new Date()) {
    throw new ApiError(400, "This listing is no longer available.");
  }


  const taken = await mutex.run(food._id, () => Food.updateOne(
    { _id: food._id, suspended: { $ne: true }, status: "active", expired: { $ne: true }, deadline: { $gt: new Date() }, quantity: { $gte: qty } },
    { $inc: { quantity: -qty } }
  ));
  if (taken.modifiedCount !== 1) {
    const fresh = await Food.findById(food._id);
    const short = fresh && fresh.quantity > 0 && fresh.quantity < qty;
    await scheduler.log("CONFLICT", {
      food, recipient: req.user._id, quantity: qty, algorithm: "SYSTEM",
      detail: short
        ? `Reservation refused: wanted ${qty}, only ${fresh.quantity} left (race prevented)`
        : "Reservation refused: listing sold out or closed (race prevented)",
    });
    throw new ApiError(400, short ? `Only ${fresh.quantity} portion(s) available.` : "This listing is no longer available.");
  }

  let r;
  try {
    r = await Request.create({
      food: food._id,
      foodName: food.name,
      quantity: qty,
      note: String(note || "").trim().slice(0, 600),
      recipient: req.user._id,
      donor: food.owner,
      priority: scheduler.priorityScore(food.deadline),
    });
  } catch (e) {
    await Food.updateOne({ _id: food._id }, { $inc: { quantity: qty } }); // roll back
    throw e;
  }

  await scheduler.log("RESERVED", { request: r, algorithm: "SYSTEM", detail: `Reserved ${qty} portion(s) atomically` });
  const { rows } = await scheduler.pendingQueues({ donor: food.owner });
  const mine = rows.find((x) => idOf(x.r) === idOf(r));
  await scheduler.log("ENQUEUED", {
    request: r, algorithm: "SYSTEM",
    priorityScore: mine ? mine.score : r.priority,
    fcfsPosition: mine ? mine.fcfsPosition : undefined,
    priorityPosition: mine ? mine.priorityPosition : undefined,
    detail: mine ? `Queue position: FCFS #${mine.fcfsPosition}, Priority #${mine.priorityPosition} of ${rows.length}` : "Queued",
  });

  res.status(201).json({ ...r.toJSON(), foodId: idOf(r.food) });
}));

router.get("/mine", asyncHandler(async (req, res) => {
  const list = await Request.find({ recipient: req.user._id })
    .sort({ createdAt: -1 })
    .populate("food", FOOD_FIELDS)
    .populate("donor", "orgName verified");
  res.json(list.map(recipientView));
}));

router.get("/donor", asyncHandler(async (req, res) => {
  const mode = req.query.mode === "fcfs" ? "fcfs" : "priority";
  const list = await Request.find({ donor: req.user._id })
    .populate("food", FOOD_FIELDS)
    .populate("recipient", "orgName verified");

  const queues = scheduler.buildQueues(list.filter((r) => r.status === "pending"));
  const qById = new Map(queues.rows.map((x) => [idOf(x.r), x]));
  const views = list.map((r) => donorView(r, qById.get(idOf(r))));

  const posKey = mode === "fcfs" ? "fcfsPosition" : "priorityPosition";
  views.sort((a, b) => {
    const ap = a.status === "pending", bp = b.status === "pending";
    if (ap !== bp) return ap ? -1 : 1;
    if (ap) return a[posKey] - b[posKey];
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
  res.json(views);
}));

router.post("/schedule/next", requireRole("donor"), asyncHandler(async (req, res) => {
  const mode = req.body.mode === "fcfs" ? "fcfs" : "priority";
  const queues = await scheduler.pendingQueues({ donor: req.user._id });
  const order = (mode === "fcfs" ? queues.fcfs : queues.priority)
    .filter((x) => x.deadline && new Date(x.deadline) > new Date());
  if (!order.length) throw new ApiError(400, "No requests are waiting.");

  for (const head of order) {
    const done = await Request.updateOne({ _id: head.r._id, status: "pending" }, { $set: { status: "approved" } });
    if (done.modifiedCount !== 1) continue;
    const label = mode === "fcfs" ? "FCFS" : "PRIORITY";
    await scheduler.log("DISPATCHED", {
      request: head.r, algorithm: label,
      priorityScore: head.score, fcfsPosition: head.fcfsPosition, priorityPosition: head.priorityPosition,
      detail: `${label} scheduler approved the head of the queue (FCFS #${head.fcfsPosition}, Priority #${head.priorityPosition}, score ${head.score})`,
    });
    const fresh = await Request.findById(head.r._id).populate("food", FOOD_FIELDS).populate("recipient", "orgName verified");
    return res.json({
      message: `${label} scheduler approved the next request.`,
      mode,
      remaining: order.length - 1,
      request: donorView(fresh, { ...head, fcfsPosition: head.fcfsPosition, priorityPosition: head.priorityPosition }),
    });
  }
  throw new ApiError(409, "The queue changed. Please try again.");
}));

router.patch("/:id/status", asyncHandler(async (req, res) => {
  const status = String(req.body.status || "");
  if (!["pending", "approved", "ready", "collected", "rejected"].includes(status)) throw new ApiError(400, "Invalid status.");
  const r = await loadRequest(req.params.id);
  if (String(r.donor) !== String(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "Only the donor of this listing can update this request.");
  }
  if (["collected", "rejected"].includes(r.status)) throw new ApiError(400, "This request is already closed.");

  if (status === "rejected") await restorePortions(r);
  if (status === "collected") r.collectedAt = new Date();
  r.status = status;
  await r.save();
  const ev = { approved: "APPROVED", rejected: "REJECTED", collected: "COLLECTED" }[status];
  if (ev) await scheduler.log(ev, { request: r, algorithm: "MANUAL", detail: `Donor set status to ${status}` });
  res.json({ message: "Status updated.", status: r.status });
}));

router.post("/:id/cancel", asyncHandler(async (req, res) => {
  const r = await loadRequest(req.params.id);
  if (String(r.recipient) !== String(req.user._id)) throw new ApiError(403, "You can only cancel your own requests.");
  if (!Request.ACTIVE.includes(r.status)) throw new ApiError(400, "This request can no longer be cancelled.");
  await restorePortions(r);
  r.status = "rejected";
  r.note = (r.note ? r.note + " " : "") + "[Cancelled by recipient]";
  await r.save();
  await scheduler.log("CANCELLED", { request: r, algorithm: "MANUAL", detail: "Cancelled by the recipient; portions returned to stock" });
  res.json({ message: "Request cancelled." });
}));

router.post("/:id/collect", asyncHandler(async (req, res) => {
  const r = await loadRequest(req.params.id);
  if (String(r.recipient) !== String(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "Only the recipient can confirm collection.");
  }
  if (!["approved", "ready"].includes(r.status)) throw new ApiError(400, "Only an approved request can be marked as collected.");
  r.status = "collected";
  r.collectedAt = new Date();
  await r.save();
  await scheduler.log("COLLECTED", { request: r, algorithm: "MANUAL", detail: "Recipient confirmed collection" });
  res.json({ message: "Marked as collected." });
}));

module.exports = router;
