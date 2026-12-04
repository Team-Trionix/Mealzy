const Request = require("../models/Request");
const SchedulingRecord = require("../models/SchedulingRecord");
const { idOf } = require("../utils/serialize");

function priorityScore(deadline, now = Date.now()) {
  const ms = new Date(deadline).getTime() - now;
  if (!(ms > 0)) return 9999;
  const minutes = Math.max(ms / 60000, 1);
  return Math.min(9999, Math.round(10000 / minutes));
}

function urgency(deadline, now = Date.now()) {
  const h = (new Date(deadline).getTime() - now) / 3600000;
  if (h <= 0) return "expired";
  if (h < 2) return "critical";
  if (h < 6) return "high";
  return "normal";
}

const byArrival = (a, b) => new Date(a.createdAt) - new Date(b.createdAt) || String(a._id).localeCompare(String(b._id));

function buildQueues(pending) {
  const now = Date.now();
  const rows = pending.map((r) => {
    const deadline = r.food && r.food.deadline ? r.food.deadline : null;
    return {
      r,
      deadline,
      score: deadline ? priorityScore(deadline, now) : 0,
      urgency: deadline ? urgency(deadline, now) : "normal",
    };
  });
  const fcfs = [...rows].sort((a, b) => byArrival(a.r, b.r));
  fcfs.forEach((x, i) => { x.fcfsPosition = i + 1; });
  const pri = [...rows].sort((a, b) => b.score - a.score || byArrival(a.r, b.r));
  pri.forEach((x, i) => { x.priorityPosition = i + 1; });
  return { rows: fcfs, fcfs, priority: pri };
}

async function pendingQueues(filter = {}) {
  const pending = await Request.find({ status: "pending", ...filter }).populate("food", "deadline name");
  return buildQueues(pending);
}

async function log(event, fields = {}) {
  try {
    const r = fields.request;
    const doc = {
      event,
      algorithm: fields.algorithm || "SYSTEM",
      detail: fields.detail || "",
      priorityScore: fields.priorityScore,
      fcfsPosition: fields.fcfsPosition,
      priorityPosition: fields.priorityPosition,
    };
    if (r) {
      doc.request = r._id;
      doc.food = r.food && r.food._id ? r.food._id : r.food;
      doc.recipient = r.recipient && r.recipient._id ? r.recipient._id : r.recipient;
      doc.donor = r.donor && r.donor._id ? r.donor._id : r.donor;
      doc.foodName = r.foodName;
      doc.quantity = r.quantity;
    }
    if (fields.food) { doc.food = fields.food._id; doc.foodName = fields.food.name; doc.donor = fields.food.owner; }
    if (fields.recipient) doc.recipient = fields.recipient;
    if (fields.quantity !== undefined) doc.quantity = fields.quantity;
    await SchedulingRecord.create(doc);
  } catch (e) {
    console.error("[scheduler] could not write scheduling record:", e.message);
  }
}

module.exports = { priorityScore, urgency, buildQueues, pendingQueues, log, byArrival, idOf };
