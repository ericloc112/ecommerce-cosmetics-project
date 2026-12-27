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
    return Array.isArray(raw) ? raw.filter((value) => typeof value === "string").slice(0, 5) : [];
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
  const grid = document.getElementById("catalog-grid");
  const priceRangeSelect = document.getElementById("catalog-price-range");
  const minPriceInput = document.getElementById("catalog-min-price");
  const maxPriceInput = document.getElementById("catalog-max-price");
  const guestsInput = document.getElementById("catalog-guests-input");
  const leadTimeSelect = document.getElementById("catalog-lead-time");
  const featuredCheckbox = document.getElementById("catalog-featured-only");
  const sortSelect = document.getElementById("catalog-sort-select");
  const resetBtn = document.getElementById("catalog-reset-btn");
  const chipsEl = document.getElementById("catalog-active-chips");
  const recentRow = document.getElementById("catalog-recent-row");
  const querySummary = document.getElementById("catalog-query-summary");
  const filterToggle = document.getElementById("catalog-filter-toggle");
  const filterPanel = document.getElementById("catalog-filter-panel");
  const filterCount = document.getElementById("catalog-filter-count");
  const filterClose = document.getElementById("catalog-filter-close");
  const filterApply = document.getElementById("catalog-filter-apply");
  const filterControl = document.querySelector(".catalog-filter-control");

  if (!status || !categoriesElement || !grid) return;

  try {
    const response = await fetch("/api/catalog", { credentials: "include" });
    if (!response.ok) throw new Error("Không thể tải dữ liệu danh mục.");
    const payload = await response.json();
    const categories = Array.isArray(payload.categories) ? [...payload.categories] : [];
    const databaseServices = Array.isArray(payload.services) ? payload.services : [];
    const products = Array.isArray(payload.products) ? payload.products : [];
    const customMenus = Array.isArray(window.teaventoCustomMenus) ? window.teaventoCustomMenus : [];
    const customMenuMeta = window.teaventoCustomMenuMeta || {};
    const customCategoryLabels = {
      miniset: "Mini Set",
      teabreak4mua: "Tea Break 4 Mùa",
      fingerfood4mua: "Finger Food 4 Mùa"
    };
    const customCategories = new Map();
    const customServices = customMenus.map((menu) => {
      const metadata = customMenuMeta[menu.id] || {};
      const group = metadata.group || "other";
      const categoryId = `custom-${group}`;
      const price = menu.unit === "khách" ? Number(menu.packages?.[0]?.price) : null;
      return {
        id: String(menu.id),
        category_id: categoryId,
        name: menu.name,
        description: menu.description || "",
        price_per_guest: Number.isFinite(price) ? price : null,
        min_guests: Number(metadata.minGuests || menu.minimum || 1),
        image_url: menu.image || "",
        is_featured: false,
        tag: menu.badge || "",
        unit: menu.unit || "khách",
        lead_time_hours: Number(metadata.leadHours || 0) || null,
        packages: Array.isArray(menu.packages) ? menu.packages : [],
        sample_menu: Array.isArray(menu.menu) ? menu.menu : [],
        isCustomMenu: true
      };
    });
    const serviceIds = new Set(databaseServices.map((service) => String(service.id)));
    const serviceNames = new Set(databaseServices.map((service) => normalizeSearchText(service.name)));
    const uniqueCustomServices = customServices.filter((service) => {
      const name = normalizeSearchText(service.name);
      if (serviceIds.has(String(service.id)) || serviceNames.has(name)) return false;
      serviceIds.add(String(service.id));
      serviceNames.add(name);
      return true;
    });
    uniqueCustomServices.forEach((service) => {
      const group = String(service.category_id).replace(/^custom-/, "");
      const id = String(service.category_id);
      if (!customCategories.has(id)) {
        customCategories.set(id, {
          id,
          slug: id,
          name: customCategoryLabels[group] || "Thực đơn TEAVENTO"
        });
      }
    });
    const services = [
      ...databaseServices,
      ...uniqueCustomServices
    ];
    for (const category of customCategories.values()) {
      if (!categories.some((item) => String(item.id) === String(category.id))) {
        categories.push(category);
      }
    }

    if (!categories.length && !services.length) {
      status.textContent = "Chưa có danh mục trong cơ sở dữ liệu.";
      return;
    }

    status.textContent = "";
    const categoriesById = new Map(categories.map((c) => [String(c.id), c]));
    const categoriesBySlug = new Map(categories.map((c) => [String(c.slug), c]));

    const params = new URLSearchParams(window.location.search);
    const safeNumberParam = (key, minimum = 0) => {
      const value = params.get(key) || "";
      return value !== "" && Number.isFinite(Number(value)) && Number(value) >= minimum
        ? String(Number(value))
        : "";
    };
    const requestedCategory = params.get("cat") || "all";
    const resolvedCategory = categories.find((category) =>
      String(category.id) === requestedCategory || String(category.slug || "") === requestedCategory
    );
    const state = {
      keyword: params.get("q") || "",
      category: resolvedCategory ? String(resolvedCategory.id) : requestedCategory,
      pricePreset: params.get("price") || "all",
      minPrice: safeNumberParam("min"),
      maxPrice: safeNumberParam("max"),
      guests: safeNumberParam("guests", 1),
      leadTime: params.get("lead") || "all",
      featuredOnly: params.get("featured") === "1",
      sort: params.get("sort") || "default"
    };
    if (!["all", "under-100", "100-300", "over-300"].includes(state.pricePreset)) state.pricePreset = "all";
    if (!["all", "0-24", "24-48", "48-72", "72+"].includes(state.leadTime)) state.leadTime = "all";
    if (!["default", "price-asc", "price-desc", "guests-asc", "lead-asc"].includes(state.sort)) state.sort = "default";

    function syncUrl() {
      const next = new URLSearchParams();
      if (state.keyword.trim()) next.set("q", state.keyword.trim());
      if (state.category !== "all") next.set("cat", state.category);
      if (state.pricePreset !== "all") next.set("price", state.pricePreset);
      if (state.minPrice !== "") next.set("min", state.minPrice);
      if (state.maxPrice !== "") next.set("max", state.maxPrice);
      if (state.guests !== "") next.set("guests", state.guests);
      if (state.leadTime !== "all") next.set("lead", state.leadTime);
      if (state.featuredOnly) next.set("featured", "1");
      if (state.sort !== "default") next.set("sort", state.sort);
      const qs = next.toString();
      history.replaceState(null, "", qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }

    function getLinkedProducts(serviceId) {
      return products.filter((p) => p.serviceIds?.some((id) => String(id) === String(serviceId)));
    }

    function priceIsFiltered() {
      return state.pricePreset !== "all" || state.minPrice !== "" || state.maxPrice !== "";
    }

    function matchesLeadTime(serviceHours) {
      if (state.leadTime === "all") return true;
      const hours = Number(serviceHours);
      if (!Number.isFinite(hours)) return false;
      if (state.leadTime === "0-24") return hours <= 24;
      if (state.leadTime === "24-48") return hours > 24 && hours <= 48;
      if (state.leadTime === "48-72") return hours > 48 && hours <= 72;
      return hours > 72;
    }

    function getFilteredServices() {
      const minVal = state.minPrice !== "" ? Number(state.minPrice) : null;
      const maxVal = state.maxPrice !== "" ? Number(state.maxPrice) : null;
      const guestsVal = state.guests !== "" ? Number(state.guests) : null;

      const filtered = services.filter((service) => {
        const serviceCategory = categoriesById.get(String(service.category_id));
        if (
          state.category !== "all" &&
          String(service.category_id) !== String(state.category) &&
          String(serviceCategory?.slug || "") !== String(state.category)
        ) {
          return false;
        }
        if (state.featuredOnly && !service.is_featured) return false;

        const categoryName = serviceCategory?.name || categoriesBySlug.get(String(service.category_id))?.name || "";
        const linked = getLinkedProducts(service.id);
        const packages = Array.isArray(service.packages) ? service.packages : [];
        const sampleMenu = Array.isArray(service.sample_menu) ? service.sample_menu : [];
        const haystack = [
          service.name,
          categoryName,
          service.description || "",
          service.tag || "",
          packages.map((item) => `${item.package_name || item.name || ""} ${item.description || ""}`).join(" "),
          sampleMenu.join(" "),
          linked.map((p) => `${p.name || ""} ${p.description || ""} ${p.category || ""}`).join(" ")
        ].join(" ");
        if (!isKeywordMatch(haystack, state.keyword)) return false;

        const rawPrice = service.price_per_guest;
        const price = rawPrice == null || rawPrice === "" ? null : Number(rawPrice);
        if (priceIsFiltered() && (!Number.isFinite(price) || price === null)) return false;
        if (state.pricePreset === "under-100" && !(price < 100000)) return false;
        if (state.pricePreset === "100-300" && !(price >= 100000 && price <= 300000)) return false;
        if (state.pricePreset === "over-300" && !(price > 300000)) return false;
        if (minVal !== null && Number.isFinite(minVal) && price < minVal) return false;
        if (maxVal !== null && Number.isFinite(maxVal) && price > maxVal) return false;

        const minGuests = Number(service.min_guests || 1);
        if (guestsVal !== null && Number.isFinite(guestsVal) && guestsVal > 0 && minGuests > guestsVal) {
          return false;
        }
        return matchesLeadTime(service.lead_time_hours);
      });

      if (state.sort === "price-asc" || state.sort === "price-desc") {
        const direction = state.sort === "price-asc" ? 1 : -1;
        return [...filtered].sort((a, b) => {
          const priceA = a.price_per_guest == null ? NaN : Number(a.price_per_guest);
          const priceB = b.price_per_guest == null ? NaN : Number(b.price_per_guest);
          const hasPriceA = Number.isFinite(priceA);
          const hasPriceB = Number.isFinite(priceB);
          if (!hasPriceA || !hasPriceB) return hasPriceA === hasPriceB ? 0 : hasPriceA ? -1 : 1;
          return direction * (priceA - priceB);
        });
      }
      if (state.sort === "guests-asc") {
        return [...filtered].sort((a, b) => Number(a.min_guests || 1) - Number(b.min_guests || 1));
      }
      if (state.sort === "lead-asc") {
        return [...filtered].sort((a, b) => Number(a.lead_time_hours ?? Infinity) - Number(b.lead_time_hours ?? Infinity));
      }
      return filtered;
    }

    function renderChips() {
      if (!chipsEl) return;
      const chips = [];
      if (state.keyword.trim()) chips.push({ key: "keyword", label: `Từ khóa: "${state.keyword.trim()}"` });
      if (state.category !== "all") {
        const catName = categoriesById.get(String(state.category))?.name ||
          categoriesBySlug.get(String(state.category))?.name || state.category;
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
      if (state.leadTime !== "all") {
        const labels = { "0-24": "≤ 24 giờ", "24-48": "25–48 giờ", "48-72": "49–72 giờ", "72+": "> 72 giờ" };
        chips.push({ key: "leadTime", label: `Đặt trước: ${labels[state.leadTime] || state.leadTime}` });
      }
      if (state.featuredOnly) chips.push({ key: "featuredOnly", label: "Nổi bật" });
      if (state.sort !== "default") {
        const sortLabels = {
          "price-asc": "Giá thấp đến cao",
          "price-desc": "Giá cao đến thấp",
          "guests-asc": "Ít khách tối thiểu trước",
          "lead-asc": "Đặt trước ngắn nhất"
        };
        chips.push({ key: "sort", label: `Sắp xếp: ${sortLabels[state.sort] || state.sort}` });
      }

      chipsEl.innerHTML = chips
        .map((c) => `<span class="tv-chip">${catalogEscape(c.label)}<button type="button" data-remove="${c.key}" aria-label="Xóa điều kiện">&times;</button></span>`)
        .join("");
    }

    function syncFilterCount() {
      const activeCount = [
        state.pricePreset !== "all",
        state.minPrice !== "",
        state.maxPrice !== "",
        state.guests !== "",
        state.leadTime !== "all",
        state.featuredOnly
      ].filter(Boolean).length;
      if (filterCount) {
        filterCount.textContent = String(activeCount);
        filterCount.hidden = activeCount === 0;
      }
    }

    function renderQuerySummary() {
      if (!querySummary) return;
      const keyword = state.keyword.trim();
      querySummary.hidden = !keyword;
      querySummary.textContent = keyword ? `Kết quả tìm kiếm cho “${keyword}”` : "";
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
      if (priceRangeSelect) priceRangeSelect.value = state.pricePreset;
      if (minPriceInput) minPriceInput.value = state.minPrice;
      if (maxPriceInput) maxPriceInput.value = state.maxPrice;
      if (guestsInput) guestsInput.value = state.guests;
      if (leadTimeSelect) leadTimeSelect.value = state.leadTime;
      if (featuredCheckbox) featuredCheckbox.checked = state.featuredOnly;
      if (sortSelect) sortSelect.value = state.sort;
      categoriesElement.querySelectorAll(".catalog-category").forEach((button) => {
        button.classList.toggle("is-active", button.dataset.category === state.category);
      });
      if (filterToggle) filterToggle.setAttribute("aria-expanded", String(Boolean(filterPanel && !filterPanel.hidden)));
    }

    function render() {
      syncControls();
      renderChips();
      renderRecent();
      renderQuerySummary();
      syncFilterCount();
      syncUrl();

      const visibleServices = getFilteredServices();
      grid.replaceChildren();
      if (countEl) countEl.textContent = `Hiển thị ${visibleServices.length} / ${services.length} mục`;

      const minVal = state.minPrice !== "" ? Number(state.minPrice) : null;
      const maxVal = state.maxPrice !== "" ? Number(state.maxPrice) : null;
      if (minVal !== null && maxVal !== null && minVal > maxVal) {
        status.textContent = "Giá tối thiểu không thể lớn hơn giá tối đa.";
        if (countEl) countEl.textContent = "";
        return;
      }
      status.textContent = "";

      if (!visibleServices.length) {
        const empty = document.createElement("p");
        empty.textContent = "Không có gói tiệc hoặc dịch vụ nào khớp với điều kiện tìm kiếm/bộ lọc.";
        grid.appendChild(empty);
        return;
      }

      visibleServices.forEach((service) => {
        const card = document.createElement("article");
        card.className = "service-card";
        const linkedProducts = getLinkedProducts(service.id);
        const sampleMenu = Array.isArray(service.sample_menu) ? service.sample_menu : [];
        const packages = Array.isArray(service.packages) ? service.packages : [];
        const menuItems = linkedProducts.length
          ? linkedProducts.map((p) => `${catalogEscape(p.name)} (${formatCatalogPrice(p.price)})`)
          : sampleMenu.slice(0, 3).map((item) => catalogEscape(item));
        const menu = menuItems.length ? menuItems.join("<br>") : "Chưa có món được liên kết.";
        const price = service.price_per_guest == null
          ? (packages[0]?.price != null ? `Từ ${formatCatalogPrice(packages[0].price)} / gói` : "Liên hệ")
          : `${formatCatalogPrice(service.price_per_guest)} / ${catalogEscape(service.unit || "khách")}`;
        const leadTime = Number(service.lead_time_hours);
        const packageNames = packages.map((item) => item.package_name || item.name).filter(Boolean);
        const detailHref = service.isCustomMenu
          ? "index.html#services"
          : `pages/service-detail/index.html?type=service&id=${encodeURIComponent(service.id)}`;
        const detailLabel = service.isCustomMenu ? "Xem gói tại trang chủ" : "Xem chi tiết";

        card.innerHTML = `
          <div class="service-image">
            <img src="${catalogEscape(catalogText(service.image_url, catalogFallbackImage))}" alt="${catalogEscape(service.name)}" loading="lazy">
          </div>
          <div class="service-card-content">
            <h3>${catalogEscape(service.name)}</h3>
            <p>${catalogEscape(service.description || "")}</p>
            <p><strong>Giá:</strong> ${price}</p>
            <p><strong>Tối thiểu:</strong> ${catalogEscape(service.min_guests || 1)} ${catalogEscape(service.unit || "khách")}</p>
            ${Number.isFinite(leadTime) && leadTime > 0 ? `<p><strong>Đặt trước:</strong> ${leadTime} giờ</p>` : ""}
            ${packageNames.length ? `<p><strong>Gói:</strong> ${catalogEscape(packageNames.join(", "))}</p>` : ""}
            <p><strong>Thực đơn liên kết:</strong><br>${menu}</p>
            <a href="${detailHref}" class="btn btn-primary">${detailLabel}</a>
          </div>
        `;
        grid.appendChild(card);
      });
    }

    categoriesElement.replaceChildren();
    const allButton = document.createElement("button");
    allButton.type = "button";
    allButton.className = "catalog-category";
    allButton.dataset.category = "all";
    allButton.textContent = "Tất cả sản phẩm";
    categoriesElement.appendChild(allButton);

    categories.forEach((category) => {
      const id = String(category.id);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "catalog-category";
      button.dataset.category = id;
      button.textContent = category.name;
      categoriesElement.appendChild(button);
    });

    categoriesElement.addEventListener("click", (e) => {
      const button = e.target.closest(".catalog-category");
      if (!button) return;
      state.category = button.dataset.category;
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

    leadTimeSelect?.addEventListener("change", () => {
      state.leadTime = leadTimeSelect.value;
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
      if (key === "leadTime") state.leadTime = "all";
      if (key === "featuredOnly") state.featuredOnly = false;
      if (key === "sort") state.sort = "default";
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
      state.pricePreset = "all";
      state.minPrice = "";
      state.maxPrice = "";
      state.guests = "";
      state.leadTime = "all";
      state.featuredOnly = false;
      state.sort = "default";
      render();
    });

    function closeFilterPanel() {
      if (filterPanel) filterPanel.hidden = true;
      if (filterToggle) filterToggle.setAttribute("aria-expanded", "false");
    }

    filterToggle?.addEventListener("click", () => {
      const isOpening = filterPanel?.hidden === true;
      if (filterPanel) filterPanel.hidden = !isOpening;
      filterToggle.setAttribute("aria-expanded", String(isOpening));
    });
    filterClose?.addEventListener("click", closeFilterPanel);
    filterApply?.addEventListener("click", closeFilterPanel);
    document.addEventListener("click", (event) => {
      if (filterControl && !filterControl.contains(event.target)) closeFilterPanel();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && filterPanel && !filterPanel.hidden) closeFilterPanel();
    });

    render();
  } catch (error) {
    status.textContent = error.message;
  }
}

document.addEventListener("DOMContentLoaded", loadCatalog);