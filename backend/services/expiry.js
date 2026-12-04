const Food = require("../models/Food");
const Request = require("../models/Request");
const SchedulingRecord = require("../models/SchedulingRecord");
const scheduler = require("./scheduler");

const state = { running: false, intervalSec: 0, lastRun: null, lastResult: null, runs: 0, timer: null };

async function runExpiryJob(trigger = "timer") {
  const started = new Date();
  const due = await Food.find({ expired: { $ne: true }, deadline: { $lte: started } });
  let declined = 0;

  for (const food of due) {
    const pending = await Request.find({ food: food._id, status: "pending" });
    for (const r of pending) {
      r.status = "rejected";
      r.note = (r.note ? r.note + " " : "") + "[Auto-declined: pickup deadline passed]";
      await r.save();
      declined++;
      await scheduler.log("EXPIRED", { request: r, algorithm: "SYSTEM", detail: "Request auto-declined by the expiry job" });
    }
    food.expired = true;
    food.expiredAt = started;
    food.status = "unavailable";
    await food.save();
    await scheduler.log("EXPIRED", { food, algorithm: "SYSTEM", detail: `Listing closed: pickup deadline passed (${food.quantity} portion(s) left)` });
  }

  const result = { trigger, at: started.toISOString(), listingsExpired: due.length, requestsDeclined: declined };
  state.lastRun = started;
  state.lastResult = result;
  state.runs += 1;
  if (due.length || trigger === "manual") {
    await SchedulingRecord.create({
      event: "EXPIRY_RUN", algorithm: "SYSTEM",
      detail: `${trigger} run: ${due.length} listing(s) closed, ${declined} request(s) auto-declined`,
    });
  }
  return result;
}

function startExpiryJob(intervalSec = 60) {
  state.intervalSec = intervalSec;
  const tick = () => runExpiryJob("timer").catch((e) => console.error("[expiry] job failed:", e.message));
  tick();
  state.timer = setInterval(tick, intervalSec * 1000);
  if (state.timer.unref) state.timer.unref();
  console.log(`[expiry] background job started (every ${intervalSec}s)`);
}

const jobInfo = () => ({
  intervalSec: state.intervalSec,
  runs: state.runs,
  lastRun: state.lastRun,
  nextRun: state.lastRun && state.intervalSec ? new Date(state.lastRun.getTime() + state.intervalSec * 1000) : null,
  lastResult: state.lastResult,
});

module.exports = { runExpiryJob, startExpiryJob, jobInfo };
