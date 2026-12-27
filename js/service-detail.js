const CART_STORAGE_KEY = "teavento_cart";
const BOOKING_DRAFT_KEY = "teavento_booking_draft";
const API_ENDPOINTS = ["/api/admin/products", "/api/products"];

function formatVND(amount) {
  return Number(amount || 0).toLocaleString("vi-VN") + "đ";
}

function getSafeImageUrl(imageUrl) {
  if (typeof imageUrl !== "string" || !imageUrl.trim()) return null;

  try {
    const url = new URL(imageUrl.trim(), window.location.origin);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function setServiceImage(image, placeholder, imageUrl, alt) {
  const safeUrl = getSafeImageUrl(imageUrl);
  if (image) {
    image.hidden = !safeUrl;
    image.style.display = safeUrl ? "block" : "none";
    image.alt = alt || "Ảnh sản phẩm";
    image.src = safeUrl || "";
  }
  if (placeholder) {
    placeholder.hidden = Boolean(safeUrl);
    placeholder.style.display = safeUrl ? "none" : "flex";
  }
}

function normalizeProduct(item) {
  const unitPrice = Number(item.price ?? item.price_per_guest ?? 0);
  const stock = item.stock_quantity ?? item.min_guests ?? null;
  const rawGallery = Array.isArray(item.gallery) ? item.gallery : [];
  const gallery = (rawGallery.length ? rawGallery : [item.image_url])
    .map((src) => getSafeImageUrl(src))
    .filter(Boolean);

  return {
    id: item.id,
    code: item.product_code || String(item.id),
    name: item.name || "Sản phẩm TEAVENTO",
    description: item.description || "Chưa có mô tả cho sản phẩm này.",
    category: item.category || item.category_name || "Menu teabreak",
    price: unitPrice,
    stockQuantity: stock,
    imageUrl: gallery[0] || "",
    gallery,
    isActive: item.is_active !== false,
    isFeatured: Boolean(item.is_featured),
    unitLabel: item.unit_label || "1 set"
  };
}

function extractProductsList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.products)) return payload.products;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

async function fetchProducts() {
  for (const endpoint of API_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, { credentials: "include" });
      if (!response.ok) continue;
      const payload = await response.json();
      const list = extractProductsList(payload)
        .map(normalizeProduct)
        .filter((item) => item.isActive);
      if (list.length > 0) return list;
    } catch {
      // Thử endpoint kế tiếp
    }
  }
  return [];
}

function renderGallery(product) {
  const mainImage = document.getElementById("main-gallery-img");
  const placeholder = document.getElementById("main-gallery-placeholder");
  const thumbsWrap = document.getElementById("gallery-thumbs");

  setServiceImage(mainImage, placeholder, product.imageUrl, product.name);
  if (!thumbsWrap) return;

  thumbsWrap.replaceChildren();

  const rawImages = Array.isArray(product.gallery) && product.gallery.length
    ? product.gallery
    : [product.imageUrl];

  const images = rawImages
    .map((src) => getSafeImageUrl(src))
    .filter(Boolean);

  if (images.length === 0) {
    thumbsWrap.style.display = "none";
    return;
  }

  thumbsWrap.style.display = "flex";
  thumbsWrap.style.gap = "10px";
  thumbsWrap.style.flexWrap = "wrap";

  images.forEach((src, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "thumb-btn" + (index === 0 ? " active" : "");
    btn.style.cssText =
      "width:68px;height:68px;padding:0;border:2px solid transparent;border-radius:8px;overflow:hidden;cursor:pointer;background:#fff;";
    if (index === 0) btn.style.borderColor = "#8b1e24";

    const img = document.createElement("img");
    img.src = src;
    img.alt = `${product.name} - ảnh ${index + 1}`;
    img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";

    img.onerror = () => {
      btn.remove();
      if (thumbsWrap.children.length === 0) {
        thumbsWrap.style.display = "none";
      }
    };

    btn.addEventListener("click", () => {
      setServiceImage(mainImage, placeholder, src, product.name);
      thumbsWrap.querySelectorAll(".thumb-btn").forEach((el) => {
        el.classList.remove("active");
        el.style.borderColor = "transparent";
      });
      btn.classList.add("active");
      btn.style.borderColor = "#8b1e24";
    });

    btn.appendChild(img);
    thumbsWrap.appendChild(btn);
  });
}

function addToCart(product, quantity) {
  let cart = [];
  try {
    const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
    if (Array.isArray(saved)) cart = saved;
  } catch {
    cart = [];
  }

  const existing = cart.find((entry) =>
    (entry.type === "product" ||
      (!entry.type && entry.price != null && entry.quantity != null)) &&
    String(entry.id) === String(product.id)
  );
  if (existing) {
    existing.quantity = Number(existing.quantity || 0) + quantity;
  } else {
    cart.push({
      id: product.id,
      type: "product",
      productId: product.id,
      code: product.code,
      name: product.name,
      category: product.category,
      price: product.price,
      imageUrl: product.imageUrl || "",
      unitLabel: product.unitLabel,
      quantity,
      selected: true
    });
  }

  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function renderRelatedProducts(products, currentProduct) {
  const section = document.getElementById("related-services-section");
  const grid = document.getElementById("related-services-grid");
  if (!section || !grid) return;

  const others = products
    .filter((item) => String(item.id) !== String(currentProduct.id))
    .slice(0, 3);

  grid.replaceChildren();

  if (!others.length) {
    section.hidden = true;
    return;
  }

  section.hidden = false;

  others.forEach((item) => {
    const card = document.createElement("a");
    card.href = `pages/service-detail/index.html?id=${encodeURIComponent(item.id)}`;
    card.className = "service-card";
    card.style.cssText =
      "display:block;text-decoration:none;color:inherit;border:1px solid #eee;border-radius:12px;padding:12px;background:#fff;";

    const safeImg = getSafeImageUrl(item.imageUrl);
    if (safeImg) {
      const img = document.createElement("img");
      img.src = safeImg;
      img.alt = item.name;
      img.style.cssText = "width:100%;height:150px;object-fit:cover;border-radius:8px;display:block;";
      img.onerror = () => img.remove();
      card.appendChild(img);
    } else {
      const box = document.createElement("div");
      box.textContent = "Chưa có hình ảnh";
      box.style.cssText =
        "height:150px;border-radius:8px;background:#f7f3f0;color:#888;display:flex;align-items:center;justify-content:center;font-size:14px;";
      card.appendChild(box);
    }

    const title = document.createElement("div");
    title.textContent = item.name;
    title.style.cssText = "margin-top:10px;font-weight:600;";

    const price = document.createElement("div");
    price.textContent = `${formatVND(item.price)} / ${item.unitLabel}`;
    price.style.cssText = "margin-top:4px;color:#8b1e24;font-weight:700;";

    card.appendChild(title);
    card.appendChild(price);
    grid.appendChild(card);
  });
}

function renderProductDetail(product, allProducts) {
  const statusEl = document.getElementById("service-detail-status");
  const contentEl = document.getElementById("service-detail-content");

  if (statusEl) statusEl.hidden = true;
  if (contentEl) contentEl.hidden = false;

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText("detail-category", product.category);
  const featuredEl = document.getElementById("detail-featured");
  if (featuredEl) featuredEl.hidden = !product.isFeatured;

  setText("detail-title", product.name);
  setText("detail-desc", product.description);
  setText("detail-unit-price", formatVND(product.price));
  setText("detail-unit-label", product.unitLabel);
  setText(
    "detail-min-guests",
    product.stockQuantity !== null ? `Còn lại: ${product.stockQuantity} set` : ""
  );

  renderGallery(product);
  renderRelatedProducts(allProducts, product);

  const qtyInput = document.getElementById("detail-qty");
  const minusBtn = document.getElementById("qty-minus");
  const plusBtn = document.getElementById("qty-plus");
  const addBtn = document.getElementById("btn-add-to-cart");
  const bookBtn = document.getElementById("btn-book-now");

  const maxStock =
    typeof product.stockQuantity === "number" && product.stockQuantity > 0
      ? product.stockQuantity
      : 999;

  const getQty = () => {
    const val = parseInt(qtyInput?.value || "1", 10);
    return Number.isFinite(val) && val >= 1 ? Math.min(val, maxStock) : 1;
  };

  if (qtyInput) qtyInput.value = "1";

  minusBtn?.addEventListener("click", () => {
    if (!qtyInput) return;
    qtyInput.value = String(Math.max(1, getQty() - 1));
  });

  plusBtn?.addEventListener("click", () => {
    if (!qtyInput) return;
    qtyInput.value = String(Math.min(maxStock, getQty() + 1));
  });

  addBtn?.addEventListener("click", () => {
    const qty = getQty();
    addToCart(product, qty);
    if (addBtn) {
      const oldText = addBtn.textContent;
      addBtn.textContent = `Đã thêm ${qty} set vào giỏ hàng`;
      setTimeout(() => {
        addBtn.textContent = oldText;
      }, 1500);
    }
  });

  bookBtn?.addEventListener("click", () => {
    const qty = getQty();
    addToCart(product, qty);
    localStorage.setItem(
      BOOKING_DRAFT_KEY,
      JSON.stringify({ productId: product.id, quantity: qty })
    );
    window.location.href = "pages/booking/index.html";
  });
}

async function initServiceDetailPage() {
  const statusEl = document.getElementById("service-detail-status");
  const products = await fetchProducts();

  if (!products.length) {
    if (statusEl) {
      statusEl.textContent = "Không tải được dữ liệu sản phẩm từ máy chủ.";
    }
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get("id");
  const selected =
    products.find(
      (item) =>
        String(item.id) === String(requestedId) ||
        String(item.code) === String(requestedId)
    ) || products[0];

  renderProductDetail(selected, products);
}

document.addEventListener("DOMContentLoaded", initServiceDetailPage);