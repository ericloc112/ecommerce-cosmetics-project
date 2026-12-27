// ==========================================
// TEAVENTO - JAVASCRIPT
// ==========================================
"use strict";

// ==========================================
// 01. SERVICE DATABASE
// ==========================================

const fallbackServices = [
    {
        
                id: "tea-break",
        name: "Tea Break ngày Tết",
        image: "images/tet-tea-break.jpg",
        description: "Tiệc trà đầu xuân với bánh ngọt, trái cây và thức uống được trình bày sang trọng.",
        minimum: 20,
        leadTime: "48 giờ",
        unit: "khách",
        menu: [
            "Bánh tart trái cây",
            "Bánh croissant",
            "Mini sandwich",
            "Macaron",
            "Trái cây theo mùa",
            "Trà hoa và cà phê",
            "Nước ép trái cây"
        ],
        packages: [
            { name: "Basic", price: 149000 },
            { name: "Premium", price: 199000 },
            { name: "Luxury", price: 249000 }
        ]
    },
    {
        id: "buffet",
        name: "Buffet tất niên",
        image: "images/tet-buffet.jpg",
        description: "Tiệc buffet cuối năm với thực đơn Á - Âu đa dạng, phù hợp cho doanh nghiệp.",
        minimum: 30,
        leadTime: "72 giờ",
        unit: "khách",
        menu: [
            "Gỏi tôm thịt",
            "Salad khai vị",
            "Súp hải sản",
            "Bò sốt tiêu đen",
            "Tôm nướng bơ tỏi",
            "Gà quay mật ong",
            "Cơm chiên hải sản",
            "Bánh ngọt và trái cây",
            "Nước uống"
        ],
        packages: [
            { name: "Basic", price: 379000 },
            { name: "Premium", price: 499000 },
            { name: "Luxury", price: 599000 }
        ]
    },
    {
        id: "canape",
        name: "Finger Food cao cấp",
        image: "images/tet-finger-food.jpg",
        description: "Tiệc nhẹ sang trọng dành cho các buổi gặp gỡ, giao lưu và tổng kết cuối năm.",
        minimum: 30,
        leadTime: "48 giờ",
        unit: "khách",
        menu: [
            "Mini burger bò",
            "Canapé cá hồi",
            "Tart tôm sốt kem",
            "Bánh mì nướng phô mai",
            "Xiên gà nướng",
            "Trái cây tươi",
            "Mocktail trái cây"
        ],
        packages: [
            { name: "Basic", price: 199000 },
            { name: "Premium", price: 269000 },
            { name: "Luxury", price: 359000 }
        ]
    },
    {
        id: "fine-dining",
        name: "Gala Dinner",
        image: "images/tet-gala-dinner.jpg",
        description: "Tiệc tối cao cấp dành cho lễ vinh danh, tri ân đối tác và sự kiện cuối năm.",
        minimum: 30,
        leadTime: "5 ngày",
        unit: "khách",
        menu: [
            "Salad cá hồi",
            "Súp kem nấm",
            "Bò bít tết sốt vang",
            "Tôm nướng phô mai",
            "Cá hồi áp chảo",
            "Rau củ nướng",
            "Bánh mousse",
            "Thức uống"
        ],
        packages: [
            { name: "Basic", price: 599000 },
            { name: "Premium", price: 799000 },
            { name: "Luxury", price: 999000 }
        ]
    },
    {
        id: "table-service",
        name: "Tiệc khai xuân",
        image: "images/tet-khai-xuan.jpg",
        description: "Bữa tiệc đầu năm mang hương vị Tết truyền thống, cầu chúc một năm mới thịnh vượng.",
        minimum: 30,
        leadTime: "72 giờ",
        unit: "khách",
        menu: [
            "Bánh chưng và bánh tét",
            "Gỏi ngó sen tôm thịt",
            "Chả giò vàng giòn",
            "Thịt kho trứng",
            "Gà hấp lá chanh",
            "Canh khổ qua",
            "Dưa món",
            "Mứt Tết và trái cây",
            "Trà và nước uống"
        ],
        packages: [
            { name: "Basic", price: 249000 },
            { name: "Premium", price: 399000 },
            { name: "Luxury", price: 549000 }
        ]
    },
    {
        id: "lunch-box",
        name: "Hộp quà Tết doanh nghiệp",
        image: "images/tet-gift-box.jpg",
        description: "Hộp quà Tết sang trọng dành tặng nhân viên, khách hàng và đối tác.",
        minimum: 10,
        leadTime: "5 ngày",
        unit: "hộp",
        menu: [
            "Trà cao cấp",
            "Hạt điều rang",
            "Hạt hạnh nhân",
            "Bánh quy bơ",
            "Mứt trái cây",
            "Thiệp chúc Tết",
            "Hộp quà cao cấp"
        ],
        packages: [
            { name: "Basic", price: 299000 },
            { name: "Premium", price: 499000 },
            { name: "Luxury", price: 799000 }
        ]
    },
    {
               id: "corporate-event",
        name: "Year End Party",
        image: "images/tet-year-end-party.jpg",
        description: "Giải pháp tiệc tất niên trọn gói giúp doanh nghiệp tổng kết năm và gắn kết đội ngũ.",
        minimum: 50,
        leadTime: "7 ngày",
        unit: "khách",
        menu: [
            "Tiệc chào đón",
            "Welcome Drink",
            "Finger Food",
            "Buffet Á - Âu",
            "Hải sản và món nướng",
            "Bánh ngọt tráng miệng",
            "Thức uống",
            "Trang trí khu vực tiệc theo concept Tết"
        ],
        packages: [
            { name: "Basic", price: 399000 },
            { name: "Premium", price: 599000 },
            { name: "Luxury", price: 899000 }
        ]
    },
    {
        id: "tet-bento-loc-xuan",
        categorySlug: "lunch-box",
        name: "Bento Lộc Xuân Văn Phòng",
        image: "images/lunch-box.jpg",
        description: "Hộp cơm đầu năm chia phần riêng cho từng khách, gồm cơm thơm, món mặn, rau củ, món Tết và trái cây; phù hợp buổi họp khai xuân tại văn phòng.",
        minimum: 10,
        leadTime: "24 giờ",
        unit: "khách",
        menu: [
            "Cơm gạo thơm",
            "Gà nướng mật ong",
            "Rau củ theo mùa",
            "Dưa món",
            "Trái cây tráng miệng"
        ],
        packages: [
            { name: "Basic", price: 129000, description: "Cơm gạo thơm, gà nướng mật ong, rau củ, dưa món và trái cây." },
            { name: "Premium", price: 169000, description: "Thêm món cuốn khai vị và canh nóng theo mùa." },
            { name: "Luxury", price: 219000, description: "Thêm món cá, món cuốn cao cấp và trái cây tuyển chọn." }
        ]
    },
    {
        id: "tet-hotpot-sum-vay",
        categorySlug: "buffet",
        name: "Lẩu Tết Sum Vầy",
        image: "images/tet-hotpot.svg",
        description: "Tiệc lẩu tại bàn với nước dùng nấu mới, thịt và rau theo mùa; tạo trải nghiệm quây quần cho gia đình hoặc nhóm đồng nghiệp đầu xuân.",
        minimum: 10,
        leadTime: "48 giờ",
        unit: "khách",
        menu: [
            "Nước lẩu gà nấm",
            "Thịt bò và hải sản",
            "Nấm, rau xanh và đậu hũ",
            "Mì và bún tươi",
            "Trái cây tráng miệng"
        ],
        packages: [
            { name: "Basic", price: 289000, description: "Nước lẩu gà nấm, thịt bò, rau xanh, nấm và mì/bún." },
            { name: "Premium", price: 369000, description: "Thêm hải sản chọn lọc, món khai vị và tráng miệng." },
            { name: "Luxury", price: 469000, description: "Thêm hải sản cao cấp, bò tuyển chọn và phục vụ tại bàn." }
        ]
    }
];

let services = [];

// ==========================================
// 02. DOM ELEMENTS
// ==========================================

const $ = id => document.getElementById(id);

const serviceGrid = $("serviceGrid");
const noResults = $("noResults");

const bookingForm = $("bookingForm");
const serviceSelect = $("serviceSelect");
const packageSelect = $("packageSelect");
const guestCount = $("guestCount");
const eventDate = $("eventDate");

const serviceModal = $("serviceModal");
const confirmationModal = $("confirmationModal");
const historyModal = $("historyModal");

const STORAGE_KEY = "teavento_bookings_v1";

let pendingBooking = null;
let currentLanguage = "vi";
let toastTimer;

// ==========================================
// 03. UTILITY FUNCTIONS
// ==========================================

function formatCurrency(amount) {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND"
    }).format(amount);
}

function formatDate(date) {
    if (!date) return "";

    const parts = date.split("-");

    if (parts.length !== 3) return date;

    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getToday() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1)
        .padStart(2, "0");
    const day = String(today.getDate())
        .padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// Ngăn dữ liệu người dùng trở thành mã HTML
function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function normalizeText(text) {
    return String(text)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");
}

function showToast(message, type = "success") {
    const toast = $("toast");

    clearTimeout(toastTimer);

    toast.textContent = message;
    toast.className = `toast show ${type}`;

    toastTimer = setTimeout(() => {
        toast.className = "toast";
    }, 3500);
}

function getService(id) {
    return services.find(service => service.id === id);
}

function getPackageOptionValue(item) {
    return item.id != null ? `id:${item.id}` : `name:${item.name}`;
}

function findServicePackage(service, packageId, packageName) {
    if (packageId != null && String(packageId).trim()) {
        return service.packages.find(
            item => item.id != null && String(item.id) === String(packageId)
        ) || null;
    }

    if (!packageName) return null;
    const matches = service.packages.filter(item => item.name === packageName);
    return matches.length === 1 ? matches[0] : null;
}

function getSelectedPackage() {
    const service = getService(serviceSelect.value);

    if (!service) return null;

    const selectedValue = packageSelect.value;
    if (selectedValue.startsWith("id:")) {
        return findServicePackage(service, selectedValue.slice(3), null);
    }
    if (selectedValue.startsWith("name:")) {
        return findServicePackage(service, null, selectedValue.slice(5));
    }
    return null;
}

// ==========================================
// 04. DISPLAY SERVICES
// ==========================================

function renderServices(data = services) {

    if (!serviceGrid || !noResults) return;
    serviceGrid.innerHTML = "";

    noResults.hidden = data.length !== 0;
    if (!data.length && !noResults.textContent.trim()) {
        noResults.textContent = "Chưa có dịch vụ khả dụng.";
    }

    data.forEach(service => {

        const card = document.createElement("article");

        const firstPackage = service.packages[0];
        const price = firstPackage ? Number(firstPackage.price) : Number(service.pricePerGuest);
        card.className = "service-card";

        card.innerHTML = `
            <div class="service-image">
                ${service.image
                    ? `<img src="${escapeHTML(service.image)}" alt="${escapeHTML(service.name)}" loading="lazy">`
                    : '<div class="service-image-empty" aria-hidden="true"></div>'}
                ${service.badge
                    ? `<span class="service-badge">${escapeHTML(service.badge)}</span>`
                    : ""}
            </div>

            <div class="service-content">

                <h3>${escapeHTML(service.name)}</h3>

                <p class="service-description">
                    ${escapeHTML(service.description)}
                </p>

                <div class="service-minimum">
                    <i class="fa-solid fa-users"></i>
                    Tối thiểu ${Number(service.minimum) || 1} ${escapeHTML(service.unit || "khách")}
                </div>

                <div class="service-leadtime">
                    <i class="fa-solid fa-clock"></i>
                    ${service.leadTime
                        ? `Đặt trước ${escapeHTML(service.leadTime)}`
                        : "Thời gian đặt trước chưa cập nhật"}
                </div>

                <div class="service-price">
                    ${Number.isFinite(price) && price > 0
                        ? `Từ ${formatCurrency(price)}/${escapeHTML(service.unit || "khách")}`
                        : "Giá chưa cập nhật"}
                </div>

                <div class="service-actions">

                    <button
                        type="button"
                        class="btn btn-secondary"
                        data-action="detail"
                        data-id="${escapeHTML(service.id)}"
                    >
                        Xem thực đơn
                    </button>

                    <button
                        type="button"
                        class="btn btn-primary"
                        data-action="book"
                        data-id="${escapeHTML(service.id)}"
                    >
                        ${service.unit === "hộp" ? "Đặt quà ngay" : "Đặt tiệc ngay"}
                    </button>

                </div>

            </div>
        `;

        serviceGrid.appendChild(card);
    });
}

// ==========================================
// 06. SERVICE DETAIL
// ==========================================

function openServiceDetail(id) {

    const service = getService(id);

    if (!service) return;
    const firstPackagePrice = Number(
        service.packages[0]?.price ?? service.pricePerGuest
    );

    $("serviceDetail").innerHTML = `

        <div class="tet-detail-image">
            ${service.image
                ? `<img src="${escapeHTML(service.image)}" alt="${escapeHTML(service.name)}">`
                : '<div class="service-image-empty" aria-hidden="true"></div>'}
            ${service.badge
                ? `<span class="tet-detail-badge">${escapeHTML(service.badge)}</span>`
                : ""}
        </div>

        <div class="tet-detail-intro">

            <h2>${escapeHTML(service.name)}</h2>

            <p>${escapeHTML(service.description)}</p>

        </div>

        <div class="tet-detail-info">

            <div class="tet-info-item">

                <i class="fa-solid fa-users"></i>

                <strong>
                    ${Number(service.minimum) || 1} ${escapeHTML(service.unit || "khách")}
                </strong>

                <span>Số lượng tối thiểu</span>

            </div>

            <div class="tet-info-item">

                <i class="fa-solid fa-clock"></i>

                <strong>
                    ${service.leadTime
                        ? escapeHTML(service.leadTime)
                        : "Chưa cập nhật"}
                </strong>

                <span>Thời gian đặt trước</span>

            </div>

            <div class="tet-info-item">

                <i class="fa-solid fa-wallet"></i>

                <strong>
                    ${Number.isFinite(firstPackagePrice) && firstPackagePrice > 0
                        ? formatCurrency(firstPackagePrice)
                        : "Chưa cập nhật"}
                </strong>

                <span>Giá từ mỗi ${service.unit || "khách"}</span>

            </div>

        </div>
        <h3 class="tet-detail-heading">
    <i class="fa-solid fa-utensils"></i>
    Thực đơn tham khảo
</h3>

<ul class="tet-menu-list">
    ${service.menu.map(item => {
        const product = (window.teaventoHomepageData?.products || [])
            .find((candidate) => candidate.name === item);
        const detailUrl = product
            ? `pages/service-detail/index.html?type=product&id=${encodeURIComponent(product.id)}`
            : `pages/service-detail/index.html?type=service&id=${encodeURIComponent(service.id)}&menu=${encodeURIComponent(item)}`;
        return `
            <li>
                <i class="fa-solid fa-circle-check"></i>
                <a href="${detailUrl}" style="color:inherit;text-decoration:underline;text-decoration-style:dotted;">${escapeHTML(item)}</a>
            </li>
        `;
    }).join("")}
</ul>

<h3 class="tet-detail-heading">
    <i class="fa-solid fa-gift"></i>
    Lựa chọn gói dịch vụ
</h3>

<div class="package-grid tet-package-grid">

    ${service.packages.map(item => `

        <article class="package-card ${item.is_recommended ? "featured-package" : ""}">

            ${item.is_recommended ? `
                <span class="package-badge">
                    GÓI ĐỀ XUẤT
                </span>
            ` : ""}

            <h4>${escapeHTML(item.name)}</h4>

            <p class="package-price">
                ${formatCurrency(item.price)}
            </p>

            <p class="package-unit">
                /${escapeHTML(service.unit || "khách")}
            </p>

            <p class="package-description">
                ${escapeHTML(item.description || "")}
            </p>

                    <!-- [DEV: Thảo] Chọn gói để đặt tiệc -->
<button
    type="button"
    class="btn btn-primary btn-full"
    data-service="${escapeHTML(service.id)}"
    data-package="${escapeHTML(item.name)}"
    data-package-id="${item.id == null ? "" : escapeHTML(item.id)}"
>
    Chọn gói
</button>

<!-- [DEV: Thảo] Thêm gói dịch vụ vào giỏ hàng -->
<button
    type="button"
    class="btn btn-secondary btn-full"
    data-cart-add="${escapeHTML(service.id)}"
    data-package="${escapeHTML(item.name)}"
    data-package-id="${item.id == null ? "" : escapeHTML(item.id)}"
>
    <i class="fa-solid fa-cart-plus"></i>
    Thêm vào giỏ hàng
</button>

        </article>

    `).join("")}

</div>

    `;

    serviceModal.showModal();
}

serviceGrid.addEventListener("click", event => {

    const button = event.target.closest(
        "button[data-action]"
    );

    if (!button) return;

    const id = button.dataset.id;

    if (button.dataset.action === "detail") {
        openServiceDetail(id);
    }

    if (button.dataset.action === "book") {
        selectService(id);
    }
});
// ==========================================
// [DEV: Thảo] XỬ LÝ CHỌN GÓI VÀ THÊM VÀO GIỎ
// ==========================================

$("serviceDetail").addEventListener("click", event => {

    // 1. Xử lý nút Thêm vào giỏ hàng
    const cartButton = event.target.closest("button[data-cart-add]");

    if (cartButton) {

        const serviceId = cartButton.dataset.cartAdd;
        const packageName = cartButton.dataset.package;
        const packageId = cartButton.dataset.packageId || null;

        const service = getService(serviceId);

        if (!service) {
            alert("Không tìm thấy dịch vụ.");
            return;
        }

        const selectedPackage = findServicePackage(service, packageId, packageName);

        if (!selectedPackage) {
            alert("Không tìm thấy gói dịch vụ.");
            return;
        }

        const packageData = {
            id: packageId == null
                ? `service:${service.id}:package:${packageName.toLowerCase()}`
                : `service:${service.id}:package:${packageId}`,
            type: "service_package",
            serviceId: service.id,
            packageId: selectedPackage.id ?? null,
            packageName,
            name: `${service.name} - ${packageName}`,
            pricePerPax: selectedPackage.price,
            minPax: service.minimum,
            pax: service.minimum,
            unit: service.unit || "khách",
            category: service.name,
            image: service.image
        };

        if (addToCart(packageData)) {
            renderCartUI();
        }

        return;
    }

    // 2. Xử lý nút Chọn gói để đặt tiệc
    const bookingButton = event.target.closest("button[data-service]");

    if (!bookingButton) return;

    serviceModal.close();

    selectService(
        bookingButton.dataset.service,
        bookingButton.dataset.package,
        bookingButton.dataset.packageId || null
    );
});
// ==========================================
// 07. BOOKING OPTIONS
// ==========================================

function populateServices() {

    serviceSelect.innerHTML = `
        <option value="">
            -- Chọn dịch vụ --
        </option>
    `;

    services.forEach(service => {

        const option = document.createElement("option");

        option.value = service.id;
        option.textContent = service.name;

        serviceSelect.appendChild(option);
    });
}

function populatePackages() {

    const service = getService(serviceSelect.value);

    packageSelect.innerHTML = `
        <option value="">
            -- Chọn gói tiệc --
        </option>
    `;

    if (!service) {

    guestCount.min = 1;

    $("quantityLabel").textContent =
        "Số lượng khách *";

    guestCount.placeholder =
        "Nhập số lượng khách";

    $("minimumGuest").textContent =
        "Vui lòng chọn gói dịch vụ.";

    updateSummary();

    return;
}

const quantityUnit = service.unit || "khách";

$("quantityLabel").textContent =
    quantityUnit === "hộp"
        ? "Số lượng hộp quà *"
        : "Số lượng khách *";

guestCount.placeholder =
    quantityUnit === "hộp"
        ? "Nhập số lượng hộp quà"
        : "Nhập số lượng khách";

    service.packages.forEach(item => {

        const option = document.createElement("option");

        option.value = getPackageOptionValue(item);

        option.textContent =
            `${item.name} - ${formatCurrency(item.price)}/${quantityUnit}`;

        packageSelect.appendChild(option);
    });

    guestCount.min = service.minimum;

$("minimumGuest").textContent =
    `Tối thiểu ${service.minimum} ${quantityUnit}.`;

updateSummary();
}

function selectService(id, packageName, packageId = null) {

    const service = getService(id);

    if (!service) return;
    const selectedPackage = packageId != null || packageName
        ? findServicePackage(service, packageId, packageName)
        : service.packages[0];
    if (!selectedPackage) {
        showToast(
            packageId != null || packageName
                ? "Không tìm thấy đúng gói dịch vụ đã chọn. Vui lòng chọn lại."
                : "Dịch vụ này chưa có gói dịch vụ khả dụng.",
            "error"
        );
        return;
    }
    packageName = selectedPackage.name;

    if (!bookingForm || !serviceSelect || !packageSelect || !guestCount) {
        localStorage.setItem("teavento_booking_selection", JSON.stringify({
            serviceId: service.id,
            packageId: selectedPackage.id ?? null,
            packageName
        }));
        window.location.assign("/pages/booking/index.html");
        return;
    }

    serviceSelect.value = id;

    populatePackages();

    packageSelect.value = getPackageOptionValue(selectedPackage);

    guestCount.value = Math.max(
        Number(guestCount.value) || 0,
        service.minimum
    );

    updateSummary();

    $("booking").scrollIntoView({
        behavior: "smooth"
    });
}

if (serviceSelect) {
    serviceSelect.addEventListener("change", populatePackages);
}

if (packageSelect) {
    packageSelect.addEventListener("change", updateSummary);
}

if (guestCount) {
    guestCount.addEventListener("input", updateSummary);
}

// ==========================================
// 08. PRICE CALCULATION
// ==========================================

function updateSummary() {

    const service = getService(serviceSelect.value);

    const selectedPackage = getSelectedPackage();

    const quantityUnit = service
        ? service.unit || "khách"
        : "khách";

    const inputGuests = Number(guestCount.value);

    const guests =
        Number.isInteger(inputGuests) && inputGuests > 0
            ? inputGuests
            : 0;

    const price = selectedPackage
        ? selectedPackage.price
        : 0;

    const total = price * guests;

    $("summaryService").textContent =
        service ? service.name : "Chưa chọn";

    $("summaryPackage").textContent =
        selectedPackage
            ? selectedPackage.name
            : "Chưa chọn";

    $("summaryPrice").textContent =
        `${formatCurrency(price)}/${quantityUnit}`;

    $("summaryGuests").textContent =
        `${guests} ${quantityUnit}`;

    $("totalPrice").textContent =
        formatCurrency(total);

    // Kiểm tra số lượng tối thiểu

    const minimumGuest = $("minimumGuest");

    if (service && guests < service.minimum) {

        minimumGuest.textContent =
            `Vui lòng nhập tối thiểu ${service.minimum} ${quantityUnit}.`;

        minimumGuest.style.color = "#c62828";

    } else if (service) {

        minimumGuest.textContent =
            `Tối thiểu ${service.minimum} ${quantityUnit}. Số lượng hợp lệ.`;

        minimumGuest.style.color = "#2e7d32";

    } else {

        minimumGuest.textContent =
            "Vui lòng chọn gói dịch vụ.";

        minimumGuest.style.color = "#777777";

    }
}
// ==========================================
// 09. BOOKING VALIDATION
// ==========================================

if (eventDate) eventDate.min = getToday();

if (bookingForm) bookingForm.addEventListener("submit", event => {

    event.preventDefault();

    const service = getService(serviceSelect.value);

    const selectedPackage = getSelectedPackage();

    const guests = Number(guestCount.value);

    const fullName = $("fullName").value.trim();

    const phone = $("phone").value.trim();

    const email = $("email").value.trim();

    const location = $("location").value.trim();
    // Kiem tra dich vu va goi dat tiec

if (!service || !selectedPackage) {

    showToast(
        "Vui lòng chọn dịch vụ và gói đặt tiệc.",
        "error"
    );

    return;
}

const quantityUnit = service.unit || "khách";

// Kiem tra so luong hop le

if (!Number.isInteger(guests) || guests <= 0) {

    showToast(
        `Vui lòng nhập số lượng ${quantityUnit} hợp lệ.`,
        "error"
    );

    return;
}

// Kiem tra so luong toi thieu

if (guests < service.minimum) {

    showToast(
        `Dịch vụ yêu cầu tối thiểu ${service.minimum} ${quantityUnit}.`,
        "error"
    );

    return;
}

    if (!fullName || !location) {

        showToast(
            "Vui lòng nhập đầy đủ họ tên và địa điểm.",
            "error"
        );

        return;
    }

    if (!/^0\d{9}$/.test(phone)) {

        showToast(
            "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0.",
            "error"
        );

        return;
    }

    const selectedDateTime = new Date(
        `${eventDate.value}T${$("eventTime").value}`
    );

    if (!eventDate.value ||
        eventDate.value < getToday() ||
        !Number.isFinite(selectedDateTime.getTime()) ||
        selectedDateTime < new Date()) {

        showToast(
            "Ngày và giờ tổ chức không hợp lệ.",
            "error"
        );

        return;
    }

    pendingBooking = {

        id: "TV-" + Date.now().toString(36).toUpperCase()
            + "-" + Math.random().toString(36)
                .slice(2, 6).toUpperCase(),

        fullName: fullName,

        company: $("company").value.trim(),

        phone: phone,

        email: email,

        serviceId: service.id,

        serviceName: service.name,

        packageName: selectedPackage.name,

        price: selectedPackage.price,

        guests: guests,

        unit: quantityUnit,

        total: selectedPackage.price * guests,

        eventDate: eventDate.value,

        eventTime: $("eventTime").value,

        location: location,

        notes: $("notes").value.trim(),

        status: "saved",

        createdAt: new Date().toISOString()
    };

    renderConfirmation(pendingBooking);

    confirmationModal.showModal();
});

// ==========================================
// 10. BOOKING CONFIRMATION
// ==========================================

function detailRow(label, value) {

    return `
        <div class="detail-row">
            <span>${escapeHTML(label)}</span>
            <strong>${escapeHTML(value)}</strong>
        </div>
    `;
}

function bookingUnit(booking) {
    return booking.unit || (booking.serviceId === "lunch-box" && booking.serviceName === "Hộp quà Tết doanh nghiệp" ? "hộp" : "khách");
}

function bookingDetails(booking) {

    return `

        ${detailRow("Mã yêu cầu", booking.id)}

        ${detailRow("Khách hàng", booking.fullName)}

        ${detailRow(
            "Doanh nghiệp",
            booking.company || "Không có"
        )}

        ${detailRow("Điện thoại", booking.phone)}

        ${detailRow("Email", booking.email)}

        ${detailRow("Dịch vụ", booking.serviceName)}

        ${detailRow("Gói tiệc", booking.packageName)}

        ${detailRow("Số lượng", `${booking.guests} ${bookingUnit(booking)}`)}

        ${detailRow(
            "Đơn giá",
            `${formatCurrency(booking.price)}/${bookingUnit(booking)}`
        )}

        ${detailRow(
            "Ngày tổ chức",
            formatDate(booking.eventDate)
        )}

        ${detailRow("Giờ tổ chức", booking.eventTime)}

        ${detailRow("Địa điểm", booking.location)}

        ${detailRow(
            "Ghi chú",
            booking.notes || "Không có"
        )}

        ${detailRow(
            "Tổng chi phí",
            formatCurrency(booking.total)
        )}

    `;
}

function renderConfirmation(booking) {

    $("confirmationDetails").innerHTML =
        bookingDetails(booking);
}

$("editBooking").addEventListener("click", () => {

    confirmationModal.close();

    pendingBooking = null;
});

$("confirmBooking").addEventListener("click", () => {

    if (!pendingBooking) return;

    try {

        const bookings = getBookings();

        bookings.unshift(pendingBooking);

        saveBookings(bookings);

    } catch (error) {

        showToast(
            "Không thể lưu dữ liệu trên trình duyệt.",
            "error"
        );

        return;
    }

    confirmationModal.close();

    pendingBooking = null;

    bookingForm.reset();

    populatePackages();

    updateSummary();

    renderBookingHistory();

    showToast(
        "Đã lưu yêu cầu đặt tiệc mô phỏng thành công!"
    );

    $("history")?.scrollIntoView({ behavior: "smooth" });
});

// ==========================================
// 11. LOCAL STORAGE
// ==========================================

function getBookings() {

    const data = localStorage.getItem(STORAGE_KEY);

    if (!data) return [];

    const parsed = JSON.parse(data);

    if (!Array.isArray(parsed)) {

        throw new Error("Dữ liệu không hợp lệ.");
    }

    return parsed;
}

function saveBookings(bookings) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(bookings)
    );
}

// ==========================================
// 12. BOOKING HISTORY
// ==========================================

function renderBookingHistory() {

    const container = $("bookingHistory");
    if (!container) return;

    let bookings;

    try {

        bookings = getBookings();

    } catch (error) {

        container.textContent =
            "Không thể đọc dữ liệu lịch sử đặt tiệc.";

        return;
    }

    if (bookings.length === 0) {

        container.innerHTML = `

            <div class="empty-history">

                <i class="fa-solid fa-calendar-xmark"></i>

                <p>Bạn chưa có yêu cầu đặt tiệc nào.</p>

                <a href="pages/booking/index.html" class="btn btn-primary">
                    Đặt tiệc ngay
                </a>

            </div>
        `;

        return;
    }

    container.innerHTML = bookings.map(booking => {

        const cancelled =
            booking.status === "cancelled";

        const statusText = cancelled
            ? "Đã hủy"
            : "Đã lưu yêu cầu";

        const statusClass = cancelled
            ? "status-cancelled"
            : "status-saved";

        return `

            <article class="history-card">

                <h3>
                    ${escapeHTML(booking.serviceName)}
                    -
                    ${escapeHTML(booking.packageName)}
                </h3>

                <span class="status-badge ${statusClass}">
                    ${statusText}
                </span>

                <p>
                    <strong>Mã yêu cầu:</strong>
                    ${escapeHTML(booking.id)}
                </p>

                <p>
                    <strong>Khách hàng:</strong>
                    ${escapeHTML(booking.fullName)}
                </p>

                <p>
                    <strong>Ngày tổ chức:</strong>
                    ${escapeHTML(formatDate(booking.eventDate))}
                </p>

                <p>
                    <strong>Số lượng:</strong>
                    ${escapeHTML(booking.guests)} ${escapeHTML(bookingUnit(booking))}
                </p>

                <p>
                    <strong>Tổng chi phí:</strong>
                    ${formatCurrency(booking.total)}
                </p>

                <div class="history-actions">

                    <button
                        type="button"
                        class="btn btn-secondary"
                        data-action="view"
                        data-id="${escapeHTML(booking.id)}"
                    >
                        Xem chi tiết
                    </button>

                    ${cancelled ? "" : `

                        <button
                            type="button"
                            class="btn btn-danger"
                            data-action="cancel"
                            data-id="${escapeHTML(booking.id)}"
                        >
                            Hủy yêu cầu
                        </button>

                    `}

                </div>

            </article>

        `;
    }).join("");
}

function viewBooking(id) {

    try {

        const booking = getBookings().find(
            item => item.id === id
        );

        if (!booking) return;

        $("historyDetail").innerHTML =
            bookingDetails(booking) +
            detailRow(
                "Trạng thái",
                booking.status === "cancelled"
                    ? "Đã hủy"
                    : "Đã lưu yêu cầu"
            );

        historyModal.showModal();

    } catch (error) {

        showToast(
            "Không thể đọc thông tin đặt tiệc.",
            "error"
        );
    }
}

function cancelBooking(id) {

    const confirmed = window.confirm(
        "Bạn có chắc chắn muốn hủy yêu cầu đặt tiệc này?"
    );

    if (!confirmed) return;

    try {

        const bookings = getBookings();

        const booking = bookings.find(
            item => item.id === id
        );

        if (!booking) return;

        booking.status = "cancelled";

        saveBookings(bookings);

        renderBookingHistory();

        showToast("Đã hủy yêu cầu đặt tiệc.");

    } catch (error) {

        showToast(
            "Không thể cập nhật yêu cầu.",
            "error"
        );
    }
}

const bookingHistoryContainer = $("bookingHistory");
if (bookingHistoryContainer) bookingHistoryContainer.addEventListener("click", event => {

    const button = event.target.closest(
        "button[data-action]"
    );

    if (!button) return;

    if (button.dataset.action === "view") {

        viewBooking(button.dataset.id);
    }

    if (button.dataset.action === "cancel") {

        cancelBooking(button.dataset.id);
    }
});

// ==========================================
// 13. CONTACT FORM
// ==========================================

$("contactForm").addEventListener("submit", async event => {
    event.preventDefault();

    const name = $("contactName").value.trim();
    const email = $("contactEmail").value.trim();
    const message = $("contactMessage").value.trim();

    if (!name || !email || !message) {
        showToast("Vui lòng nhập đầy đủ nội dung.", "error");
        return;
    }

    if (message.length > 300) {
        showToast("Nội dung tư vấn không được vượt quá 300 ký tự.", "error");
        return;
    }

    const submitButton = event.submitter;
    submitButton.disabled = true;
    $("contactStatus").textContent = "Đang gửi yêu cầu...";

    try {
        const response = await fetch("/api/contact/consultation", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contactName: name,
                contactEmail: email,
                contactMessage: message
            })
        });
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Không thể gửi yêu cầu tư vấn.");
        }

        $("contactStatus").textContent = result.message || "Yêu cầu tư vấn đã được gửi thành công.";
        showToast(result.message || "Đã gửi yêu cầu tư vấn đến TEAVENTO!");
        event.target.reset();
    } catch (error) {
        $("contactStatus").textContent = error.message;
        showToast(error.message, "error");
    } finally {
        submitButton.disabled = false;
    }
});

// ==========================================
// 15. LANGUAGE SWITCH
// ==========================================

const translations = {

    vi: {

        navHome: "Trang chủ",
        navAbout: "Giới thiệu",
        navServices: "Dịch vụ",
        navProducts: "Danh mục sản phẩm",
        navBooking: "Đặt tiệc",
        navHistory: "Lịch sử đặt tiệc",
        navContact: "Liên hệ",
        bookNow: "Đặt tiệc ngay",
        heroTitle: "Tất niên trọn vị – Khai xuân thịnh vượng",
        heroDescription:
            "Giải pháp tiệc và ẩm thực trọn gói cho doanh nghiệp: Tiệc tất niên, Tea Break, Buffet, Finger Food và Hộp quà Tết.",
        exploreServices: "Xem menu Tết",
        servicesTitle: "Thực đơn tiệc Tết 2027",
        bookingTitle: "Đặt tiệc trực tuyến"
    },

    en: {

        navHome: "Home",
        navAbout: "About",
        navServices: "Services",
        navProducts: "Products",
        navBooking: "Booking",
        navHistory: "Booking History",
        navContact: "Contact",
        bookNow: "Book Now",
        heroTitle: "Elegance in Every Event",
        heroDescription:
            "Professional catering solutions for tea breaks, conferences and corporate events.",
        exploreServices: "Explore Services",
        servicesTitle: "Our Services",
        bookingTitle: "Book Your Event"
    }
};

function changeLanguage(language) {

    currentLanguage = language;

    document.documentElement.lang = language;

    document.querySelectorAll("[data-i18n]")
        .forEach(element => {

            const key = element.dataset.i18n;

            const translated =
                translations[language][key];

            if (translated) {

                element.textContent = translated;
            }
        });

    $("langVI").classList.toggle(
        "active",
        language === "vi"
    );

    $("langEN").classList.toggle(
        "active",
        language === "en"
    );

}

$("langVI").addEventListener("click", () => {

    changeLanguage("vi");
});

$("langEN").addEventListener("click", () => {

    changeLanguage("en");
});

// ==========================================
// 16. CLOSE MODALS
// ==========================================

$("closeServiceModal").addEventListener("click", () => {

    serviceModal.close();
});

$("closeConfirmationModal").addEventListener("click", () => {

    confirmationModal.close();
});

$("closeHistoryModal").addEventListener("click", () => {

    historyModal.close();
});

confirmationModal.addEventListener("close", () => {

    pendingBooking = null;
});

[serviceModal, confirmationModal, historyModal]
    .forEach(modal => {

        modal.addEventListener("click", event => {

            if (event.target === modal) {

                modal.close();
            }
        });
    });

// ==========================================
// 17. BACK TO TOP
// ==========================================

const backToTop = $("backToTop");

window.addEventListener("scroll", () => {

    backToTop.classList.toggle(
        "show",
        window.scrollY > 400
    );
});

backToTop.addEventListener("click", () => {

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
});

// ==========================================
// 18. INITIALIZE WEBSITE
// ==========================================

async function loadHomepageDatabase() {
    try {
        const servicesResponse = await fetch("/api/services", { credentials: "include" });
        const servicesPayload = await servicesResponse.json();
        if (!servicesResponse.ok) {
            throw new Error(servicesPayload.error || "Không thể tải danh sách dịch vụ.");
        }
        const databaseServices = Array.isArray(servicesPayload.services)
            ? servicesPayload.services
            : [];
        const validDatabaseServices = databaseServices.filter(service =>
            service &&
            service.id != null &&
            String(service.id).trim() &&
            typeof service.name === "string" &&
            service.name.trim()
        );
        if (!validDatabaseServices.length) {
            throw new Error("Chưa có dữ liệu dịch vụ.");
        }

        let products = [];
        try {
            const productsResponse = await fetch("/api/products", { credentials: "include" });
            const productsPayload = await productsResponse.json();
            if (!productsResponse.ok) {
                throw new Error(productsPayload.error || "Không tải được danh sách món ăn.");
            }
            products = Array.isArray(productsPayload.products)
                ? productsPayload.products
                : [];
        } catch (error) {
            console.error("Homepage products:", error);
        }

        services = validDatabaseServices.map(service => {
            const metadata = service.metadata || {};
            const savedPackages = Array.isArray(metadata.packages)
                ? metadata.packages.filter(item =>
                    item &&
                    item.id != null &&
                    String(item.id).trim() &&
                    typeof item.name === "string" &&
                    item.name.trim() &&
                    Number.isFinite(Number(item.price)) &&
                    Number(item.price) >= 0
                )
                : [];
            const actualPrice = Number(service.price_per_guest);
            const packages = savedPackages.length
                ? savedPackages.map(item => ({
                    id: String(item.id),
                    name: item.name,
                    id: item.id ?? null,
                    price: Number(item.price),
                    description: item.description || "",
                    is_recommended: item.is_recommended === true
                }))
                : Number.isFinite(actualPrice) && actualPrice > 0
                ? [{
                    name: "Tiêu chuẩn",
                    price: actualPrice,
                    description: ""
                }]
                : [];
            return {
                id: String(service.id),
                categoryId: service.category_id,
                categorySlug: service.category_slug || "",
                categoryName: service.category_name || "",
                name: service.name,
                image: service.image_url || "",
                description: service.description || "",
                minimum: Number(service.min_guests || 1),
                leadTime: service.lead_time_hours == null
                    ? ""
                    : `${Number(service.lead_time_hours)} giờ`,
                unit: service.unit || "khách",
                pricePerGuest: Number.isFinite(actualPrice) ? actualPrice : null,
                badge: service.tag || metadata.badge || "",
                menu: Array.isArray(metadata.sample_menu)
                    ? metadata.sample_menu
                    : [],
                packages
            };
        });

        const categoriesBySlug = new Map();
        validDatabaseServices.forEach(service => {
            if (service.category_slug && service.category_name) {
                categoriesBySlug.set(service.category_slug, {
                    id: service.category_id,
                    slug: service.category_slug,
                    name: service.category_name
                });
            }
        });
        const categories = Array.from(categoriesBySlug.values());
        window.teaventoHomepageData = { categories, services: validDatabaseServices, products };
        renderCategoryControls(categories);
        return true;
    } catch (error) {
        services = fallbackServices;
        window.teaventoHomepageData = {
            categories: [],
            services: fallbackServices,
            products: []
        };
        console.warn("Homepage API unavailable; using built-in services:", error.message);
        return false;
    }
}

function renderCategoryControls(categories) {
    const tabs = $("categoryTabs");
    if (!tabs) return;

    tabs.replaceChildren();

    const allLink = document.createElement("a");
    allLink.className = "category-tab";
    allLink.href = "pages/products/index.html";
    allLink.textContent = "Tất cả";
    tabs.appendChild(allLink);

    categories.forEach(category => {
        const link = document.createElement("a");
        const categoryId = category.id ?? category.slug;
        link.className = "category-tab";
        link.href = `pages/products/index.html?cat=${encodeURIComponent(categoryId)}`;
        link.textContent = category.name;
        tabs.appendChild(link);
    });
}

async function initializeWebsite() {

    await loadHomepageDatabase();

    const customMenus = Array.isArray(window.teaventoCustomMenus)
        ? window.teaventoCustomMenus
        : [];
    const serviceIds = new Set(services.map(service => String(service.id)));
    const serviceNames = new Set(services.map(service =>
        normalizeText(service.name).trim().replace(/\s+/g, " ")
    ));
    const addedCustomMenus = [];
    customMenus.forEach(menu => {
        const normalizedName = normalizeText(menu.name).trim().replace(/\s+/g, " ");
        if (!serviceIds.has(String(menu.id)) && !serviceNames.has(normalizedName)) {
            services.push(menu);
            serviceIds.add(String(menu.id));
            serviceNames.add(normalizedName);
            addedCustomMenus.push(menu);
        }
    });

    const customMenuMeta = window.teaventoCustomMenuMeta || {};
    const customCategoryLabels = {
        miniset: "Mini Set",
        teabreak4mua: "Tea Break 4 Mùa",
        fingerfood4mua: "Finger Food 4 Mùa"
    };
    const categoryMap = new Map(
        (window.teaventoHomepageData?.categories || []).map(category => [String(category.id), category])
    );
    addedCustomMenus.forEach(menu => {
        const meta = customMenuMeta[menu.id];
        if (!meta) return;
        const group = meta.group;
        if (!customCategoryLabels[group]) return;
        const id = `custom-${group}`;
        categoryMap.set(id, {
            id,
            slug: id,
            name: customCategoryLabels[group]
        });
    });
    const homepageCategories = Array.from(categoryMap.values());
    if (window.teaventoHomepageData) {
        window.teaventoHomepageData.categories = homepageCategories;
        window.teaventoHomepageData.services = services;
    }
    renderCategoryControls(homepageCategories);

    renderServices();

    if (bookingForm) {
        populateServices();
        populatePackages();
        updateSummary();
    }

    renderBookingHistory();

    changeLanguage("vi");

    console.log(
        "TEAVENTO website initialized successfully."
    );
}

initializeWebsite();

// 19. ACCOUNT LOGIN
async function initializeAccount() {
    const btn = document.getElementById("loginBtn") || document.querySelector(".btn-login");
    const text = document.getElementById("loginText");
    const login = $("loginModal");
    const loginPanel = $("loginPanel");
    const registerPanel = $("registerPanel");
    const dialogTitle = $("accountDialogTitle");
    const dialogSubtitle = $("accountDialogSubtitle");
    const lf = $("loginForm");
    const rf = $("registerForm");
    const message = $("loginMessage");
    const registerMessage = $("registerMessage");
    if (!btn || !text || !login || !loginPanel || !registerPanel || !dialogTitle ||
        !dialogSubtitle || !lf || !rf || !message || !registerMessage) {
        console.error("TEAVENTO: missing account HTML elements"); return;
    }
    let user = null;
    let returnFocusTo = null;
    window.teaventoCurrentUser = null;
    function update() {
        window.teaventoCurrentUser = user;
        const name = user && (user.full_name || user.username);
        text.textContent = name ? name.trim().split(/\s+/).slice(-2).join(" ") : "Đăng nhập";
        btn.title = user ? "Bấm để đăng xuất" : "Đăng nhập tài khoản";
        btn.setAttribute("aria-label", user ? `Mở hồ sơ ${name}` : "Đăng nhập tài khoản");
    }
    function showMessage(target, textContent, isError = true) {
        target.textContent = textContent;
        target.style.color = isError ? "#b91c1c" : "#166534";
        target.hidden = !textContent;
    }
    function getServerError(error, action = "Đăng nhập") {
        if (window.location.protocol === "file:" || error instanceof TypeError) {
            return "Không kết nối được máy chủ. Hãy chạy `npm start` trong thư mục dự án rồi mở http://localhost:3000.";
        }
        return error.message || `${action} không thành công.`;
    }
    function switchAccountMode(mode, announcement = "") {
        const isRegistering = mode === "register";
        loginPanel.hidden = isRegistering;
        registerPanel.hidden = !isRegistering;
        dialogTitle.textContent = isRegistering ? "Tạo tài khoản TEAVENTO" : "Đăng nhập tài khoản";
        dialogSubtitle.textContent = isRegistering
            ? "Đăng ký để đặt tiệc và quản lý đơn hàng của bạn."
            : "Chào mừng bạn quay trở lại!";
        showMessage(message, "");
        showMessage(registerMessage, "");
        if (announcement) showMessage(message, announcement, false);
        const focusTarget = isRegistering ? $("registerUsername") : $("loginIdentifier");
        requestAnimationFrame(() => focusTarget.focus());
    }
    function closeAccountModal() {
        login.hidden = true;
        const focusTarget = returnFocusTo || btn;
        returnFocusTo = null;
        if (focusTarget && typeof focusTarget.focus === "function") focusTarget.focus();
    }
    function getLoginReturnPath() {
        const returnTo = new URLSearchParams(window.location.search).get("returnTo");
        return [
            "pages/booking/index.html",
            "pages/orders/history/index.html"
        ].includes(returnTo) ? returnTo : null;
    }
    btn.addEventListener("click", () => {
        if (!user) {
            returnFocusTo = btn;
            login.hidden = false;
            switchAccountMode("login");
            showMessage(message, window.location.protocol === "file:"
                ? "Bạn đang mở file trực tiếp. Hãy chạy `npm start`, sau đó mở http://localhost:3000."
                : "");
            return;
        }
        window.location.assign("/pages/profile/index.html");
    });
    $("closeLogin").addEventListener("click", closeAccountModal);
    $("showRegister").addEventListener("click", () => switchAccountMode("register"));
    $("showLogin").addEventListener("click", () => switchAccountMode("login"));
    login.addEventListener("click", (event) => {
        if (event.target === login) closeAccountModal();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !login.hidden) closeAccountModal();
    });
    lf.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (window.location.protocol === "file:") {
            showMessage(message, "Bạn đang mở file trực tiếp. Hãy chạy `npm start`, sau đó mở http://localhost:3000.");
            return;
        }

        const submitButton = lf.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        showMessage(message, "Đang kiểm tra tài khoản...", false);

        try {
            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    identifier: $("loginIdentifier").value.trim(),
                    password: $("loginPassword").value
                })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Đăng nhập không thành công.");

            user = result.user;
            update();
            lf.reset();
            const returnTo = getLoginReturnPath();
            if (returnTo) {
                if (user.role !== "customer") {
                    showMessage(message, "Chỉ tài khoản khách hàng mới được tiếp tục quy trình này.");
                    return;
                }
                window.location.assign(`/${returnTo}`);
                return;
            }
            if (
                user.role === "admin" &&
                typeof user.username === "string" &&
                user.username.toLowerCase().startsWith("admin")
            ) {
                window.location.assign("/pages/admin/index.html");
                return;
            }
            if (new URLSearchParams(window.location.search).get("login") === "required") {
                const next = new URLSearchParams(window.location.search).get("next");
                if (next === "profile" && user.role === "customer") {
                    window.location.assign("/pages/profile/index.html");
                    return;
                }
                if ((next === "admin" || !next) && user.role === "admin") {
                    window.location.assign("/pages/admin/index.html");
                    return;
                }
                showMessage(message, "Tài khoản này không có quyền truy cập trang được yêu cầu.");
                return;
            }
            showMessage(message, "");
            closeAccountModal();
        } catch (error) {
            showMessage(message, getServerError(error));
        } finally {
            submitButton.disabled = false;
        }
    });
    rf.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (window.location.protocol === "file:") {
            showMessage(registerMessage, "Hãy chạy `npm start`, sau đó mở http://localhost:3000.");
            return;
        }

        const username = $("registerUsername").value.trim().toLowerCase();
        const fullName = $("registerFullName").value.trim();
        const email = $("registerEmail").value.trim().toLowerCase();
        const phone = $("registerPhone").value.trim();
        const password = $("registerPassword").value;
        const passwordConfirmation = $("registerPasswordConfirm").value;
        const usernameField = $("registerUsername");
        const fullNameField = $("registerFullName");
        const emailField = $("registerEmail");
        const phoneField = $("registerPhone");
        const passwordField = $("registerPassword");
        const confirmationField = $("registerPasswordConfirm");
        const usernamePattern = /^[a-z0-9_.-]{3,30}$/;
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        let invalidField = null;
        let validationMessage = "";

        if (!usernamePattern.test(username)) {
            invalidField = usernameField;
            validationMessage = "Tên đăng nhập cần có 3–30 ký tự (chữ, số, ., _ hoặc -).";
        } else if (!fullName || fullName.length > 150) {
            invalidField = fullNameField;
            validationMessage = "Vui lòng nhập họ tên (tối đa 150 ký tự).";
        } else if (!emailPattern.test(email) || email.length > 254) {
            invalidField = emailField;
            validationMessage = "Vui lòng nhập email hợp lệ.";
        } else if (phone && !/^0\d{9}$/.test(phone)) {
            invalidField = phoneField;
            validationMessage = "Số điện thoại cần gồm 10 chữ số, bắt đầu bằng 0.";
        } else if (password.length < 8) {
            invalidField = passwordField;
            validationMessage = "Mật khẩu cần có ít nhất 8 ký tự.";
        } else if (new TextEncoder().encode(password).length > 72) {
            invalidField = passwordField;
            validationMessage = "Mật khẩu quá dài. Vui lòng dùng tối đa 72 byte.";
        } else if (password !== passwordConfirmation) {
            invalidField = confirmationField;
            validationMessage = "Mật khẩu xác nhận chưa khớp.";
        }

        if (invalidField) {
            showMessage(registerMessage, validationMessage);
            invalidField.focus();
            return;
        }

        const submitButton = rf.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        showMessage(registerMessage, "Đang tạo tài khoản...", false);

        try {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, full_name: fullName, email, phone, password })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Không thể tạo tài khoản.");

            rf.reset();
            $("loginIdentifier").value = email;
            switchAccountMode("login", "Đăng ký thành công. Bạn có thể đăng nhập.");
        } catch (error) {
            showMessage(registerMessage, getServerError(error, "Đăng ký"));
        } finally {
            submitButton.disabled = false;
        }
    });

    if (window.location.protocol !== "file:") {
        try {
            const response = await fetch("/api/auth/session");
            if (response.ok) {
                const result = await response.json();
                user = result.user;
            }
        } catch (error) {
            console.error("Could not check the current login session:", getServerError(error));
        }
    }
    update();
    const returnTo = getLoginReturnPath();
    if (returnTo && user?.role === "customer") {
        window.location.replace(`/${returnTo}`);
        return;
    }
    if (new URLSearchParams(window.location.search).get("login") === "required") {
        returnFocusTo = btn;
        login.hidden = false;
        switchAccountMode("login");
        showMessage(message, "Vui lòng đăng nhập để tiếp tục.");
    }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initializeAccount);
else initializeAccount();

/* =================================
   CUSTOMER FEEDBACK SLIDER
================================= */

document.addEventListener("DOMContentLoaded", function () {

    const slider = document.getElementById("feedbackSlider");
    const prevBtn = document.getElementById("feedbackPrev");
    const nextBtn = document.getElementById("feedbackNext");

    if (!slider || !prevBtn || !nextBtn) return;

    function getScrollAmount() {
        const card = slider.querySelector(".feedback-card");
        return card ? card.offsetWidth + 24 : 0;
    }

    function nextFeedback() {

        const maxScroll = slider.scrollWidth - slider.clientWidth;

        if (slider.scrollLeft >= maxScroll - 5) {
            slider.scrollTo({
                left: 0,
                behavior: "smooth"
            });
        } else {
            slider.scrollBy({
                left: getScrollAmount(),
                behavior: "smooth"
            });
        }
    }

    function prevFeedback() {

        if (slider.scrollLeft <= 5) {
            slider.scrollTo({
                left: slider.scrollWidth - slider.clientWidth,
                behavior: "smooth"
            });
        } else {
            slider.scrollBy({
                left: -getScrollAmount(),
                behavior: "smooth"
            });
        }
    }

    nextBtn.addEventListener("click", nextFeedback);
    prevBtn.addEventListener("click", prevFeedback);

    // Tự động chuyển feedback sau mỗi 4 giây

    let autoSlide;

    function startAutoSlide() {
        clearInterval(autoSlide);

        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            autoSlide = setInterval(nextFeedback, 4000);
        }
    }

    function stopAutoSlide() {
        clearInterval(autoSlide);
    }

    slider.addEventListener("mouseenter", stopAutoSlide);
    slider.addEventListener("mouseleave", startAutoSlide);

    slider.addEventListener("touchstart", stopAutoSlide);
    slider.addEventListener("touchend", startAutoSlide);

    startAutoSlide();

});
document.addEventListener("DOMContentLoaded", function () {

    const feedbackBtn = document.getElementById("openFeedbackModal");
    const feedbackModal = document.getElementById("feedbackModal");

    if (feedbackBtn && feedbackModal) {

        feedbackBtn.addEventListener("click", function () {
            feedbackModal.hidden = false;
        });

    }

});
// Chức năng chọn sao đánh giá

document.addEventListener("DOMContentLoaded", function () {

    const stars = document.querySelectorAll(
        "#feedbackRating button"
    );

    const selectedRating = document.getElementById("selectedRating");
    const ratingText = document.getElementById("ratingText");

    if (!stars.length || !selectedRating || !ratingText) return;

    const ratingLabels = {
        1: "Rất không hài lòng",
        2: "Không hài lòng",
        3: "Bình thường",
        4: "Hài lòng",
        5: "Rất hài lòng"
    };

    function updateRating(rating) {

        selectedRating.value = rating;

        stars.forEach(function (star) {

            const isActive = Number(star.dataset.rating) <= rating;

            star.classList.toggle("active", isActive);
            star.setAttribute("aria-pressed", String(isActive));

        });

        ratingText.textContent = ratingLabels[rating];
    }

    stars.forEach(function (star) {

        star.addEventListener("click", function () {

            updateRating(Number(star.dataset.rating));

        });

    });

    updateRating(5);

});
// Tự động điền tên khách hàng đã đăng nhập

document.addEventListener("DOMContentLoaded", function () {

    const feedbackBtn = document.getElementById("openFeedbackModal");
    const feedbackName = document.getElementById("feedbackName");

    if (!feedbackBtn || !feedbackName) return;

    feedbackBtn.addEventListener("click", function () {

        const user = window.teaventoCurrentUser;

        if (user && user.name) {

            feedbackName.value = user.name;
            feedbackName.readOnly = true;

        } else {

            feedbackName.value = "";
            feedbackName.readOnly = false;

        }

    });

});
// Lưu và hiển thị đánh giá khách hàng

document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("feedbackForm");
    const modal = document.getElementById("feedbackModal");
    const firstCard = document.querySelector(".feedback-card");

    if (!form || !modal || !firstCard) return;

    const container = firstCard.parentElement;
    const feedbackKey = "teaventoFeedbacks";

    let feedbacks = JSON.parse(
        localStorage.getItem(feedbackKey) || "[]"
    );

    function renderFeedbacks() {

        container.querySelectorAll(".customer-feedback")
            .forEach(card => card.remove());

        feedbacks.forEach(function (feedback) {

            const card = document.createElement("div");

            card.className = "feedback-card customer-feedback";

            const initials = feedback.name
                .trim()
                .split(/\s+/)
                .slice(-2)
                .map(word => word.charAt(0))
                .join("")
                .toUpperCase();

            card.innerHTML = `
                <div class="feedback-stars"></div>

                <p class="feedback-content"></p>

                <div class="feedback-user">
                    <div class="feedback-avatar"></div>

                    <div>
                        <h4></h4>
                        <span></span>
                    </div>
                </div>
            `;

            card.querySelector(".feedback-stars").textContent =
                "★".repeat(feedback.rating) +
                "☆".repeat(5 - feedback.rating);

            card.querySelector(".feedback-content").textContent =
                feedback.message;

            card.querySelector(".feedback-avatar").textContent =
                initials;

            card.querySelector("h4").textContent =
                feedback.name;

            card.querySelector(".feedback-user span").textContent =
                feedback.company || "Khách hàng TEAVENTO";

            container.prepend(card);

        });

    }

    form.addEventListener("submit", function (e) {

        e.preventDefault();

        const name = document
            .getElementById("feedbackName").value.trim();

        const company = document
            .getElementById("feedbackCompany").value.trim();

        const rating = Number(document
            .getElementById("selectedRating").value);

        const message = document
            .getElementById("feedbackMessage").value.trim();

        if (!name || !message) {
            alert("Vui lòng nhập đầy đủ thông tin!");
            return;
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            alert("Vui lòng chọn số sao hợp lệ!");
            return;
        }

        const newFeedback = {
            name: name,
            company: company,
            rating: rating,
            message: message,
            date: new Date().toISOString()
        };

        feedbacks.push(newFeedback);

        localStorage.setItem(
            feedbackKey,
            JSON.stringify(feedbacks)
        );

        renderFeedbacks();

        form.reset();

        document.querySelector(
            '#feedbackRating button[data-rating="5"]'
        )?.click();

        modal.hidden = true;

        alert("Cảm ơn bạn đã đánh giá dịch vụ TEAVENTO!");

    });

    renderFeedbacks();

});
// TET 2027 - FALLING FLOWERS

(function () {
    function createTetFlowers() {
        const hero = document.querySelector(".hero");

        if (!hero || hero.querySelector(".tet-flowers")) return;

        const container = document.createElement("div");

        container.className = "tet-flowers";
        container.setAttribute("aria-hidden", "true");

        hero.appendChild(container);

        for (let i = 0; i < 18; i++) {
            const flower = document.createElement("span");

            flower.className = "tet-flower";
            flower.textContent = "✿";

            flower.style.left = Math.random() * 100 + "%";

            flower.style.fontSize =
                12 + Math.random() * 14 + "px";

            flower.style.animationDuration =
                7 + Math.random() * 8 + "s";

            flower.style.animationDelay =
                -Math.random() * 15 + "s";

            container.appendChild(flower);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            createTetFlowers
        );
    } else {
        createTetFlowers();
    }
})();