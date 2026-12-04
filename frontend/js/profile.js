// ===== Mealzy - shared profile page (donor + recipient) =====
// Put <div id="profileRoot"></div> on the page, then call initProfile("donor") or initProfile("recipient").

const PROFILE_TYPES = {
  donor: ["Restaurant", "Hotel", "Catering", "Cafeteria", "Bakery", "Food shop"],
  recipient: ["Orphanage", "NGO", "Charity", "Volunteer group", "Student group"],
};

async function initProfile(role) {
  const user = Auth.requireRole(role);
  if (!user) return;
  const root = document.getElementById("profileRoot");
  const $ = (id) => document.getElementById(id);
  const val = (id) => $(id).value.trim();
  const fail = (id, msg) => { $(id + "Error").textContent = msg; return false; };

  let p;
  try { p = await api.getProfile(); } catch (e) { showToast(e.message, "error"); return; }

  root.innerHTML = `
    <div class="grid-2 profile-grid">
      <div class="panel">
        <h2>Organization details</h2>
        <form id="profileForm" novalidate>
          <div class="field"><label for="orgName">Organization name</label><input id="orgName" type="text" /><div class="error-text" id="orgNameError"></div></div>
          <div class="field-row">
            <div class="field"><label for="orgType">Type</label><select id="orgType">${PROFILE_TYPES[role].map((t) => `<option>${t}</option>`).join("")}</select></div>
            <div class="field"><label for="regNo">Registration number <span class="muted">(optional)</span></label><input id="regNo" type="text" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label for="phone">Phone</label><input id="phone" type="tel" /><div class="error-text" id="phoneError"></div></div>
            <div class="field"><label for="address">Address</label><input id="address" type="text" /><div class="error-text" id="addressError"></div></div>
          </div>
          <div class="field"><label for="about">About</label><textarea id="about" rows="4" placeholder="A line or two about what your organization does."></textarea></div>
          <button class="btn btn-primary" type="submit" id="saveBtn">Save changes</button>
        </form>
      </div>
      <div class="stack">
        <div class="panel profile-card">
          ${avatar(p.orgName, 64)}
          <h2 id="cardName"></h2>
          <p class="muted" id="cardType"></p>
          <div id="verifyBox"></div>
        </div>
        <div class="panel">
          <h3>Member since</h3>
          <p class="muted">${formatDateTime(p.createdAt)}</p>
        </div>
      </div>
    </div>`;

  function paint(rec) {
    $("cardName").innerHTML = orgName(rec.orgName, rec.verified);
    $("cardType").textContent = rec.orgType + " · " + rec.address;
    $("verifyBox").innerHTML = rec.verified
      ? `<p class="notice good"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg><span>Verified by an admin. Your name shows a check mark across Mealzy.</span></p>`
      : `<p class="notice"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg><span>Not verified yet. You can use Mealzy normally. An admin can add the verified check mark.</span></p>`;
  }
  ["orgName", "regNo", "phone", "address", "about"].forEach((k) => ($(k).value = p[k] || ""));
  $("orgType").value = p.orgType;
  paint(p);

  $("profileForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    document.querySelectorAll(".error-text").forEach((el) => (el.textContent = ""));
    let ok = true;
    if (val("orgName").length < 3) ok = fail("orgName", "Enter the organization name (at least 3 letters).");
    if (!/^01[3-9]\d{8}$/.test(val("phone"))) ok = fail("phone", "Use a Bangladeshi mobile number like 01712345678.");
    if (val("address").length < 5) ok = fail("address", "Enter the full address.");
    if (!ok) return;
    $("saveBtn").disabled = true;
    try {
      const rec = await api.saveProfile({
        orgName: val("orgName"), orgType: $("orgType").value, regNo: val("regNo"),
        phone: val("phone"), address: val("address"), about: val("about"),
      });
      Auth.rename(rec.orgName);
      paint(rec);
      renderShell();
      showToast("Profile saved.", "success");
    } catch (ex) {
      showToast(ex.message, "error");
    }
    $("saveBtn").disabled = false;
  });
}