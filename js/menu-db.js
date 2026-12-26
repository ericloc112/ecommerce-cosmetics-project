const TEAVENTO_MENU_ENDPOINTS = {
  categories: ["/api/categories", "/api/admin/categories"],
  services: ["/api/services", "/api/admin/services"],
  products: ["/api/products", "/api/admin/products"]
};

async function fetchFirstAvailable(endpoints) {
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data)) return data;
      if (Array.isArray(data?.data)) return data.data;
      if (Array.isArray(data?.items)) return data.items;
      if (Array.isArray(data?.products)) return data.products;
      if (Array.isArray(data?.services)) return data.services;
      if (Array.isArray(data?.categories)) return data.categories;
    } catch {}
  }
  return [];
}

function slugifyCategory(name = "") {
  return String(name)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function loadMenuFromDatabase() {
  const [categories, services, products] = await Promise.all([
    fetchFirstAvailable(TEAVENTO_MENU_ENDPOINTS.categories),
    fetchFirstAvailable(TEAVENTO_MENU_ENDPOINTS.services),
    fetchFirstAvailable(TEAVENTO_MENU_ENDPOINTS.products)
  ]);

  const activeProducts = products.filter((p) => p.is_active !== false);
  const activeServices = services.filter((s) => s.is_active !== false);

  const categoryMap = new Map();
  categories.forEach((c) => {
    const key = String(c.slug || c.id || slugifyCategory(c.name));
    categoryMap.set(key, {
      id: c.id ?? key,
      name: c.name || "Danh mục",
      slug: c.slug || key,
      items: []
    });
  });

  activeProducts.forEach((p) => {
    const catName = p.category || p.category_name || "Menu teabreak";
    const key = slugifyCategory(catName) || "menu-teabreak";
    if (!categoryMap.has(key)) {
      categoryMap.set(key, { id: key, name: catName, slug: key, items: [] });
    }
    categoryMap.get(key).items.push(p);
  });

  const catContainer = document.getElementById("menu-categories");
  if (catContainer && categoryMap.size > 0) {
    catContainer.replaceChildren();
    categoryMap.forEach((cat) => {
      const a = document.createElement("a");
      a.href = `pages/products/index.html?category=${encodeURIComponent(cat.slug)}`;
      a.textContent = cat.name;
      catContainer.appendChild(a);
    });
  }

  const serviceContainer = document.getElementById("nav-services-dropdown");
  if (serviceContainer && activeServices.length > 0) {
    serviceContainer.replaceChildren();
    activeServices.forEach((srv) => {
      const a = document.createElement("a");
      a.href = `pages/service-detail/index.html?type=service&id=${encodeURIComponent(srv.id)}`;
      a.textContent = srv.name || "Gói dịch vụ";
      serviceContainer.appendChild(a);
    });
  }

  return {
    categories: Array.from(categoryMap.values()),
    services: activeServices,
    products: activeProducts
  };
}

document.addEventListener("DOMContentLoaded", () => {
  loadMenuFromDatabase().catch(() => {});
});