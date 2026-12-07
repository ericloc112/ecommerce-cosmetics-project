// ==========================================
// TEAVENTO - JAVASCRIPT
// ==========================================

"use strict";

// ==========================================
// 01. SERVICE DATABASE
// ==========================================

const services = [
    {
        id: "tea-break",
        name: "Tea Break",
        image: "images/tea-break.jpg",
        description: "Tiệc trà nhẹ dành cho hội nghị, hội thảo và đào tạo nội bộ.",
        minimum: 20,
        menu: [
            "Bánh ngọt các loại",
            "Bánh sandwich",
            "Trái cây theo mùa",
            "Trà và cà phê",
            "Nước trái cây"
        ],
        packages: [
            { name: "Basic", price: 89000 },
            { name: "Premium", price: 149000 },
            { name: "Luxury", price: 229000 }
        ]
    },
    {
        id: "buffet",
        name: "Buffet",
        image: "images/buffet.jpg",
        description: "Tiệc tự chọn đa dạng món ăn dành cho sự kiện doanh nghiệp.",
        minimum: 30,
        menu: [
            "Salad khai vị",
            "Súp",
            "Món chính Á - Âu",
            "Món nướng",
            "Tráng miệng",
            "Nước uống"
        ],
        packages: [
            { name: "Basic", price: 249000 },
            { name: "Premium", price: 349000 },
            { name: "Luxury", price: 499000 }
        ]
    },
    {
        id: "canape",
        name: "Canapé",
        image: "images/canape.jpg",
        description: "Tiệc nhẹ với các món ăn nhỏ được trình bày tinh tế.",
        minimum: 20,
        menu: [
            "Mini sandwich",
            "Canapé cá hồi",
            "Bánh tart",
            "Finger food",
            "Trái cây",
            "Mocktail"
        ],
        packages: [
            { name: "Basic", price: 159000 },
            { name: "Premium", price: 229000 },
            { name: "Luxury", price: 329000 }
        ]
    },
    {
        id: "fine-dining",
        name: "Fine Dining",
        image: "images/fine-dining.jpg",
        description: "Trải nghiệm ẩm thực cao cấp cho các sự kiện đặc biệt.",
        minimum: 10,
        menu: [
            "Khai vị cao cấp",
            "Súp đặc biệt",
            "Món chính",
            "Bò hoặc hải sản",
            "Tráng miệng",
            "Thức uống"
        ],
        packages: [
            { name: "Basic", price: 499000 },
            { name: "Premium", price: 699000 },
            { name: "Luxury", price: 999000 }
        ]
    },
    {
        id: "table-service",
        name: "Table Service",
        image: "images/table-service.jpg",
        description: "Dịch vụ tiệc phục vụ tại bàn với thực đơn đa dạng.",
        minimum: 30,
        menu: [
            "Khai vị",
            "Súp hải sản",
            "Món thịt",
            "Món cá",
            "Rau củ",
            "Tráng miệng"
        ],
        packages: [
            { name: "Basic", price: 299000 },
            { name: "Premium", price: 449000 },
            { name: "Luxury", price: 599000 }
        ]
    },
    {
        id: "lunch-box",
        name: "Lunch Box",
        image: "images/lunch-box.jpg",
        description: "Suất ăn tiện lợi dành cho nhân viên và sự kiện doanh nghiệp.",
        minimum: 20,
        menu: [
            "Cơm hoặc mì",
            "Món chính",
            "Rau củ",
            "Canh",
            "Trái cây"
        ],
        packages: [
            { name: "Basic", price: 65000 },
            { name: "Premium", price: 95000 },
            { name: "Luxury", price: 139000 }
        ]
    },
    {
        id: "corporate-event",
        name: "Corporate Event",
        image: "images/corporate-event.jpg",
        description: "Giải pháp ẩm thực cho hội nghị, lễ khai trương và sự kiện doanh nghiệp.",
        minimum: 50,
        menu: [
            "Tiệc chào đón",
            "Tea Break",
            "Buffet",
            "Tráng miệng",
            "Thức uống",
            "Trang trí khu vực tiệc"
        ],
        packages: [
            { name: "Basic", price: 199000 },
            { name: "Premium", price: 399000 },
            { name: "Luxury", price: 699000 }
        ]
    }
];

// ==========================================
// 02. DOM ELEMENTS
// ==========================================

const $ = id => document.getElementById(id);

const serviceGrid = $("serviceGrid");
const searchInput = $("searchInput");
const categoryFilter = $("categoryFilter");
const priceFilter = $("priceFilter");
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

function getSelectedPackage() {
    const service = getService(serviceSelect.value);

    if (!service) return null;

    return service.packages.find(
        item => item.name === packageSelect.value
    ) || null;
}

// ==========================================
// 04. DISPLAY SERVICES
// ==========================================

function renderServices(data = services) {

    serviceGrid.innerHTML = "";

    noResults.hidden = data.length !== 0;

    data.forEach(service => {

        const card = document.createElement("article");

        card.className = "service-card";

        card.innerHTML = `
            <div class="service-image">

                <img
                    src="${service.image}"
                    alt="${service.name}"
                    loading="lazy"
                >

                <span class="service-badge">
                    TEAVENTO
                </span>

            </div>

            <div class="service-content">

                <h3>${service.name}</h3>

                <p class="service-description">
                    ${service.description}
                </p>

                <div class="service-price">
                    Từ ${formatCurrency(service.packages[0].price)}/khách
                </div>

                <div class="service-minimum">
                    <i class="fa-solid fa-users"></i>
                    Tối thiểu ${service.minimum} khách
                </div>

                <div class="service-actions">

                    <button
                        type="button"
                        class="btn btn-secondary"
                        data-action="detail"
                        data-id="${service.id}"
                    >
                        Chi tiết
                    </button>

                    <button
                        type="button"
                        class="btn btn-primary"
                        data-action="book"
                        data-id="${service.id}"
                    >
                        Đặt tiệc
                    </button>

                </div>

            </div>
        `;

        serviceGrid.appendChild(card);
    });
}

// ==========================================
// 05. SEARCH AND FILTER
// ==========================================

function filterServices() {

    const keyword = normalizeText(searchInput.value);
    const category = categoryFilter.value;
    const priceRange = priceFilter.value;

    const filtered = services.filter(service => {

        const searchableText = normalizeText(
            service.name + " " + service.description
        );

        const matchesSearch = searchableText.includes(keyword);

        const matchesCategory =
            category === "all" || service.id === category;

        const price = service.packages[0].price;

        let matchesPrice = true;

        switch (priceRange) {

            case "under100":
                matchesPrice = price < 100000;
                break;

            case "100to200":
                matchesPrice =
                    price >= 100000 && price < 200000;
                break;

            case "200to500":
                matchesPrice =
                    price >= 200000 && price <= 500000;
                break;

            case "over500":
                matchesPrice = price > 500000;
                break;
        }

        return matchesSearch &&
            matchesCategory &&
            matchesPrice;
    });

    renderServices(filtered);
}

searchInput.addEventListener("input", filterServices);

categoryFilter.addEventListener("change", filterServices);

priceFilter.addEventListener("change", filterServices);

// ==========================================
// 06. SERVICE DETAIL
// ==========================================

function openServiceDetail(id) {

    const service = getService(id);

    if (!service) return;

    $("serviceDetail").innerHTML = `

        <img
            src="${service.image}"
            alt="${service.name}"
        >

        <h2>${service.name}</h2>

        <p>${service.description}</p>

        <p>
            <strong>Số khách tối thiểu:</strong>
            ${service.minimum} khách
        </p>

        <h3>Thực đơn tham khảo</h3>

        <ul>
            ${service.menu.map(item =>
                `<li>${item}</li>`
            ).join("")}
        </ul>

        <h3>Lựa chọn gói tiệc</h3>

        <div class="package-grid">

            ${service.packages.map(item => `

                <article class="package-card">

                    <h4>${item.name}</h4>

                    <p class="package-price">
                        ${formatCurrency(item.price)}
                    </p>

                    <p>Đơn giá trên mỗi khách</p>

                    <button
                        type="button"
                        class="btn btn-primary btn-full"
                        data-service="${service.id}"
                        data-package="${item.name}"
                    >
                        Chọn gói
                    </button>

                </article>

            `).join("")}

        </div>

        <p style="margin-top:20px">
            Giá và thực đơn mang tính minh họa
            cho dự án học tập.
        </p>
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
        selectService(id, "Basic");
    }
});

$("serviceDetail").addEventListener("click", event => {

    const button = event.target.closest(
        "button[data-service]"
    );

    if (!button) return;

    serviceModal.close();

    selectService(
        button.dataset.service,
        button.dataset.package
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

        $("minimumGuest").textContent =
            "Vui lòng chọn gói dịch vụ.";

        updateSummary();

        return;
    }

    service.packages.forEach(item => {

        const option = document.createElement("option");

        option.value = item.name;

        option.textContent =
            `${item.name} - ${formatCurrency(item.price)}/khách`;

        packageSelect.appendChild(option);
    });

    guestCount.min = service.minimum;

    $("minimumGuest").textContent =
        `Tối thiểu ${service.minimum} khách.`;

    updateSummary();
}

function selectService(id, packageName) {

    const service = getService(id);

    if (!service) return;

    serviceSelect.value = id;

    populatePackages();

    packageSelect.value = packageName;

    guestCount.value = Math.max(
        Number(guestCount.value) || 0,
        service.minimum
    );

    updateSummary();

    $("booking").scrollIntoView({
        behavior: "smooth"
    });
}

serviceSelect.addEventListener(
    "change",
    populatePackages
);

packageSelect.addEventListener(
    "change",
    updateSummary
);

guestCount.addEventListener(
    "input",
    updateSummary
);

// ==========================================
// 08. PRICE CALCULATION
// ==========================================

function updateSummary() {

    const service = getService(serviceSelect.value);

    const selectedPackage = getSelectedPackage();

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
        formatCurrency(price);

    $("summaryGuests").textContent = guests;

    $("totalPrice").textContent =
        formatCurrency(total);
}

// ==========================================
// 09. BOOKING VALIDATION
// ==========================================

eventDate.min = getToday();

bookingForm.addEventListener("submit", event => {

    event.preventDefault();

    const service = getService(serviceSelect.value);

    const selectedPackage = getSelectedPackage();

    const guests = Number(guestCount.value);

    const fullName = $("fullName").value.trim();

    const phone = $("phone").value.trim();

    const email = $("email").value.trim();

    const location = $("location").value.trim();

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

    if (!service || !selectedPackage) {

        showToast(
            "Vui lòng chọn dịch vụ và gói tiệc.",
            "error"
        );

        return;
    }

    if (!Number.isInteger(guests) ||
        guests < service.minimum) {

        showToast(
            `Số lượng khách tối thiểu là ${service.minimum}.`,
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

        ${detailRow("Số lượng khách", booking.guests)}

        ${detailRow(
            "Đơn giá",
            formatCurrency(booking.price)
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

    $("history").scrollIntoView({
        behavior: "smooth"
    });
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

                <a href="#booking" class="btn btn-primary">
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
                    <strong>Số lượng khách:</strong>
                    ${escapeHTML(booking.guests)}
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

$("bookingHistory").addEventListener("click", event => {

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

$("contactForm").addEventListener("submit", event => {

    event.preventDefault();

    const name = $("contactName").value.trim();

    const message = $("contactMessage").value.trim();

    if (!name || !message) {

        showToast(
            "Vui lòng nhập đầy đủ nội dung.",
            "error"
        );

        return;
    }

    $("contactStatus").textContent =
        "Đã ghi nhận thao tác gửi yêu cầu mô phỏng. "
        + "Không có email thực tế được gửi đi.";

    showToast("Hoàn thành yêu cầu tư vấn mô phỏng!");

    event.target.reset();
});

// ==========================================
// 14. MOBILE MENU
// ==========================================

const menuToggle = $("menuToggle");

const navigation = $("navigation");

function closeMenu() {

    navigation.classList.remove("active");

    menuToggle.setAttribute("aria-expanded", "false");

    menuToggle.innerHTML =
        '<i class="fa-solid fa-bars"></i>';
}

menuToggle.addEventListener("click", () => {

    const isOpen = navigation.classList.toggle("active");

    menuToggle.setAttribute(
        "aria-expanded",
        String(isOpen)
    );

    menuToggle.innerHTML = isOpen
        ? '<i class="fa-solid fa-xmark"></i>'
        : '<i class="fa-solid fa-bars"></i>';
});

navigation.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", closeMenu);
});

document.addEventListener("click", event => {

    if (!navigation.contains(event.target) &&
        !menuToggle.contains(event.target)) {

        closeMenu();
    }
});

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        closeMenu();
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
        navBooking: "Đặt tiệc",
        navHistory: "Lịch sử đặt tiệc",
        navContact: "Liên hệ",
        bookNow: "Đặt tiệc ngay",
        heroTitle: "Tinh tế trong từng bữa tiệc",
        heroDescription:
            "Giải pháp ẩm thực chuyên nghiệp dành riêng cho tiệc trà, hội nghị và sự kiện doanh nghiệp.",
        exploreServices: "Khám phá dịch vụ",
        servicesTitle: "Dịch vụ của chúng tôi",
        bookingTitle: "Đặt tiệc trực tuyến"
    },

    en: {

        navHome: "Home",
        navAbout: "About",
        navServices: "Services",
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

    searchInput.placeholder = language === "en"
        ? "Search services..."
        : "Tìm kiếm dịch vụ...";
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

function initializeWebsite() {

    renderServices();

    populateServices();

    populatePackages();

    updateSummary();

    renderBookingHistory();

    changeLanguage("vi");

    console.log(
        "TEAVENTO website initialized successfully."
    );
}

initializeWebsite();

// 19. DEMO ACCOUNT (local browser only; no real authentication)
function initializeAccount() {
    const btn = document.getElementById("loginBtn") || document.querySelector(".btn-login");
    const text = document.getElementById("loginText");
    const login = $("loginModal"), register = $("registerModal");
    const lf = $("loginForm"), rf = $("registerForm");
    if (!btn || !text || !login || !register || !lf || !rf) {
        console.error("TEAVENTO: missing account HTML elements"); return;
    }
    const usersKey = "teaventoDemoUsers", sessionKey = "teaventoCurrentUser";
    function read(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
        catch { return fallback; }
    }
    function users() { const list = read(usersKey, []); return Array.isArray(list) ? list : []; }
    function current() { const u = read(sessionKey, null); return u && typeof u.name === "string" ? u : null; }
    function update() {
        const u = current();
        text.textContent = u ? u.name.trim().split(/\s+/).slice(-2).join(" ") : "Đăng nhập";
        btn.title = u ? "Bấm để đăng xuất" : "Đăng nhập tài khoản";
    }
    function open(modal) { login.hidden = true; register.hidden = true; modal.hidden = false; }
    function bind(id, fn) { $(id)?.addEventListener("click", e => { e.preventDefault(); fn(); }); }
    btn.addEventListener("click", () => {
        if (current()) {
            if (confirm("Bạn có muốn đăng xuất không?")) { localStorage.removeItem(sessionKey); update(); }
        } else open(login);
    });
    bind("closeLogin", () => login.hidden = true);
    bind("closeRegister", () => register.hidden = true);
    bind("showRegister", () => open(register));
    bind("showLogin", () => open(login));
    [login, register].forEach(m => m.addEventListener("click", e => { if (e.target === m) m.hidden = true; }));
    document.addEventListener("keydown", e => { if (e.key === "Escape") { login.hidden = true; register.hidden = true; } });
    // Fixed demo password only. Never store or request real passwords.
    const demoPassword = "123456";
    rf.addEventListener("submit", e => {
        e.preventDefault();
        const name = $("registerName").value.trim(), email = $("registerEmail").value.trim().toLowerCase();
        const password = $("registerPassword").value;
        if (!name || !email || password !== demoPassword || password !== $("confirmPassword").value) {
            alert("Vui lòng nhập đầy đủ thông tin và dùng mật khẩu demo 123456 ở cả hai ô."); return;
        }
        const list = users();
        if (list.some(u => u.email === email)) { alert("Email đã đăng ký. Hãy đăng nhập bằng mật khẩu demo 123456."); open(login); return; }
        list.push({name, email, createdAt: new Date().toISOString()});
        try { localStorage.setItem(usersKey, JSON.stringify(list)); } catch { alert("Không thể lưu tài khoản demo."); return; }
        rf.reset(); $("loginEmail").value = email; open(login); alert("Đăng ký tài khoản demo thành công!");
    });
    lf.addEventListener("submit", e => {
        e.preventDefault();
        const email = $("loginEmail").value.trim().toLowerCase();
        const u = users().find(u => u.email === email);
        if (!u || $("loginPassword").value !== demoPassword) { alert("Email chưa đăng ký hoặc sai mật khẩu demo (123456)."); return; }
        try { localStorage.setItem(sessionKey, JSON.stringify({name:u.name,email:u.email})); } catch { alert("Không thể lưu phiên demo."); return; }
        lf.reset(); login.hidden = true; update(); alert("Đăng nhập demo thành công!");
    });
    $("registerPassword").placeholder = "Mật khẩu demo: 123456";
    $("loginPassword").placeholder = "Mật khẩu demo: 123456";
    update();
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

        const user = JSON.parse(
            localStorage.getItem("teaventoCurrentUser") || "null"
        );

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