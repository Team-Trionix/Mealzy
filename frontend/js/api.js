const API_BASE = (function () {
  if (typeof window !== "undefined" && window.MEALZY_API_URL) return window.MEALZY_API_URL.replace(/\/$/, "");
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (location.protocol === "file:" || (local && location.port !== "5000")) return "http://localhost:5000/api";
  return "/api";
})();

const PUBLIC_PAGES = ["", "index.html", "about.html", "guide.html", "contact.html", "login.html", "register.html"];

function clearSession() {
  try {
    sessionStorage.removeItem("fr_session");
    localStorage.removeItem("fr_session");
    document.documentElement.classList.remove("app");
  } catch (e) { }
}

// One place for every network call.
async function http(method, path, body) {
  const headers = {};
  const token = typeof Auth !== "undefined" && Auth.getToken ? Auth.getToken() : null;
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error("Cannot reach the server. Please make sure the backend is running.");
  }

  let data = null;
  try { data = await res.json(); } catch (e) { /* empty body */ }

  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith("/auth/login")) {
      // Token expired / account removed: sign out and go to the login page.
      clearSession();
      const page = location.pathname.split("/").pop();
      if (!PUBLIC_PAGES.includes(page)) {
        location.href = "login.html?next=" + encodeURIComponent(page);
      }
    }
    throw new Error((data && data.message) || "Something went wrong (" + res.status + ").");
  }
  return data;
}

// File -> resized JPEG data URL (food photos are stored inside MongoDB)
function fileToDataUrl(file, max = 900) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That file is not a valid image."));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const toIso = (v) => (v ? new Date(v).toISOString() : undefined);

const api = {
  // ── Auth ──
  login(phoneOrEmail, password) {
    const identifier = String(phoneOrEmail || "").trim();
    const pass = String(password || "").trim();
    if (!identifier || !pass) return Promise.reject(new Error("Phone/Email and password are required."));
    return http("POST", "/auth/login", { identifier, password: pass });
  },

  register(data) {
    return http("POST", "/auth/register", data);
  },

  createAccount(data) {
    return this.register(data);
  },

  // Re-reads the role / verified flag from MongoDB. If an admin changed the role
  // in the database, the session is updated and the user is moved to the right dashboard.
  async refreshSession() {
    const cur = typeof Auth !== "undefined" ? Auth.getUser() : null;
    if (!cur || !cur.token) return;
    try {
      const fresh = await http("GET", "/auth/me");
      const changedRole = fresh.role !== cur.role;
      if (changedRole || !!fresh.verified !== !!cur.verified || fresh.orgName !== cur.name) {
        Auth.signIn({ ...fresh, token: cur.token });
      }
      if (changedRole) location.href = Auth.homeFor(fresh.role);
    } catch (e) { /* offline or signed out - handled in http() */ }
  },

  async getProfile() {
    return http("GET", "/users/me");
  },

  async saveProfile(data) {
    const u = await http("PUT", "/users/me", data);
    if (typeof Auth !== "undefined" && Auth.rename) Auth.rename(u.orgName);
    return u;
  },

  // ── Foods ──
  getFoods() {
    return http("GET", "/foods");
  },

  async getFood(id) {
    if (!id) return null;
    try {
      return await http("GET", "/foods/" + encodeURIComponent(id));
    } catch (e) {
      if (/not found/i.test(e.message)) return null;
      throw e;
    }
  },

  getMyFoods() {
    return http("GET", "/foods/mine");
  },

  async saveFood(data, id, file) {
    const body = { ...data };
    if (file) body.image = await fileToDataUrl(file);
    if (body.deadline) body.deadline = toIso(body.deadline);
    if (body.expiry) body.expiry = toIso(body.expiry);
    if (id) return http("PUT", "/foods/" + encodeURIComponent(id), body);
    return http("POST", "/foods", body);
  },

  deleteFood(id) {
    return http("DELETE", "/foods/" + encodeURIComponent(id));
  },

  setFoodStatus(id, status) {
    return http("PATCH", "/foods/" + encodeURIComponent(id) + "/status", { status });
  },

  // ── Requests ──
  requestFood(foodId, quantity, note) {
    return http("POST", "/requests", { foodId, quantity: Number(quantity), note: note || "" });
  },

  getMyRequests() {
    return http("GET", "/requests/mine");
  },

  // mode: "priority" (default) or "fcfs" - the order of the waiting requests
  getDonorRequests(mode) {
    return http("GET", "/requests/donor" + (mode ? "?mode=" + encodeURIComponent(mode) : ""));
  },

  // The scheduler approves the request at the head of the chosen queue
  processNextRequest(mode) {
    return http("POST", "/requests/schedule/next", { mode: mode === "fcfs" ? "fcfs" : "priority" });
  },

  updateRequestStatus(id, status) {
    return http("PATCH", "/requests/" + encodeURIComponent(id) + "/status", { status });
  },

  cancelRequest(id) {
    return http("POST", "/requests/" + encodeURIComponent(id) + "/cancel");
  },

  confirmCollected(id) {
    return http("POST", "/requests/" + encodeURIComponent(id) + "/collect");
  },

  async getDonorStats() {
    const reqs = await this.getDonorRequests();
    return {
      pending: reqs.filter((r) => r.status === "pending").length,
      toHandOver: reqs.filter((r) => ["approved", "ready"].includes(r.status)).length,
    };
  },

  // ── Contact form ──
  sendContact(data) {
    return http("POST", "/contact", data);
  },

  // ── Admin ──
  getAdminStats() { return http("GET", "/admin/stats"); },
  getOsMetrics() { return http("GET", "/admin/os-metrics"); },
  getSchedulingRecords(limit, event) {
    const q = new URLSearchParams();
    if (limit) q.set("limit", limit);
    if (event) q.set("event", event);
    return http("GET", "/admin/scheduling-records" + (q.toString() ? "?" + q : ""));
  },
  runExpiryJob() { return http("POST", "/admin/jobs/expiry/run"); },
  runSyncDemo(attempts, stock) { return http("POST", "/admin/sync-demo", { attempts, stock }); },
  getUsers() { return http("GET", "/admin/users"); },
  async listAccounts(role) {
    const users = await this.getUsers();
    return role ? users.filter((u) => u.role === role) : users;
  },
  setVerified(id, verified) {
    return http("PATCH", "/admin/users/" + encodeURIComponent(id) + "/verify", { verified: !!verified });
  },
  getAllFoods() { return http("GET", "/admin/foods"); },
  setSuspended(id, suspended) {
    return http("PATCH", "/admin/foods/" + encodeURIComponent(id) + "/suspend", { suspended: !!suspended });
  },
  removeFood(id) { return http("DELETE", "/admin/foods/" + encodeURIComponent(id)); },
  getAllRequests() { return http("GET", "/admin/requests"); },
  adminCancelRequest(id) { return http("POST", "/admin/requests/" + encodeURIComponent(id) + "/cancel"); },
  getReport(from, to) {
    const q = new URLSearchParams();
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    return http("GET", "/admin/report" + (q.toString() ? "?" + q : ""));
  },
};

// Global export
if (typeof window !== "undefined") {
  window.api = api;
  // Pick up role / verification changes made in MongoDB.
  api.refreshSession();
}
