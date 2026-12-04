// ===== Mealzy - Food Listing Card Component =====

// Fallback photos when a listing has no image of its own
const CATEGORY_IMAGES = {
  "Cooked meal": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80",
  "Bakery":      "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop&q=80",
  "Fruit":       "https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=600&auto=format&fit=crop&q=80",
  "Snacks":      "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&auto=format&fit=crop&q=80",
};

const FOOD_TYPES = ["Cooked meal", "Bakery", "Fruit", "Snacks"];
const FOOD_ICONS = ["🍛", "🍲", "🍚", "🍞", "🥟", "🍎", "🥗", "🍕"];
const TONES = { "Cooked meal": "warm", Bakery: "blue", Fruit: "lime", Snacks: "coral" };

function foodStatus(f) {
  if (f.suspended || f.status === "unavailable") return { key: "unavailable", label: "Not available", cls: "badge-expired" };
  const expired = new Date(f.deadline) < new Date();
  if (expired) return { key: "unavailable", label: "Pickup closed", cls: "badge-expired" };
  if (f.quantity <= 0) return { key: "unavailable", label: "Fully claimed", cls: "badge-expired" };
  if (f.quantity <= 5) return { key: "few", label: "Few left", cls: "badge-few" };
  return { key: "available", label: "Available", cls: "badge-available" };
}

const portionPct = (f) => Math.max(0, Math.min(100, Math.round((f.quantity / (f.total || f.quantity || 1)) * 100)));

function tagCard(f) {
  const s = foodStatus(f);
  const isOff = s.key === "unavailable";
  const pct = portionPct(f);
  const fallbackCatImg = (typeof CATEGORY_IMAGES !== "undefined" && CATEGORY_IMAGES[f.type])
    ? CATEGORY_IMAGES[f.type]
    : "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80";
  const imgUrl = f.image || fallbackCatImg;

  return `
    <article class="tag food-card ${isOff ? "is-off" : ""}" data-id="${f.id}">
      <div class="food-card-media">
        <img src="${imgUrl}" alt="${esc(f.name)}" loading="lazy" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'food-card-fallback\\'>${f.icon || '🍲'}</div>';" />
        <div class="food-card-badges">
          <span class="card-pill category-pill tone-${TONES[f.type] || 'warm'}">
            ${f.icon ? `<span class="pill-icon">${f.icon}</span>` : ""}
            <span>${esc(f.type || 'Meal')}</span>
          </span>
          <span class="badge ${s.cls}">${s.label}</span>
        </div>
      </div>
      
      <div class="food-card-body">
        <h3 class="food-title" title="${esc(f.name)}">${esc(f.name)}</h3>
        <p class="food-donor">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span>${esc(f.donor)}</span>
          ${f.donorVerified ? verifiedMark() : ""}
        </p>
        <p class="food-location">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          <span>${esc(f.location)}</span>
        </p>

        <div class="food-metrics">
          <div class="food-metric-col">
            <span class="metric-label">Pickup Deadline</span>
            <div class="metric-val deadline-clock">${clock(f.deadline)}</div>
          </div>
          <div class="food-metric-col" style="text-align: right">
            <span class="metric-label">Available</span>
            <div class="metric-val portions-count">
              <strong>${f.quantity}</strong><span class="portion-total">/${f.total || f.quantity} left</span>
            </div>
          </div>
        </div>

        <div class="meter" title="${pct}% portions remaining">
          <i style="width: ${pct}%"></i>
        </div>
      </div>

      <div class="food-card-foot">
        ${isOff
      ? `<a class="btn btn-outline btn-block" href="food-details.html?id=${f.id}">View Details</a>`
      : `<a class="btn btn-primary btn-block" href="food-details.html?id=${f.id}">
              <span>Claim / View Details</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </a>`
    }
      </div>
    </article>`;
}
