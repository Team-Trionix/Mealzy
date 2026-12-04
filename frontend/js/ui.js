// ===== Mealzy - ui.js =====
// Shared UI helpers, formatting, toast notifications, and confirmation modals.

// HTML escape
function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Generate avatar initials div
function avatar(name, size = 40) {
  const str = String(name ?? "?");
  const words = str.trim().split(/\s+/);
  const initials = words.length >= 2
    ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
    : str.slice(0, 2).toUpperCase();
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  const avatarColors = [
    ["#e2ede6","#1f4a2e"], ["#fdf3dc","#7a4800"], ["#dcf5eb","#0d5438"],
    ["#e3eef9","#1a4878"], ["#fbe9e3","#8a2010"], ["#f3e8ff","#5b1a7a"],
  ];
  const [bg, fg] = avatarColors[Math.abs(hash) % avatarColors.length];
  return `<span class="avatar" style="width:${size}px;height:${size}px;background:${bg};color:${fg};font-size:${Math.round(size * 0.36)}px">${initials}</span>`;
}

// Verified checkmark badge
function verifiedMark() {
  return `<span class="verified" title="Verified organization" aria-label="Verified"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></span>`;
}

// Date helpers
function hoursFromNow(h) {
  return new Date(Date.now() + h * 3600000).toISOString();
}

function toLocalInput(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function clock(deadline, extraCls = "") {
  const ms = new Date(deadline) - Date.now();
  const cls = extraCls ? `clock ${extraCls}` : "clock";
  if (ms <= 0) return `<span class="${cls} urgent">Closed</span>`;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return `<span class="${cls}">${d}d ${h % 24}h</span>`;
  }
  const urgent = h < 2;
  return `<span class="${cls}${urgent ? " urgent" : ""}">${h}h ${m}m</span>`;
}

function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

// Toast feedback
let _toastTimer;
function showToast(msg, type = "") {
  let el = document.getElementById("_toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "_toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = "toast show" + (type ? " " + type : "");
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

// Confirm dialog
function confirmBox({ title = "Are you sure?", message = "", confirmText = "Confirm", danger = false } = {}) {
  return new Promise((resolve) => {
    const back = document.createElement("div");
    back.className = "modal-back";
    back.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="_cdTitle">
        <h3 id="_cdTitle">${esc(title)}</h3>
        ${message ? `<p style="color:var(--ink-2);font-size:.93rem;margin-top:6px">${esc(message)}</p>` : ""}
        <div class="modal-actions">
          <button class="btn btn-ghost" id="_cdCancel">Cancel</button>
          <button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="_cdOk">${esc(confirmText)}</button>
        </div>
      </div>`;
    document.body.appendChild(back);
    const close = (val) => { back.remove(); resolve(val); };
    document.getElementById("_cdOk").onclick     = () => close(true);
    document.getElementById("_cdCancel").onclick = () => close(false);
    back.addEventListener("click", (e) => { if (e.target === back) close(false); });
    document.getElementById("_cdOk").focus();
  });
}

// Fullscreen image preview modal
function showImage(src) {
  if (!src) return;
  const back = document.createElement("div");
  back.className = "modal-back zoom";
  back.innerHTML = `<img src="${esc(src)}" alt="Preview" />`;
  back.onclick = () => back.remove();
  document.body.appendChild(back);
}

// Empty state helper
function emptyState(_iconName, title, message, extra = "") {
  return `<div class="empty">
    <div class="empty-ic"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></div>
    <h3>${esc(title)}</h3>
    <p>${esc(message)}</p>
    ${extra}
  </div>`;
}

// Live polling: runs fn now, then again every 15 seconds
function live(fn, intervalMs = 15000) {
  fn();
  return setInterval(fn, intervalMs);
}

// Request status badges & stepper
const REQUEST_STATUS = {
  pending:   ["Waiting for donor", "badge-pending"],
  approved:  ["Approved",          "badge-approved"],
  ready:     ["Ready to collect",  "badge-ready"],
  collected: ["Collected",         "badge-collected"],
  rejected:  ["Declined",          "badge-rejected"],
};

function orgName(name, verified) {
  return `${esc(name)}${verified ? verifiedMark() : ""}`;
}

function requestBadge(status) {
  const [label, cls] = REQUEST_STATUS[status] || [status, "badge-muted"];
  return `<span class="badge ${cls}">${label}</span>`;
}

function stepper(status) {
  const idx = { approved: 0, ready: 1, collected: 3 }[status] ?? -1;
  const labels = ["Approved", "Ready", "Collected"];
  return `<ol class="stepper">${labels.map((l, i) =>
    `<li class="${i < idx ? "done" : i === idx ? "now" : ""}">${l}</li>`).join("")}</ol>`;
}

function applyProgressWidths(root) {
  root.querySelectorAll("[data-progress-width]").forEach((element) => {
    const width = Number(element.dataset.progressWidth);
    if (!Number.isFinite(width)) {
      throw new RangeError("Progress width must be a number.");
    }
    element.style.setProperty("--progress-width", `${Math.max(0, Math.min(100, width))}%`);
  });
}

if (typeof window !== "undefined") {
  Object.assign(window, {
    esc, avatar, verifiedMark, hoursFromNow, toLocalInput,
    clock, formatDateTime, showToast, confirmBox, showImage,
    emptyState, live, orgName, requestBadge, stepper, applyProgressWidths
  });
}
