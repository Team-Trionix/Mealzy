const Auth = {
  _KEY: "fr_session",

  getUser() {
    try {
      const s = sessionStorage.getItem(this._KEY) || localStorage.getItem(this._KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) {
      return null;
    }
  },

  getToken() {
    const u = this.getUser();
    return u && u.token ? u.token : null;
  },

  signIn(user) {
    if (!user) return;
    const session = {
      id: user.id || user._id,
      role: user.role,
      name: user.orgName || user.name || "User",
      token: user.token || "",
      phone: user.phone || "",
      email: user.email || "",
      address: user.address || "",
      orgType: user.orgType || "",
      verified: !!user.verified,
    };
    sessionStorage.setItem(this._KEY, JSON.stringify(session));
    localStorage.setItem(this._KEY, JSON.stringify(session));
    document.documentElement.classList.add("app");
  },

  signOut() {
    sessionStorage.removeItem(this._KEY);
    localStorage.removeItem(this._KEY);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    document.documentElement.classList.remove("app");
    location.href = "login.html";
  },

  logout() {
    this.signOut();
  },

  rename(newName) {
    const u = this.getUser();
    if (!u) return;
    u.name = newName;
    sessionStorage.setItem(this._KEY, JSON.stringify(u));
    localStorage.setItem(this._KEY, JSON.stringify(u));
  },

  homeFor(role) {
    return {
      donor: "donor-dashboard.html",
      recipient: "recipient-dashboard.html",
      admin: "admin-dashboard.html",
    }[role] || "index.html";
  },

  // Redirects away if not signed in or the role is wrong; returns the user or null.
  requireRole(roles) {
    const allowed = Array.isArray(roles) ? roles : [roles];
    const user = this.getUser();
    if (!user || !user.id || !user.token) {
      sessionStorage.removeItem(this._KEY);
      localStorage.removeItem(this._KEY);
      location.href = "login.html?next=" + encodeURIComponent(location.pathname.split("/").pop());
      return null;
    }
    if (!allowed.includes(user.role)) {
      location.href = this.homeFor(user.role);
      return null;
    }
    return user;
  },
};

// Apply html.app class immediately if signed in
if (Auth.getUser()) {
  document.documentElement.classList.add("app");
}

if (typeof window !== "undefined") {
  window.Auth = Auth;
}
