// Dữ liệu chi tiết các gói tiệc TEAVENTO (lưu vào localStorage để đồng bộ với Admin & Review)
const DEFAULT_SERVICES_DETAIL = [
  {
    id: "tea-break-tet",
    name: "Tiệc Tea Break Ngày Tết",
    category: "Tea Break",
    basePrice: 120000,
    images: [
      "images/table-service.jpg",
      "images/corporate-event.jpg",
      "images/buffet.jpg"
    ],
    description:
      "Gói tiệc trà chiều thanh nhã kết hợp bánh mứt Tết truyền thống, trà thảo mộc cao cấp và trái cây tươi theo mùa, phù hợp cho hội nghị tổng kết cuối năm và gặp mặt đầu xuân.",
    variants: {
      scales: [
        { id: "s10", label: "10 – 20 khách", multiplier: 1, stock: 5 },
        { id: "s20", label: "20 – 50 khách", multiplier: 0.95, stock: 3 },
        { id: "s50", label: "Trên 50 khách (VIP)", multiplier: 0.9, stock: 0 } // Biến thể hết suất để test
      ],
      decors: [
        { id: "basic", label: "Trang trí Cơ bản (Khăn trải & hoa tươi)", extraFee: 0 },
        { id: "premium", label: "Trang trí Tết Cao cấp (Backdrop & tiểu cảnh)", extraFee: 1500000 }
      ]
    },
    reviews: [
      {
        author: "Chị Minh Anh",
        role: "HR Manager",
        rating: 5,
        comment: "Bánh mứt Tết ngon, trà thơm và đội ngũ setup đúng giờ trước sự kiện 30 phút.",
        date: "08/12/2026"
      },
      {
        author: "Anh Hoàng Nam",
        role: "Event Manager",
        rating: 4,
        comment: "Trình bày đẹp mắt, rất phù hợp cho buổi họp mặt tất niên văn phòng.",
        date: "09/12/2026"
      }
    ]
  },
  {
    id: "buffet-tat-nien",
    name: "Buffet Tất Niên Thịnh Vượng",
    category: "Buffet",
    basePrice: 350000,
    images: [
      "images/buffet.jpg",
      "images/corporate-event.jpg",
      "images/table-service.jpg"
    ],
    description:
      "Thực đơn Buffet 18 món khai vị, món chính đậm đà hương vị Tết Việt và tráng miệng cao cấp dành cho tiệc Year End Party doanh nghiệp.",
    variants: {
      scales: [
        { id: "s10", label: "10 – 20 khách", multiplier: 1, stock: 4 },
        { id: "s20", label: "20 – 50 khách", multiplier: 0.95, stock: 2 },
        { id: "s50", label: "Trên 50 khách (VIP)", multiplier: 0.9, stock: 2 }
      ],
      decors: [
        { id: "basic", label: "Trang trí Cơ bản", extraFee: 0 },
        { id: "premium", label: "Trang trí Tết Cao cấp", extraFee: 2000000 }
      ]
    },
    reviews: [
      {
        author: "Chị Thanh Vy",
        role: "Office Manager",
        rating: 5,
        comment: "Món ăn nóng hổi, nhân viên phục vụ tận tình suốt buổi tiệc.",
        date: "07/12/2026"
      }
    ]
  },
  {
    id: "finger-food-khai-xuan",
    name: "Finger Food Khai Xuân",
    category: "Finger Food",
    basePrice: 180000,
    images: ["images/corporate-event.jpg", "images/table-service.jpg"],
    description:
      "Các món ăn nhẹ tinh tế cầm tay tiện lợi cho tiệc đứng giao lưu, ra mắt sản phẩm đầu năm và lễ khai trương.",
    variants: {
      scales: [
        { id: "s10", label: "10 – 20 khách", multiplier: 1, stock: 6 },
        { id: "s20", label: "20 – 50 khách", multiplier: 0.95, stock: 4 },
        { id: "s50", label: "Trên 50 khách (VIP)", multiplier: 0.9, stock: 1 }
      ],
      decors: [
        { id: "basic", label: "Trang trí Cơ bản", extraFee: 0 },
        { id: "premium", label: "Trang trí Tết Cao cấp", extraFee: 1500000 }
      ]
    },
    reviews: []
  },
  {
    id: "gala-dinner-2027",
    name: "Gala Dinner Xuân An Khang",
    category: "Gala Dinner",
    basePrice: 520000,
    images: ["images/buffet.jpg", "images/corporate-event.jpg"],
    description:
      "Tiệc bàn tròn sang trọng 8 món đặc sản cùng dịch vụ âm thanh, ánh sáng và MC chuyên nghiệp cho đêm Gala doanh nghiệp.",
    variants: {
      scales: [
        { id: "s10", label: "10 – 20 khách", multiplier: 1, stock: 2 },
        { id: "s20", label: "20 – 50 khách", multiplier: 0.95, stock: 2 },
        { id: "s50", label: "Trên 50 khách (VIP)", multiplier: 0.9, stock: 1 }
      ],
      decors: [
        { id: "basic", label: "Trang trí Cơ bản", extraFee: 0 },
        { id: "premium", label: "Trang trí Tết Cao cấp", extraFee: 3000000 }
      ]
    },
    reviews: []
  }
];

function getServicesData() {
  const saved = localStorage.getItem("teavento_services_detail");
  if (!saved) {
    localStorage.setItem("teavento_services_detail", JSON.stringify(DEFAULT_SERVICES_DETAIL));
    return DEFAULT_SERVICES_DETAIL;
  }
  return JSON.parse(saved);
}

function saveServicesData(data) {
  localStorage.setItem("teavento_services_detail", JSON.stringify(data));
}

function formatVND(amount) {
  return Number(amount).toLocaleString("vi-VN") + "đ";
}

let currentService = null;
let selectedScaleId = "s10";
let selectedDecorId = "basic";
let selectedRating = 5;

document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const serviceId = params.get("id") || "tea-break-tet";
  const allServices = getServicesData();
  currentService = allServices.find((s) => s.id === serviceId) || allServices[0];

  renderServiceDetail();
  renderRelatedServices(allServices);
  setupRatingStars();
  setupReviewForm();
});

function renderServiceDetail() {
  document.getElementById("detail-category").textContent = currentService.category;
  document.getElementById("detail-title").textContent = currentService.name;
  document.getElementById("detail-desc").textContent = currentService.description;

  // Album ảnh
  const mainImg = document.getElementById("main-gallery-img");
  const thumbContainer = document.getElementById("gallery-thumbs");
  mainImg.src = currentService.images[0];
  thumbContainer.innerHTML = currentService.images
    .map(
      (img, idx) => `
      <img src="${img}" alt="Ảnh ${idx + 1}" 
           class="thumb-item ${idx === 0 ? "active" : ""}"
           onclick="changeMainImage('${img}', this)" />`
    )
    .join("");

  // Biến thể quy mô khách
  const scaleContainer = document.getElementById("variant-scales");
  scaleContainer.innerHTML = currentService.variants.scales
    .map(
      (sc) => `
      <button type="button" 
              class="variant-btn ${sc.id === selectedScaleId ? "active" : ""} ${sc.stock === 0 ? "out-of-stock" : ""}"
              onclick="selectScale('${sc.id}')">
        ${sc.label} ${sc.stock === 0 ? "(Hết suất)" : `(Còn ${sc.stock} suất)`}
      </button>`
    )
    .join("");

  // Biến thể gói trang trí
  const decorContainer = document.getElementById("variant-decors");
  decorContainer.innerHTML = currentService.variants.decors
    .map(
      (dc) => `
      <button type="button" 
              class="variant-btn ${dc.id === selectedDecorId ? "active" : ""}"
              onclick="selectDecor('${dc.id}')">
        ${dc.label} ${dc.extraFee > 0 ? `(+${formatVND(dc.extraFee)})` : "(Miễn phí)"}
      </button>`
    )
    .join("");

  updatePriceAndStock();
  renderReviews();
}

function changeMainImage(src, el) {
  document.getElementById("main-gallery-img").src = src;
  document.querySelectorAll(".thumb-item").forEach((img) => img.classList.remove("active"));
  el.classList.add("active");
}

function selectScale(scaleId) {
  selectedScaleId = scaleId;
  renderServiceDetail();
}

function selectDecor(decorId) {
  selectedDecorId = decorId;
  renderServiceDetail();
}

function updatePriceAndStock() {
  const scale = currentService.variants.scales.find((s) => s.id === selectedScaleId);
  const decor = currentService.variants.decors.find((d) => d.id === selectedDecorId);

  const unitPrice = Math.round(currentService.basePrice * scale.multiplier);
  document.getElementById("detail-unit-price").textContent = `${formatVND(unitPrice)} / khách`;
  document.getElementById("detail-decor-fee").textContent =
    decor.extraFee > 0 ? `+ ${formatVND(decor.extraFee)} phí trang trí` : "Đã bao gồm trang trí cơ bản";

  const bookBtn = document.getElementById("btn-book-now");
  const stockStatus = document.getElementById("stock-status-msg");

  if (scale.stock <= 0) {
    bookBtn.disabled = true;
    bookBtn.textContent = "Hết suất phục vụ";
    bookBtn.style.opacity = "0.5";
    bookBtn.style.cursor = "not-allowed";
    stockStatus.innerHTML = `<span style="color:#b91c1c;font-weight:600;">Rất tiếc, khung quy mô này đã hết suất nhận tiệc. Vui lòng chọn quy mô khác!</span>`;
  } else {
    bookBtn.disabled = false;
    bookBtn.textContent = "Đặt gói tiệc này ngay";
    bookBtn.style.opacity = "1";
    bookBtn.style.cursor = "pointer";
    stockStatus.innerHTML = `<span style="color:#15803d;font-weight:600;">Sẵn sàng phục vụ (Còn ${scale.stock} suất trong ngày)</span>`;
    bookBtn.onclick = () => {
      // Lưu gói đã chọn để trang Đặt tiệc tự động nhận diện
      localStorage.setItem(
        "teavento_selected_package",
        JSON.stringify({
          serviceId: currentService.id,
          serviceName: currentService.name,
          scaleLabel: scale.label,
          decorLabel: decor.label,
          unitPrice: unitPrice,
          decorFee: decor.extraFee
        })
      );
      window.location.href = "pages/booking/index.html";
    };
  }
}

function renderReviews() {
  const reviews = currentService.reviews || [];
  const listEl = document.getElementById("review-list");
  const summaryEl = document.getElementById("rating-summary");

  if (reviews.length === 0) {
    summaryEl.textContent = "Chưa có đánh giá (0.0 ★)";
    listEl.innerHTML = "<p>Hãy là khách hàng đầu tiên đánh giá gói tiệc này!</p>";
    return;
  }

  const avg = (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1);
  summaryEl.textContent = `${avg} / 5.0 ★ (${reviews.length} đánh giá)`;

  listEl.innerHTML = reviews
    .map(
      (r) => `
      <div class="review-card">
        <div class="review-header">
          <strong>${r.author}</strong> <span>(${r.role || "Khách doanh nghiệp"})</span>
          <span class="review-stars">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</span>
        </div>
        <p>${r.comment}</p>
        <small style="color:#777;">Ngày đánh giá: ${r.date}</small>
      </div>`
    )
    .join("");
}

function setupRatingStars() {
  const stars = document.querySelectorAll("#star-selector span");
  stars.forEach((star) => {
    star.addEventListener("click", () => {
      selectedRating = Number(star.dataset.value);
      stars.forEach((s) => {
        s.style.color = Number(s.dataset.value) <= selectedRating ? "#d97706" : "#ccc";
      });
    });
  });
}

function setupReviewForm() {
  const form = document.getElementById("review-form");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const author = document.getElementById("rev-author").value.trim();
    const role = document.getElementById("rev-role").value.trim();
    const comment = document.getElementById("rev-comment").value.trim();

    if (!author || !comment) {
      alert("Vui lòng nhập đầy đủ Họ tên và Nội dung đánh giá!");
      return;
    }

    const newReview = {
      author,
      role: role || "Khách hàng",
      rating: selectedRating,
      comment,
      date: new Date().toLocaleDateString("vi-VN")
    };

    const allServices = getServicesData();
    const idx = allServices.findIndex((s) => s.id === currentService.id);
    allServices[idx].reviews.unshift(newReview);
    saveServicesData(allServices);
    currentService = allServices[idx];

    form.reset();
    renderReviews();
    alert("Cảm ơn bạn đã gửi đánh giá dịch vụ TEAVENTO!");
  });
}

function renderRelatedServices(allServices) {
  const related = allServices.filter((s) => s.id !== currentService.id).slice(0, 3);
  const grid = document.getElementById("related-services-grid");
  grid.innerHTML = related
    .map(
      (item) => `
      <article class="service-card" style="padding:16px;border:1px solid #eee;border-radius:12px;background:#fff;">
        <div class="service-image" style="height:180px;overflow:hidden;border-radius:8px;margin-bottom:12px;">
          <img src="${item.images[0]}" alt="${item.name}" style="width:100%;height:100%;object-fit:cover;">
        </div>
        <span style="font-size:12px;color:#8b1e24;font-weight:600;">${item.category}</span>
        <h3 style="margin:6px 0;font-size:18px;">${item.name}</h3>
        <p style="font-weight:700;color:#b45309;margin-bottom:12px;">Từ ${formatVND(item.basePrice)} / khách</p>
        <a href="pages/service-detail/index.html?id=${item.id}" class="btn btn-outline" style="width:100%;text-align:center;">Xem chi tiết</a>
      </article>`
    )
    .join("");
}