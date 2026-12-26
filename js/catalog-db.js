"use strict";

const catalogFallbackImage = "images/hero.jpg";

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
  const amount = Number(value || 0);
  return amount.toLocaleString("vi-VN") + "đ";
}

async function loadCatalog() {
  const status = document.getElementById("catalog-status");
  const categoriesElement = document.getElementById("catalog-categories");
  const grid = document.getElementById("catalog-grid");
  if (!status || !categoriesElement || !grid) return;

  try {
    const response = await fetch("/api/catalog", { credentials: "include" });
    if (!response.ok) throw new Error("Không thể tải dữ liệu danh mục.");
    const payload = await response.json();
    const categories = Array.isArray(payload.categories) ? payload.categories : [];
    const services = Array.isArray(payload.services) ? payload.services : [];
    const products = Array.isArray(payload.products) ? payload.products : [];

    if (!categories.length) {
      status.textContent = "Chưa có danh mục trong cơ sở dữ liệu.";
      return;
    }

    status.textContent = "";
    let activeCategory = "all";

    function render() {
      const visibleServices = activeCategory === "all"
        ? services
        : services.filter((service) => String(service.category_id) === String(activeCategory));
      grid.replaceChildren();

      if (!visibleServices.length) {
        const empty = document.createElement("p");
        empty.textContent = "Danh mục này chưa có dịch vụ.";
        grid.appendChild(empty);
        return;
      }

      visibleServices.forEach((service) => {
        const card = document.createElement("article");
        card.className = "service-card";
        const linkedProducts = products.filter((product) =>
          product.serviceIds?.some((id) => String(id) === String(service.id))
        );
        const menu = linkedProducts.length
          ? linkedProducts.map((product) => `${catalogEscape(product.name)} (${formatCatalogPrice(product.price)})`).join("<br>")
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

    const allButton = document.createElement("button");
    allButton.type = "button";
    allButton.className = "category-tab active";
    allButton.dataset.category = "all";
    allButton.textContent = "Tất cả";
    categoriesElement.appendChild(allButton);

    categories.forEach((category) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "category-tab";
      button.dataset.category = String(category.id);
      button.textContent = category.name;
      categoriesElement.appendChild(button);
    });

    categoriesElement.addEventListener("click", (event) => {
      const button = event.target.closest(".category-tab");
      if (!button) return;
      categoriesElement.querySelectorAll(".category-tab").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      activeCategory = button.dataset.category;
      render();
    });

    render();
  } catch (error) {
    status.textContent = error.message;
  }
}

document.addEventListener("DOMContentLoaded", loadCatalog);
