// ===== Mealzy - scheduler-ui.js =====
// Shared helpers for the FCFS / Priority scheduler views (needs boot.js for esc()).

const SCHED_KEY = "mealzy_sched_mode";
const URGENCY_LABEL = { critical: "Critical", high: "Urgent", normal: "Normal", expired: "Expired" };

function schedMode() {
  try { return localStorage.getItem(SCHED_KEY) === "fcfs" ? "fcfs" : "priority"; } catch (e) { return "priority"; }
}
function setSchedMode(mode) {
  try { localStorage.setItem(SCHED_KEY, mode === "fcfs" ? "fcfs" : "priority"); } catch (e) { /* ignore */ }
}

// FCFS | Priority toggle + "Process next" button
function schedToolbar(mode, pendingCount) {
  const hint = mode === "fcfs"
    ? "<b>Arrival Order</b> - requests are handled in the order they arrived (oldest first)."
    : "<b>Urgent First</b> - the request for food that expires soonest is handled first.";
  return `<div class="sched-bar">
    <div class="sched-seg" role="group" aria-label="Scheduling order">
      <button type="button" data-sched="priority" class="${mode === "priority" ? "active" : ""}">⏱ Urgent First</button>
      <button type="button" data-sched="fcfs" class="${mode === "fcfs" ? "active" : ""}">🕒 Arrival Order</button>
    </div>
    <div class="sched-hint">${hint}</div>
    <button type="button" class="sched-go" data-sched-next ${pendingCount ? "" : "disabled"}>▶ Process next</button>
  </div>`;
}

// Queue position chips for a pending request
function queueChips(r, mode) {
  if (r.status !== "pending" || !r.fcfsPosition) return `<span class="sched-muted">—</span>`;
  const urg = r.urgency || "normal";
  return `<span class="q-chip ${mode === "fcfs" ? "is-active" : ""}">FCFS #${r.fcfsPosition}</span>` +
    `<span class="q-chip ${mode === "priority" ? "is-active" : ""}">Priority #${r.priorityPosition}</span>` +
    `<br><span class="q-chip urg-${urg}">${URGENCY_LABEL[urg] || urg} · score ${r.priorityScore}</span>`;
}

// Wire the toolbar (event delegation on `root`). onChange() is called after a change.
function bindSchedToolbar(root, getMode, onChange) {
  root.addEventListener("click", async (e) => {
    const seg = e.target.closest("[data-sched]");
    if (seg) { setSchedMode(seg.dataset.sched); onChange(); return; }
    const next = e.target.closest("[data-sched-next]");
    if (next) {
      next.disabled = true;
      try {
        const res = await api.processNextRequest(getMode());
        showToast(`${res.message} (${esc(res.request.recipient)} · ${esc(res.request.foodName)})`, "success");
      } catch (ex) { showToast(ex.message, "error"); }
      onChange();
    }
  });
}

if (typeof window !== "undefined") {
  Object.assign(window, { schedMode, setSchedMode, schedToolbar, queueChips, bindSchedToolbar, URGENCY_LABEL });
}
