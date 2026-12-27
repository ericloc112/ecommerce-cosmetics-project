"use strict";

const catalogFallbackImage = "images/hero.jpg";
const RECENT_SEARCH_KEY = "tv_catalog_recent_v1";
const QUICK_SUGGESTIONS = ["Tea Break", "Finger Food", "59K", "trứng muối", "Mini Set"];

function catalogText(value, fallback = "") {
  return value == null || value === "" ? fallback : String(value);
}

function catalogEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCatalogPrice(value) {
  return Number(value || 0).toLocaleString("vi-VN") + "đ";
}

function normalizeSearchText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isKeywordMatch(haystack, rawKeyword) {
  const normHaystack = normalizeSearchText(haystack);
  const compactHaystack = normHaystack.replace(/\s+/g, "");
  const tokens = normalizeSearchText(rawKeyword).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  return tokens.every((t) => normHaystack.includes(t) || compactHaystack.includes(t));
}

function readRecentSearches() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_SEARCH_KEY) || "[]");
    return Array.isArray(raw) ? raw.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term) {
  const clean = term.trim();
  if (clean.length < 2) return;
  const next = [clean, ...readRecentSearches().filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
  try {
    localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
  } catch {
    // bỏ qua nếu trình duyệt chặn storage
  }
}

async function loadCatalog() {
  const status = document.getElementById("catalog-status");
  const countEl = document.getElementById("catalog-count");
  const categoriesElement = document.getElementById("catalog-categories");
  const categorySelect = document.getElementById("catalog-category-select");
  const grid = document.getElementById("catalog-grid");
  const searchInput = document.getElementById("catalog-search-input");
  const priceRangeSelect = document.getElementById("catalog-price-range");
  const minPriceInput = document.getElementById("catalog-min-price");
  const maxPriceInput = document.getElementById("catalog-max-price");
  const guestsInput = document.getElementById("catalog-guests-input");
  const featuredCheckbox = document.getElementById("catalog-featured-only");
  const sortSelect = document.getElementById("catalog-sort-select");
  const resetBtn = document.getElementById("catalog-reset-btn");
  const chipsEl = document.getElementById("catalog-active-chips");
  const recentRow = document.getElementById("catalog-recent-row");

  if (!status || !categoriesElement || !grid) return;

  try {
    const response = await fetch("/api/catalog", { credentials: "include" });
    if (!response.ok) throw new Error("Không thể tải dữ liệu danh mục.");
    const payload = await response.json();
    const categories = Array.isArray(payload.categories) ? payload.categories : [];
    const services = Array.isArray(payload.services) ? payload.services : [];
    const products = Array.isArray(payload.products) ? payload.products : [];

    if (!categories.length && !services.length) {
      status.textContent = "Chưa có danh mục trong cơ sở dữ liệu.";
      return;
    }

    status.textContent = "";
    const categoriesById = new Map(categories.map((c) => [String(c.id), c]));

    const params = new URLSearchParams(window.location.search);
    const state = {
      keyword: params.get("q") || "",
      category: params.get("cat") || "all",
      pricePreset: params.get("price") || "all",
      minPrice: params.get("min") || "",
      maxPrice: params.get("max") || "",
      guests: params.get("guests") || "",
      featuredOnly: params.get("featured") === "1",
      sort: params.get("sort") || "default"
    };

    let debounceTimer = null;

    function syncUrl() {
      const next = new URLSearchParams();
      if (state.keyword.trim()) next.set("q", state.keyword.trim());
      if (state.category !== "all") next.set("cat", state.category);
      if (state.pricePreset !== "all") next.set("price", state.pricePreset);
      if (state.minPrice !== "") next.set("min", state.minPrice);
      if (state.maxPrice !== "") next.set("max", state.maxPrice);
      if (state.guests !== "") next.set("guests", state.guests);
      if (state.featuredOnly) next.set("featured", "1");
      if (state.sort !== "default") next.set("sort", state.sort);
      const qs = next.toString();
      history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }

    function getLinkedProducts(serviceId) {
      return products.filter((p) => p.serviceIds?.some((id) => String(id) === String(serviceId)));
    }

    function getFilteredServices() {
      const minVal = state.minPrice !== "" ? Number(state.minPrice) : null;
      const maxVal = state.maxPrice !== "" ? Number(state.maxPrice) : null;
      const guestsVal = state.guests !== "" ? Number(state.guests) : null;

      const filtered = services.filter((service) => {
        if (state.category !== "all" && String(service.category_id) !== String(state.category)) {
          return false;
        }
        if (state.featuredOnly && !service.is_featured) return false;

        const categoryName = categoriesById.get(String(service.category_id))?.name || "";
        const linked = getLinkedProducts(service.id);
        const haystack = [
          service.name,
          categoryName,
          service.description || "",
          service.tag || "",
          linked.map((p) => p.name).join(" ")
        ].join(" ");
        if (!isKeywordMatch(haystack, state.keyword)) return false;

        const price = Number(service.price_per_guest || 0);
        if (state.pricePreset === "under-100" && !(price < 100000)) return false;
        if (state.pricePreset === "100-300" && !(price >= 100000 && price <= 300000)) return false;
        if (state.pricePreset === "over-300" && !(price > 300000)) return false;
        if (minVal !== null && Number.isFinite(minVal) && price < minVal) return false;
        if (maxVal !== null && Number.isFinite(maxVal) && price > maxVal) return false;

        const minGuests = Number(service.min_guests || 1);
        if (guestsVal !== null && Number.isFinite(guestsVal) && guestsVal > 0 && minGuests > guestsVal) {
          return false;
        }
        return true;
      });

      if (state.sort === "price-asc") {
        return [...filtered].sort((a, b) => Number(a.price_per_guest || 0) - Number(b.price_per_guest || 0));
      }
      if (state.sort === "price-desc") {
        return [...filtered].sort((a, b) => Number(b.price_per_guest || 0) - Number(a.price_per_guest || 0));
      }
      if (state.sort === "guests-asc") {
        return [...filtered].sort((a, b) => Number(a.min_guests || 1) - Number(b.min_guests || 1));
      }
      return filtered;
    }

    function renderChips() {
      if (!chipsEl) return;
      const chips = [];
      if (state.keyword.trim()) chips.push({ key: "keyword", label: `Từ khóa: "${state.keyword.trim()}"` });
      if (state.category !== "all") {
        const catName = categoriesById.get(String(state.category))?.name || state.category;
        chips.push({ key: "category", label: `Danh mục: ${catName}` });
      }
      if (state.pricePreset !== "all") {
        const mapPreset = { "under-100": "< 100k", "100-300": "100k–300k", "over-300": "> 300k" };
        chips.push({ key: "pricePreset", label: `Mức giá: ${mapPreset[state.pricePreset] || state.pricePreset}` });
      }
      if (state.minPrice !== "" || state.maxPrice !== "") {
        chips.push({
          key: "customPrice",
          label: `Giá: ${state.minPrice ? formatCatalogPrice(state.minPrice) : "0đ"} – ${state.maxPrice ? formatCatalogPrice(state.maxPrice) : "∞"}`
        });
      }
      if (state.guests !== "") chips.push({ key: "guests", label: `Đáp ứng ${state.guests} khách` });
      if (state.featuredOnly) chips.push({ key: "featuredOnly", label: "Nổi bật" });

      chipsEl.innerHTML = chips
        .map((c) => `<span class="tv-chip">${catalogEscape(c.label)}<button type="button" data-remove="${c.key}" aria-label="Xóa điều kiện">&times;</button></span>`)
        .join("");
    }

    function renderRecent() {
      if (!recentRow) return;
      const recent = readRecentSearches();
      const buttons = [
        ...QUICK_SUGGESTIONS.map((s) => `<button type="button" class="tv-recent-btn" data-kw="${catalogEscape(s)}">${catalogEscape(s)}</button>`),
        ...recent
          .filter((r) => !QUICK_SUGGESTIONS.some((q) => q.toLowerCase() === r.toLowerCase()))
          .map((r) => `<button type="button" class="tv-recent-btn" data-kw="${catalogEscape(r)}">Gần đây: ${catalogEscape(r)}</button>`)
      ];
      recentRow.hidden = false;
      recentRow.innerHTML = `<span>Gợi ý:</span>${buttons.join("")}`;
    }

    function syncControls() {
      if (searchInput) searchInput.value = state.keyword;
      if (categorySelect) categorySelect.value = state.category;
      if (priceRangeSelect) priceRangeSelect.value = state.pricePreset;
      if (minPriceInput) minPriceInput.value = state.minPrice;
      if (maxPriceInput) maxPriceInput.value = state.maxPrice;
      if (guestsInput) guestsInput.value = state.guests;
      if (featuredCheckbox) featuredCheckbox.checked = state.featuredOnly;
      if (sortSelect) sortSelect.value = state.sort;
      categoriesElement.querySelectorAll(".category-tab").forEach((tab) => {
        tab.classList.toggle("active", tab.dataset.category === state.category);
      });
    }

    function render() {
      syncControls();
      renderChips();
      renderRecent();
      syncUrl();

      const visibleServices = getFilteredServices();
      grid.replaceChildren();
      if (countEl) countEl.textContent = `Hiển thị ${visibleServices.length} / ${services.length} dịch vụ`;

      if (!visibleServices.length) {
        const empty = document.createElement("p");
        empty.textContent = "Không có dịch vụ nào khớp với điều kiện tìm kiếm hoặc bộ lọc.";
        grid.appendChild(empty);
        return;
      }

      visibleServices.forEach((service) => {
        const card = document.createElement("article");
        card.className = "service-card";
        const linkedProducts = getLinkedProducts(service.id);
        const menu = linkedProducts.length
          ? linkedProducts.map((p) => `${catalogEscape(p.name)} (${formatCatalogPrice(p.price)})`).join("<br>")
          : "Chưa có món được liên kết.";

        card.innerHTML = `
          <div class="service-image">
            <img src="${catalogEscape(catalogText(service.image_url, catalogFallbackImage))}" alt="${catalogEscape(service.name)}" loading="lazy">
          </div>
          <div class="service-card-content">
            <h3>${catalogEscape(service.name)}</h3>
            <p>${catalogEscape(service.description || "")}</p>
            <p><strong>Giá:</strong> ${formatCatalogPrice(service.price_per_guest)} / ${catalogEscape(service.unit || "khách")}</p>
            <p><strong>Tối thiểu:</strong> ${catalogEscape(service.min_guests || 1)} ${catalogEscape(service.unit || "khách")}</p>
            <p><strong>Thực đơn liên kết:</strong><br>${menu}</p>
            <a href="pages/service-detail/index.html?type=service&id=${encodeURIComponent(service.id)}" class="btn btn-primary">Xem chi tiết</a>
          </div>
        `;
        grid.appendChild(card);
      });
    }

    categoriesElement.replaceChildren();
    categorySelect?.replaceChildren();

    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "Tất cả danh mục";
    categorySelect?.appendChild(allOpt);

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "category-tab active";
    allBtn.dataset.category = "all";
    allBtn.textContent = "Tất cả";
    categoriesElement.appendChild(allBtn);

    categories.forEach((category) => {
      const id = String(category.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "category-tab";
      btn.dataset.category = id;
      btn.textContent = category.name;
      categoriesElement.appendChild(btn);

      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = category.name;
      categorySelect?.appendChild(opt);
    });

    categoriesElement.addEventListener("click", (e) => {
      const btn = e.target.closest(".category-tab");
      if (!btn) return;
      state.category = btn.dataset.category;
      render();
    });

    categorySelect?.addEventListener("change", () => {
      state.category = categorySelect.value;
      render();
    });

    searchInput?.addEventListener("input", () => {
      state.keyword = searchInput.value;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        saveRecentSearch(state.keyword);
        renderRecent();
      }, 600);
      render();
    });

    priceRangeSelect?.addEventListener("change", () => {
      state.pricePreset = priceRangeSelect.value;
      render();
    });

    minPriceInput?.addEventListener("input", () => {
      state.minPrice = minPriceInput.value;
      render();
    });

    maxPriceInput?.addEventListener("input", () => {
      state.maxPrice = maxPriceInput.value;
      render();
    });

    guestsInput?.addEventListener("input", () => {
      state.guests = guestsInput.value;
      render();
    });

    featuredCheckbox?.addEventListener("change", () => {
      state.featuredOnly = featuredCheckbox.checked;
      render();
    });

    sortSelect?.addEventListener("change", () => {
      state.sort = sortSelect.value;
      render();
    });

    chipsEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-remove]");
      if (!btn) return;
      const key = btn.dataset.remove;
      if (key === "keyword") state.keyword = "";
      if (key === "category") state.category = "all";
      if (key === "pricePreset") state.pricePreset = "all";
      if (key === "customPrice") {
        state.minPrice = "";
        state.maxPrice = "";
      }
      if (key === "guests") state.guests = "";
      if (key === "featuredOnly") state.featuredOnly = false;
      render();
    });

    recentRow?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-kw]");
      if (!btn) return;
      state.keyword = btn.dataset.kw;
      saveRecentSearch(state.keyword);
      render();
    });

    resetBtn?.addEventListener("click", () => {
      state.keyword = "";
      state.category = "all";
      state.pricePreset = "all";
      state.minPrice = "";
      state.maxPrice = "";
      state.guests = "";
      state.featuredOnly = false;
      state.sort = "default";
      render();
    });

    render();
  } catch (error) {
    status.textContent = error.message;
  }
}

document.addEventListener("DOMContentLoaded", loadCatalog);