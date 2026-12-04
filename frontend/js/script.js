// ===== Mealzy - Home Page script =====

const CATEGORY_IMAGES = {
  "Cooked meal": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80",
  "Bakery":      "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&auto=format&fit=crop&q=80",
  "Fruit":       "https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=800&auto=format&fit=crop&q=80",
  "Snacks":      "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&auto=format&fit=crop&q=80",
  "Dairy":       "https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=800&auto=format&fit=crop&q=80",
};

let cachedFoods = [];
let selectedCategory = "";

async function fetchHomeFoods() {
  try {
    const foods = await api.getFoods();
    cachedFoods = foods.filter(f => !f.suspended && new Date(f.deadline) > new Date() && f.quantity > 0);
    renderGrid();
  } catch (err) {
    const container = document.getElementById("foodGrid");
    if (container) {
      container.innerHTML = `<p style="text-align:center;color:var(--muted);grid-column:1/-1;padding:40px 0;">Could not load active food listings.</p>`;
    }
  }
}

function renderGrid() {
  const container = document.getElementById("foodGrid");
  if (!container) return;

  const filtered = selectedCategory
    ? cachedFoods.filter(f => String(f.type || "").toLowerCase().includes(selectedCategory.toLowerCase()))
    : cachedFoods;

  const displayList = filtered.slice(0, 6);

  if (!displayList.length) {
    container.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:50px 20px;background:#fff;border-radius:16px;border:1px dashed var(--border);">
        <p style="font-size:1.1rem;font-weight:700;color:var(--text);margin-bottom:6px;">No surplus food in this category right now</p>
        <p style="color:var(--muted);font-size:0.9rem;">Check back shortly or view our complete food board.</p>
        <a href="available-food.html" class="btn btn-sm btn-primary" style="margin-top:16px;">Browse All Donations</a>
      </div>
    `;
    return;
  }

  container.innerHTML = displayList.map(item => {
    const imgUrl = item.image || CATEGORY_IMAGES[item.type] || CATEGORY_IMAGES["Cooked meal"];
    const pct = Math.round((item.quantity / (item.total || item.quantity || 1)) * 100);

    return `
      <article class="food-card">
        <div class="food-img-wrap">
          <img src="${imgUrl}" alt="${esc(item.name)}" loading="lazy" />
          <span class="pill-category">${esc(item.type)}</span>
          <span class="pill-status">${item.quantity > 5 ? "Available" : "Few Left"}</span>
        </div>
        <div class="food-card-body">
          <h3 class="food-card-title">${esc(item.name)}</h3>
          <p class="food-card-donor">
            🏢 ${esc(item.donor)}
            ${item.donorVerified ? '<span style="color:var(--secondary);font-weight:800;font-size:0.9rem;" title="Verified Kitchen">✔</span>' : ""}
          </p>
          <p class="food-card-loc">📍 ${esc(item.location)}</p>

          <div class="food-card-info-box">
            <div class="info-col">
              <span>Pickup Deadline</span>
              <strong>${clock(item.deadline)}</strong>
            </div>
            <div class="info-col" style="text-align:right">
              <span>Available</span>
              <strong>${item.quantity} / ${item.total || item.quantity}</strong>
            </div>
          </div>

          <div class="meter" title="${pct}% portions remaining">
            <i style="width: ${pct}%;"></i>
          </div>
        </div>

        <div class="food-card-foot">
          <a class="btn btn-primary btn-block" href="food-details.html?id=${item.id}">
            Claim / Request Meal &rarr;
          </a>
        </div>
      </article>
    `;
  }).join("");
}

function initCategoryFilters() {
  const buttons = document.querySelectorAll(".filter-btn");
  buttons.forEach(btn => {
    btn.addEventListener("click", () => {
      buttons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      selectedCategory = btn.getAttribute("data-type") || "";
      renderGrid();
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  fetchHomeFoods();
  initCategoryFilters();
});
