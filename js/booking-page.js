
"use strict";

// ==========================================
// TEAVENTO - BOOKING PAGE
// ==========================================

const $ = (id) => document.getElementById(id);

const bookingForm = $("bookingForm");
const serviceSelect = $("serviceSelect");
const packageSelect = $("packageSelect");
const guestCount = $("guestCount");

let services = [];
let products = [];
let selectedCartItems = [];
let resolvedCartItems = [];
let packageDetails = {};
let packageStepIndex = 0;
let bookingCurrentUser = null;

const BOOKING_CART_KEY = "teavento_booking_cart";
const BOOKING_SELECTION_KEY = "teavento_booking_selection";
const BOOKING_DRAFT_KEY = "teavento_booking_draft";

function formatCurrency(amount) {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND"
    }).format(amount);
}

function getToday() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getService(id) {
    return services.find(service => String(service.id) === String(id));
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

    const matches = service.packages.filter(
        item => item.name === packageName
    );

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

function escapeBookingHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function getPackageDetailKey(item) {
    return `${item.type}:${item.id}`;
}

function capturePackageStep() {
    const packageItems = resolvedCartItems.filter(
        item => item.type === "service_package"
    );

    const item = packageItems[packageStepIndex];
    const container = $("packageStepContent");

    if (!item || !container) return;

    const differentEvent =
        container.querySelector('[data-package-field="differentEvent"]')?.checked === true;

    packageDetails[getPackageDetailKey(item)] = {
        packageNotes:
            container.querySelector('[data-package-field="packageNotes"]')?.value.trim() || "",
        differentEvent,
        eventDate:
            container.querySelector('[data-package-field="eventDate"]')?.value || "",
        setupTimeSlot:
            container.querySelector('[data-package-field="setupTimeSlot"]')?.value || "",
        eventAddress:
            container.querySelector('[data-package-field="eventAddress"]')?.value.trim() || "",
        districtId:
            container.querySelector('[data-package-field="districtId"]')?.value ||
            $("tvDistrictSelect")?.value || "q7"
    };
}

function saveBookingDraft() {
    capturePackageStep();

    const formFields = {};

    [
        "fullName",
        "company",
        "phone",
        "email",
        "eventDate",
        "eventTime",
        "location",
        "notes",
        "tvDistrictSelect",
        "tvAddonQty_staff",
        "tvAddonQty_flower",
        "tvAddonQty_vipSet",
        "tvAddonQty_standee"
    ].forEach(id => {
        const field = $(id);
        if (field) formFields[id] = field.value;
    });

    formFields.includeVat = $("tvVatCheckbox")?.checked !== false;

    try {
        localStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify({
            formFields,
            packageDetails,
            packageStepIndex
        }));
    } catch (error) {
        console.error("Không thể lưu tiến trình đặt tiệc:", error);
    }
}

function restoreBookingDraft() {
    let draft;

    try {
        draft = JSON.parse(
            localStorage.getItem(BOOKING_DRAFT_KEY) || "null"
        );
    } catch (error) {
        console.error("Không đọc được tiến trình đặt tiệc:", error);
        return;
    }

    if (!draft || typeof draft !== "object") return;

    if (draft.formFields && typeof draft.formFields === "object") {
        Object.entries(draft.formFields).forEach(([id, value]) => {
            const field = $(id);

            if (!field || id === "includeVat" || value == null) return;

            field.value = String(value);
        });

        if (
            typeof draft.formFields.includeVat === "boolean" &&
            $("tvVatCheckbox")
        ) {
            $("tvVatCheckbox").checked = draft.formFields.includeVat;
        }
    }

    if (
        draft.packageDetails &&
        typeof draft.packageDetails === "object" &&
        !Array.isArray(draft.packageDetails)
    ) {
        packageDetails = draft.packageDetails;
    }

    if (
        Number.isInteger(draft.packageStepIndex) &&
        draft.packageStepIndex >= 0
    ) {
        packageStepIndex = draft.packageStepIndex;
    }
}

// ==========================================
// LOAD SERVICE DATA
// ==========================================

async function loadBookingServices() {
    serviceSelect.disabled = true;
    packageSelect.disabled = true;

    serviceSelect.replaceChildren(
        new Option("Đang tải danh sách dịch vụ...", "")
    );

    packageSelect.replaceChildren(
        new Option("Đang chờ danh sách dịch vụ...", "")
    );

    try {
        const servicesResponse = await fetch(
            window.teaventoApiUrl("/api/services"),
            {
                credentials: "include"
            }
        );

        let serviceData;

        try {
            serviceData = await servicesResponse.json();
        } catch {
            throw new Error("API dịch vụ trả về dữ liệu không hợp lệ.");
        }

        if (
            !serviceData ||
            typeof serviceData !== "object" ||
            Array.isArray(serviceData)
        ) {
            throw new Error("API dịch vụ trả về dữ liệu không hợp lệ.");
        }

        if (!servicesResponse.ok) {
            throw new Error(
                serviceData.error || "Không tải được danh sách dịch vụ."
            );
        }

        const databaseServices = Array.isArray(serviceData.services)
            ? serviceData.services
            : [];

        services = databaseServices
            .filter(service =>
                service &&
                service.id != null &&
                String(service.id).trim() &&
                typeof service.name === "string" &&
                service.name.trim()
            )
            .map(service => {
                const rawPackages = Array.isArray(service.packages)
                    ? service.packages
                    : Array.isArray(service.metadata?.packages)
                        ? service.metadata.packages
                        : [];

                const apiPackages = rawPackages
                    .filter(item =>
                        item &&
                        item.id != null &&
                        String(item.id).trim() &&
                        typeof (item.package_name || item.name) === "string" &&
                        (item.package_name || item.name).trim() &&
                        Number.isFinite(Number(item.price)) &&
                        Number(item.price) >= 0
                    )
                    .map(item => ({
                        id: item.id == null ? null : String(item.id),
                        name: (item.package_name || item.name).trim(),
                        price: Number(item.price),
                        description: item.description || ""
                    }));

                return {
                    id: String(service.id),
                    name: service.name.trim(),
                    minimum: Number(service.min_guests || 1),
                    unit: service.unit || "khách",
                    leadTimeHours: Number(service.lead_time_hours || 24),
                    packages: apiPackages
                };
            })
            .filter(service => service.packages.length > 0);

        if (!services.length) {
            throw new Error(
                "API hiện chưa có dịch vụ kèm gói hợp lệ để đặt."
            );
        }

        try {
            const productsResponse = await fetch(
                window.teaventoApiUrl("/api/products"),
                {
                    credentials: "include"
                }
            );

            const productData = await productsResponse.json();

            if (!productsResponse.ok) {
                throw new Error(
                    productData.error || "Không tải được danh sách món lẻ."
                );
            }

            products = Array.isArray(productData.products)
                ? productData.products
                : [];

        } catch (error) {
            products = [];
            console.error("Booking products:", error);
        }

        populateServices();
        serviceSelect.disabled = false;

        restoreBookingSelection();
        restoreBookingDraft();
        loadBookingCartItems();

    } catch (error) {
        console.error("Booking services:", error);

        const message =
            error instanceof TypeError && /fetch/i.test(error.message)
                ? "Không thể kết nối máy chủ dịch vụ. Vui lòng thử lại sau."
                : error.message || "Không tải được danh sách dịch vụ.";

        serviceSelect.replaceChildren(new Option(message, ""));
        serviceSelect.disabled = true;

        packageSelect.replaceChildren(
            new Option("Không tải được danh sách gói.", "")
        );

        packageSelect.disabled = true;

        showBookingSubmitMessage(message, true);
    }
}

// ==========================================
// POPULATE SERVICES
// ==========================================

function populateServices() {
    serviceSelect.innerHTML =
        '<option value="">-- Chọn dịch vụ --</option>';

    services.forEach(service => {
        const option = document.createElement("option");

        option.value = service.id;
        option.textContent = service.name;

        serviceSelect.appendChild(option);
    });
}

// ==========================================
// POPULATE PACKAGES
// ==========================================

function populatePackages() {
    const service = getService(serviceSelect.value);

    packageSelect.replaceChildren(
        new Option("-- Chọn gói tiệc --", "")
    );

    packageSelect.value = "";
    packageSelect.disabled = true;

    if (!service) {
        guestCount.min = 1;

        $("quantityLabel").textContent = "Số lượng khách *";

        $("minimumGuest").textContent =
            "Vui lòng chọn gói dịch vụ.";

        updateSummary();
        return;
    }

    const unit = service.unit || "khách";

    $("quantityLabel").textContent =
        unit === "hộp"
            ? "Số lượng hộp quà *"
            : "Số lượng khách *";

    guestCount.placeholder =
        unit === "hộp"
            ? "Nhập số lượng hộp quà"
            : "Nhập số lượng khách";

    service.packages.forEach(item => {
        const option = document.createElement("option");

        option.value = getPackageOptionValue(item);

        option.textContent =
            `${item.name} - ${formatCurrency(item.price)}/${unit}`;

        packageSelect.appendChild(option);
    });

    packageSelect.disabled = service.packages.length === 0;

    guestCount.min = service.minimum;

    $("minimumGuest").textContent =
        `Tối thiểu ${service.minimum} ${unit}.`;

    updateSummary();
}

// ==========================================
// PRICE SUMMARY
// ==========================================

function updateSummary() {
    const packageItems = resolvedCartItems.filter(
        item => item.type === "service_package"
    );

    if (packageItems.length) {
        const selectedItem =
            packageItems.length === 1 ? packageItems[0] : null;

        const guestTotal = packageItems.reduce(
            (total, item) => total + item.quantity,
            0
        );

        $("summaryService").textContent = selectedItem
            ? selectedItem.serviceName
            : `${new Set(packageItems.map(item => item.serviceId)).size} dịch vụ`;

        $("summaryPackage").textContent = selectedItem
            ? selectedItem.packageName
            : `${packageItems.length} gói tiệc`;

        $("summaryPrice").textContent = selectedItem
            ? `${formatCurrency(selectedItem.unitPrice)}/${selectedItem.unit}`
            : "Theo từng gói";

        $("summaryGuests").textContent =
            `${guestTotal} ${selectedItem?.unit || "khách"}`;

        updateBookingQuoteItems(resolvedCartItems);

        return;
    }

    const service = getService(serviceSelect.value);
    const selectedPackage = getSelectedPackage();

    const unit = service ? service.unit || "khách" : "khách";

    const quantity = Number(guestCount.value);

    const validQuantity =
        Number.isInteger(quantity) && quantity > 0
            ? quantity
            : 0;

    const price = selectedPackage ? selectedPackage.price : 0;
    const total = price * validQuantity;

    $("summaryService").textContent =
        service ? service.name : "Chưa chọn";

    $("summaryPackage").textContent =
        selectedPackage ? selectedPackage.name : "Chưa chọn";

    $("summaryPrice").textContent =
        `${formatCurrency(price)}/${unit}`;

    $("summaryGuests").textContent =
        `${validQuantity} ${unit}`;

    $("totalPrice").textContent = formatCurrency(total);

    const manualQuoteItem =
        service && selectedPackage && validQuantity
            ? [{
                serviceId: service.id,
                packageId: selectedPackage.id ?? null,
                type: "service_package",
                serviceName: service.name,
                packageName: selectedPackage.name,
                unitPrice: price,
                quantity: validQuantity,
                total,
                unit: service.unit
            }]
            : [];

    updateBookingQuoteItems([
        ...resolvedCartItems.filter(item => item.type === "product"),
        ...manualQuoteItem
    ]);

    if (service && validQuantity < service.minimum) {
        $("minimumGuest").textContent =
            `Vui lòng nhập tối thiểu ${service.minimum} ${unit}.`;

        $("minimumGuest").style.color = "#c62828";

    } else if (service) {
        $("minimumGuest").textContent =
            `Tối thiểu ${service.minimum} ${unit}. Số lượng hợp lệ.`;

        $("minimumGuest").style.color = "#2e7d32";

    } else {
        $("minimumGuest").textContent =
            "Vui lòng chọn gói dịch vụ.";
    }
}

// ==========================================
// FORM EVENTS
// ==========================================

serviceSelect.addEventListener("change", populatePackages);
packageSelect.addEventListener("change", updateSummary);
guestCount.addEventListener("input", updateSummary);

bookingForm.addEventListener("input", saveBookingDraft);
bookingForm.addEventListener("change", saveBookingDraft);

$("eventDate").min = getToday();

// ==========================================
// BOOKING VALIDATION
// ==========================================

function showBookingSubmitMessage(message, isError = false) {
    const status = $("bookingSubmitMessage");

    if (!status) return;

    status.textContent = message;

    status.style.color = isError
        ? "#b91c1c"
        : "#166534";

    status.hidden = !message;
}

function getOrderItems() {
    if (selectedCartItems.length > 1) {
        throw new Error(
            "Bạn chỉ có thể đặt 1 gói dịch vụ trong một lần. Vui lòng chỉ chọn một gói để tiếp tục."
        );
    }

    if (
        selectedCartItems.length &&
        resolvedCartItems.length !== selectedCartItems.length
    ) {
        throw new Error(
            "Một số sản phẩm trong giỏ không còn hợp lệ. Vui lòng quay lại giỏ hàng."
        );
    }

    const packageItems = resolvedCartItems.filter(
        item => item.type === "service_package"
    );

    if (
        selectedCartItems.length &&
        (
            packageItems.length !== 1 ||
            resolvedCartItems.length !== 1
        )
    ) {
        throw new Error(
            "Vui lòng chỉ chọn một gói dịch vụ để đặt tiệc."
        );
    }

    const productItems = resolvedCartItems.filter(
        item => item.type === "product"
    );

    const items = packageItems.map(item => {
        const detail =
            packageDetails[getPackageDetailKey(item)] || {};

        let eventOverride = null;

        if (detail.differentEvent) {
            if (
                !detail.eventDate ||
                !detail.setupTimeSlot ||
                !detail.eventAddress ||
                !detail.districtId
            ) {
                throw new Error(
                    `Vui lòng hoàn tất thông tin sự kiện riêng cho gói ${item.packageName}.`
                );
            }

            eventOverride = {
                eventDate: detail.eventDate,
                setupTimeSlot: detail.setupTimeSlot,
                eventAddress: detail.eventAddress,
                districtId: detail.districtId
            };
        }

        return {
            type: "service_package",
            serviceId: item.serviceId,
            packageId: item.packageId,
            packageName: item.packageName,
            quantity: item.quantity,
            packageNotes: detail.packageNotes || "",
            eventOverride
        };
    });

    if (!packageItems.length) {
        const service = getService(serviceSelect.value);
        const selectedPackage = getSelectedPackage();
        const quantity = Number(guestCount.value);

        if (!service || !selectedPackage) {
            throw new Error(
                "Vui lòng chọn dịch vụ và gói tiệc."
            );
        }

        if (
            !Number.isInteger(quantity) ||
            quantity < service.minimum
        ) {
            throw new Error(
                `Số lượng tối thiểu là ${service.minimum} ${service.unit}.`
            );
        }

        items.push({
            type: "service_package",
            serviceId: service.id,
            packageId: selectedPackage.id ?? null,
            packageName: selectedPackage.name,
            quantity,
            packageNotes: "",
            eventOverride: null
        });
    }

    productItems.forEach(item => {
        items.push({
            type: "product",
            productId: item.productId,
            quantity: item.quantity
        });
    });

    return items;
}

function getAppliedVoucherCode() {
    try {
        const appliedVoucher = JSON.parse(
            localStorage.getItem("teavento_applied_voucher") || "null"
        );

        return appliedVoucher?.voucher?.code || null;

    } catch (error) {
        console.error("Không đọc được voucher đã áp dụng:", error);
        return null;
    }
}

function removeSubmittedCartItems() {
    const submittedIds = new Set(
        selectedCartItems.map(
            item => `${item.type || "service_package"}:${item.id}`
        )
    );

    try {
        const currentCart = JSON.parse(
            localStorage.getItem("teavento_cart") || "[]"
        );

        if (Array.isArray(currentCart)) {
            const remainingItems = currentCart.filter(
                item => !submittedIds.has(
                    `${item.type || "service_package"}:${item.id}`
                )
            );

            localStorage.setItem(
                "teavento_cart",
                JSON.stringify(remainingItems)
            );
        }

        localStorage.removeItem(BOOKING_CART_KEY);
        localStorage.removeItem(BOOKING_SELECTION_KEY);
        localStorage.removeItem(BOOKING_DRAFT_KEY);
        localStorage.removeItem("teavento_applied_voucher");

    } catch (error) {
        console.error(
            "Không thể cập nhật giỏ hàng sau khi đặt tiệc:",
            error
        );
    }

    selectedCartItems = [];
    resolvedCartItems = [];
}

// ==========================================
// SUBMIT BOOKING
// ==========================================

bookingForm.addEventListener("submit", async event => {
    event.preventDefault();

    showBookingSubmitMessage("");

    if (!bookingCurrentUser) {
        await checkBookingSession();
    }

    if (!bookingCurrentUser) {
        redirectToMainLogin();
        return;
    }

    const phone = $("phone").value.trim();

    if (!/^0\d{9}$/.test(phone)) {
        showBookingSubmitMessage(
            "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0.",
            true
        );
        return;
    }

    const eventDate = $("eventDate").value;
    const eventTime = $("eventTime").value;

    const selectedDateTime = new Date(
        `${eventDate}T${eventTime}`
    );

    if (
        !eventDate ||
        eventDate < getToday() ||
        !eventTime ||
        !Number.isFinite(selectedDateTime.getTime()) ||
        selectedDateTime < new Date()
    ) {
        showBookingSubmitMessage(
            "Vui lòng kiểm tra ngày và giờ tổ chức.",
            true
        );
        return;
    }

    let items;

    try {
        items = getOrderItems();

    } catch (error) {
        showBookingSubmitMessage(error.message, true);
        return;
    }

    const submitButton =
        bookingForm.querySelector('button[type="submit"]');

    submitButton.disabled = true;

    try {
        const response = await fetch(
            window.teaventoApiUrl("/api/orders"),
            {
                method: "POST",
                credentials: "include",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    fullName: $("fullName").value.trim(),
                    phone,
                    company: $("company").value.trim(),
                    eventDate,
                    setupTimeSlot: eventTime,
                    eventAddress: $("location").value.trim(),
                    districtId: $("tvDistrictSelect")?.value || "q7",
                    notes: $("notes").value.trim(),
                    items,

                    addonQuantities: {
                        staff: Number($("tvAddonQty_staff")?.value || 0),
                        flower: Number($("tvAddonQty_flower")?.value || 0),
                        vipSet: Number($("tvAddonQty_vipSet")?.value || 0),
                        standee: Number($("tvAddonQty_standee")?.value || 0)
                    },

                    includeVat:
                        $("tvVatCheckbox")?.checked !== false,

                    voucherCode: getAppliedVoucherCode(),

                    paymentMethodCode:
                        document.querySelector(
                            'input[name="pay_gateway"]:checked'
                        )?.value === "PayPal Sandbox"
                            ? "paypal"
                            : null
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error || "Không thể tạo đơn đặt tiệc."
            );
        }

        removeSubmittedCartItems();

        $("totalPrice").textContent = formatCurrency(
            Number(result.order.total_amount)
        );

        if (
            document.querySelector(
                'input[name="pay_gateway"]:checked'
            )?.value === "PayPal Sandbox"
        ) {
            submitButton.textContent =
                "Đang chuyển đến PayPal...";

            const paypalResponse = await fetch(
                window.teaventoApiUrl("/api/paypal/create-order"),
                {
                    method: "POST",
                    credentials: "include",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        amountVnd: Number(result.order.total_amount),
                        localOrderId: result.order.order_code
                    })
                }
            );

            const paypalResult = await paypalResponse.json();

            if (!paypalResponse.ok) {
                showBookingSubmitMessage(
                    `Đơn đã được lưu với trạng thái thanh toán pending. Không thể chuyển đến PayPal: ${paypalResult.error || "Lỗi kết nối."}`,
                    true
                );

                submitButton.disabled = false;
                submitButton.textContent = "Đặt tiệc";

                return;
            }

            window.location.assign(paypalResult.approveUrl);
            return;
        }

        showBookingSubmitMessage(
            `Đặt tiệc thành công. Mã đơn: ${result.order.order_code}. Tổng thanh toán: ${formatCurrency(Number(result.order.total_amount))}.`
        );

    } catch (error) {
        showBookingSubmitMessage(
            error.message || "Không thể kết nối máy chủ để lưu đơn.",
            true
        );

    } finally {
        if (
            !document.querySelector(
                'input[name="pay_gateway"]:checked'
            )?.value?.includes("PayPal")
        ) {
            submitButton.disabled = false;
        }
    }
});

bookingForm
    .querySelector('button[type="submit"]')
    .addEventListener("click", async event => {

        if (bookingCurrentUser) return;

        event.preventDefault();

        const user = await checkBookingSession();

        if (user) {
            await loadBookingCustomerProfile(user);

            bookingForm.requestSubmit();

            return;
        }

        redirectToMainLogin();
    });

// ==========================================
// INITIALIZE
// ==========================================

loadBookingServices();

// ==========================================
// MAIN WEBSITE SESSION
// ==========================================

function redirectToMainLogin() {
    saveBookingDraft();

    const loginUrl = new URL(
        "index.html",
        document.baseURI
    );

    loginUrl.searchParams.set(
        "login",
        "required"
    );

    loginUrl.searchParams.set(
        "returnTo",
        "pages/booking/index.html"
    );

    window.location.assign(loginUrl.href);
}

// Kiểm tra phiên đăng nhập hiện tại

async function checkBookingSession() {
    try {
        const response = await fetch(
            window.teaventoApiUrl("/api/auth/session"),
            {
                credentials: "include"
            }
        );

        if (!response.ok) {
            throw new Error(
                "Không kiểm tra được phiên đăng nhập."
            );
        }

        const result = await response.json();

        bookingCurrentUser = result.user;

        if (
            bookingCurrentUser &&
            bookingCurrentUser.role !== "customer"
        ) {
            bookingCurrentUser = null;
        }

        return bookingCurrentUser;

    } catch (error) {
        console.error("Booking session:", error);

        bookingCurrentUser = null;

        return null;
    }
}

// ==========================================
// CUSTOMER PROFILE
// ==========================================

async function loadBookingCustomerProfile(user) {
    if (!user) return;

    $("fullName").value =
        user.full_name || user.username || "";

    $("email").value =
        user.email || "";

    $("email").readOnly =
        Boolean(user.email);

    try {
        const response = await fetch(
            window.teaventoApiUrl("/api/profile"),
            {
                credentials: "include"
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.error || "Không tải được hồ sơ khách hàng."
            );
        }

        const profile = result.profile || {};

        $("fullName").value =
            profile.full_name || $("fullName").value;

        $("phone").value =
            profile.phone || "";

        $("company").value =
            profile.company_name || "";

        $("email").value =
            result.profile?.email || user.email || "";

        $("email").readOnly =
            Boolean($("email").value);

    } catch (error) {
        console.error(
            "Booking customer profile:",
            error.message
        );
    }
}

checkBookingSession().then(loadBookingCustomerProfile);

// ==========================================
// [DEV: Thảo] HIỂN THỊ GÓI ĐÃ CHỌN TỪ GIỎ HÀNG
// ==========================================

function updateBookingQuoteItems(packageItems) {
    window.teaventoBookingQuoteItems = packageItems;

    document.dispatchEvent(
        new CustomEvent("teaventoBookingItemsUpdated")
    );
}

function restoreBookingSelection() {
    let selection;

    try {
        selection = JSON.parse(
            localStorage.getItem(BOOKING_SELECTION_KEY) || "null"
        );

    } catch (error) {
        console.error(
            "Không đọc được lựa chọn đặt tiệc:",
            error
        );

        return;
    }

    if (!selection) return;

    const service = getService(selection.serviceId);

    if (!service) return;

    const selectedPackage = findServicePackage(
        service,
        selection.packageId,
        selection.packageName
    );

    serviceSelect.value = service.id;

    populatePackages();

    if (!selectedPackage) {
        packageSelect.value = "";

        showBookingSubmitMessage(
            "Không tìm thấy đúng gói dịch vụ đã lưu. Vui lòng chọn lại, hệ thống không tự chọn gói khác.",
            true
        );

        return;
    }

    packageSelect.value =
        getPackageOptionValue(selectedPackage);

    guestCount.value =
        String(service.minimum);

    updateSummary();
}

// ==========================================
// RESOLVE CART ITEM
// ==========================================

function resolveCartItem(item) {
    if (!item || item.id == null) return null;

    const product = products.find(
        entry =>
            String(entry.id) ===
            String(item.productId ?? item.id)
    );

    const isProduct =
        item.type === "product" ||
        (
            product &&
            item.price != null &&
            item.quantity != null
        );

    if (isProduct) {
        if (!product) return null;

        const quantity = Number(item.quantity);

        if (
            !Number.isInteger(quantity) ||
            quantity <= 0
        ) {
            return null;
        }

        const price = Number(product.price);

        return {
            id: String(product.id),
            type: "product",
            productId: product.id,
            name: product.name,
            category: product.category || "Món lẻ",
            unit: item.unitLabel || "set",
            unitPrice: price,
            quantity,
            total: price * quantity
        };
    }

    let service = item.serviceId != null
        ? getService(item.serviceId)
        : null;

    if (!service && item.serviceId == null) {
        service = services.find(
            entry =>
                String(item.id).startsWith(`${entry.id}-`)
        );
    }

    if (!service) return null;

    const idSuffix = String(item.id).slice(
        String(service.id).length + 1
    );

    const packageName =
        item.packageName ||
        (
            String(item.name || "").startsWith(`${service.name} - `)
                ? String(item.name).slice(service.name.length + 3)
                : ""
        );

    let selectedPackage = findServicePackage(
        service,
        item.packageId ?? item.servicePackageId ?? null,
        packageName
    );

    if (
        !selectedPackage &&
        item.packageId == null &&
        item.servicePackageId == null
    ) {
        const legacyName = packageName || idSuffix;

        const matches = service.packages.filter(
            entry =>
                entry.name.toLowerCase() ===
                legacyName.toLowerCase()
        );

        selectedPackage =
            matches.length === 1 ? matches[0] : null;
    }

    const quantity = Number(item.pax ?? item.quantity);

    if (
        !selectedPackage ||
        !Number.isInteger(quantity) ||
        quantity < service.minimum
    ) {
        return null;
    }

    return {
        id: String(item.id),
        type: "service_package",
        serviceId: service.id,
        packageId: selectedPackage.id ?? null,
        serviceName: service.name,
        packageName: selectedPackage.name,
        category: service.name,
        unit: service.unit,
        unitPrice: selectedPackage.price,
        quantity,
        total: selectedPackage.price * quantity
    };
}

// ==========================================
// RENDER PACKAGE STEPS
// ==========================================

function renderPackageSteps() {
    const section = $("packageSteps");
    const content = $("packageStepContent");

    const packageItems = resolvedCartItems.filter(
        item => item.type === "service_package"
    );

    if (!section || !content) return;

    section.hidden = packageItems.length < 2;

    if (packageItems.length < 2) return;

    packageStepIndex = Math.min(
        packageStepIndex,
        packageItems.length - 1
    );

    const item = packageItems[packageStepIndex];

    const detail =
        packageDetails[getPackageDetailKey(item)] || {};

    const districtSelect = $("tvDistrictSelect");

    const districtOptions = districtSelect
        ? Array.from(districtSelect.options).map(option => `
            <option
                value="${escapeBookingHTML(option.value)}"
                ${option.value === (detail.districtId || districtSelect.value)
                    ? "selected"
                    : ""}>
                ${escapeBookingHTML(option.textContent)}
            </option>
        `).join("")
        : "";

    $("packageStepIndicator").textContent =
        `Gói ${packageStepIndex + 1} / ${packageItems.length}`;

    content.innerHTML = `
        <article class="booking-package-step-card">

            <h4>
                ${escapeBookingHTML(item.serviceName)}
                —
                ${escapeBookingHTML(item.packageName)}
            </h4>

            <p>
                ${item.quantity}
                ${escapeBookingHTML(item.unit)}
                ·
                ${formatCurrency(item.unitPrice)}/${escapeBookingHTML(item.unit)}
            </p>

            <p class="booking-package-step-total">
                Thành tiền: ${formatCurrency(item.total)}
            </p>

            <label for="packageStepNotes">
                Yêu cầu riêng cho gói này
            </label>

            <textarea
                id="packageStepNotes"
                data-package-field="packageNotes"
                maxlength="1000"
                rows="3">${escapeBookingHTML(detail.packageNotes || "")}</textarea>

            <label class="booking-package-event-toggle">

                <input
                    type="checkbox"
                    data-package-field="differentEvent"
                    ${detail.differentEvent ? "checked" : ""}>

                Gói này có ngày, giờ hoặc địa điểm tổ chức khác

            </label>

            <div
                class="booking-package-event-fields"
                ${detail.differentEvent ? "" : "hidden"}>

                <label for="packageEventDate">
                    Ngày tổ chức riêng
                </label>

                <input
                    id="packageEventDate"
                    type="date"
                    data-package-field="eventDate"
                    min="${getToday()}"
                    value="${escapeBookingHTML(detail.eventDate || "")}"
                    ${detail.differentEvent ? "required" : ""}>

                <label for="packageEventTime">
                    Giờ setup riêng
                </label>

                <input
                    id="packageEventTime"
                    type="time"
                    data-package-field="setupTimeSlot"
                    value="${escapeBookingHTML(detail.setupTimeSlot || "")}"
                    ${detail.differentEvent ? "required" : ""}>

                <label for="packageEventAddress">
                    Địa điểm riêng
                </label>

                <input
                    id="packageEventAddress"
                    type="text"
                    data-package-field="eventAddress"
                    maxlength="500"
                    value="${escapeBookingHTML(detail.eventAddress || "")}"
                    ${detail.differentEvent ? "required" : ""}>

                <label for="packageEventDistrict">
                    Quận / Huyện
                </label>

                <select
                    id="packageEventDistrict"
                    data-package-field="districtId"
                    ${detail.differentEvent ? "required" : ""}>
                    ${districtOptions}
                </select>

            </div>

        </article>
    `;

    $("previousPackageStep").disabled =
        packageStepIndex === 0;

    $("nextPackageStep").textContent =
        packageStepIndex === packageItems.length - 1
            ? "Xem tổng kết"
            : "Tiếp tục";
}

// ==========================================
// PACKAGE STEP EVENTS
// ==========================================

$("packageStepContent").addEventListener("input", () => {
    capturePackageStep();
    saveBookingDraft();
});

$("packageStepContent").addEventListener("change", event => {
    capturePackageStep();

    if (
        event.target.matches(
            '[data-package-field="differentEvent"]'
        )
    ) {
        renderPackageSteps();
    }

    saveBookingDraft();
});

$("previousPackageStep").addEventListener("click", () => {
    capturePackageStep();

    if (packageStepIndex > 0) {
        packageStepIndex -= 1;
    }

    renderPackageSteps();
    saveBookingDraft();
});

$("nextPackageStep").addEventListener("click", () => {
    capturePackageStep();

    const currentFields = $("packageStepContent");

    const eventEnabled = currentFields.querySelector(
        '[data-package-field="differentEvent"]'
    )?.checked;

    if (eventEnabled) {
        const eventInputs = currentFields.querySelectorAll(
            ".booking-package-event-fields [required]"
        );

        if (
            Array.from(eventInputs).some(
                input => !input.value.trim()
            )
        ) {
            currentFields.querySelector(
                ".booking-package-event-fields [required]:invalid"
            )?.focus();

            return;
        }
    }

    const packageCount = resolvedCartItems.filter(
        item => item.type === "service_package"
    ).length;

    if (packageStepIndex < packageCount - 1) {
        packageStepIndex += 1;

        renderPackageSteps();
        saveBookingDraft();

        return;
    }

    saveBookingDraft();

    document.querySelector(".booking-summary")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});

$("bookingCartItems").addEventListener("click", event => {
    const editButton = event.target.closest(
        "[data-edit-package]"
    );

    if (!editButton) return;

    packageStepIndex =
        Number(editButton.dataset.editPackage) || 0;

    renderPackageSteps();

    $("packageSteps").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
});

// ==========================================
// LOAD BOOKING CART ITEMS
// ==========================================

function loadBookingCartItems() {
    const summary = $("bookingCartSummary");
    const itemsContainer = $("bookingCartItems");

    if (!summary || !itemsContainer) return;

    selectedCartItems = [];

    try {
        selectedCartItems = JSON.parse(
            localStorage.getItem(BOOKING_CART_KEY) || "[]"
        );

        if (!Array.isArray(selectedCartItems)) {
            selectedCartItems = [];
        }

        if (!selectedCartItems.length) {
            const draft = JSON.parse(
                localStorage.getItem(BOOKING_DRAFT_KEY) || "null"
            );

            if (draft && draft.productId != null) {
                const cart = JSON.parse(
                    localStorage.getItem("teavento_cart") || "[]"
                );

                const draftItem = Array.isArray(cart)
                    ? cart.find(
                        item =>
                            String(item.productId ?? item.id) ===
                            String(draft.productId)
                    )
                    : null;

                if (draftItem) {
                    selectedCartItems = [{
                        ...draftItem,
                        quantity:
                            Number(draft.quantity) ||
                            Number(draftItem.quantity)
                    }];
                }
            }
        }

    } catch (error) {
        console.error(
            "Không đọc được dữ liệu giỏ hàng:",
            error
        );

        selectedCartItems = [];
    }

    resolvedCartItems = selectedCartItems
        .map(resolveCartItem)
        .filter(Boolean);

    if (
        selectedCartItems.length === 1 &&
        resolvedCartItems.length === 1 &&
        resolvedCartItems[0].type === "service_package"
    ) {
        const cartPackage = resolvedCartItems[0];

        const service = getService(
            cartPackage.serviceId
        );

        const selectedPackage = service
            ? findServicePackage(
                service,
                cartPackage.packageId,
                cartPackage.packageName
            )
            : null;

        if (service && selectedPackage) {
            serviceSelect.value = service.id;

            populatePackages();

            packageSelect.value =
                getPackageOptionValue(selectedPackage);

            guestCount.value =
                String(cartPackage.quantity);

            showBookingSubmitMessage("");
        }

    } else if (selectedCartItems.length > 1) {
        showBookingSubmitMessage(
            "Bạn chỉ có thể đặt 1 gói dịch vụ trong một lần. Vui lòng quay lại giỏ hàng và chỉ chọn một gói.",
            true
        );
    }

    itemsContainer.replaceChildren();

    const packageItemCount = resolvedCartItems.filter(
        item => item.type === "service_package"
    ).length;

    let packageIndex = 0;

    resolvedCartItems.forEach(item => {
        const row = document.createElement("div");

        row.className = "booking-cart-row";

        const info = document.createElement("div");

        const name = document.createElement("strong");

        name.textContent =
            item.type === "service_package"
                ? `${item.serviceName} — ${item.packageName}`
                : item.name;

        const detail = document.createElement("p");

        detail.textContent =
            item.type === "service_package"
                ? `${item.quantity} ${item.unit}`
                : `${item.quantity} ${item.unit} · Món lẻ`;

        const unitPrice = document.createElement("small");

        unitPrice.textContent =
            `${formatCurrency(item.unitPrice)} / ${item.unit}`;

        const lineTotal = document.createElement("strong");

        lineTotal.textContent =
            formatCurrency(item.total);

        info.append(
            name,
            detail,
            unitPrice
        );

        if (item.type === "service_package") {
            const packageDetail =
                packageDetails[getPackageDetailKey(item)] || {};

            if (packageItemCount > 1) {
                const editButton =
                    document.createElement("button");

                editButton.type = "button";

                editButton.className =
                    "booking-package-edit";

                editButton.dataset.editPackage =
                    String(packageIndex);

                editButton.textContent =
                    "Chỉnh sửa thông tin gói";

                info.appendChild(editButton);
            }

            if (packageDetail.packageNotes) {
                const notes =
                    document.createElement("small");

                notes.textContent =
                    `Yêu cầu riêng: ${packageDetail.packageNotes}`;

                info.appendChild(notes);
            }

            if (packageDetail.differentEvent) {
                const event =
                    document.createElement("small");

                event.textContent =
                    `Sự kiện riêng: ${packageDetail.eventDate} ${packageDetail.setupTimeSlot} · ${packageDetail.eventAddress}`;

                info.appendChild(event);
            }

            packageIndex += 1;
        }

        row.append(
            info,
            lineTotal
        );

        itemsContainer.appendChild(row);
    });

    summary.hidden = resolvedCartItems.length === 0;

    const hasPackage = resolvedCartItems.some(
        item => item.type === "service_package"
    );

    [
        serviceSelect,
        packageSelect,
        guestCount
    ].forEach(input => {
        input.required = !hasPackage;

        input.closest(".form-group").hidden =
            hasPackage;
    });

    if (
        selectedCartItems.length !==
        resolvedCartItems.length
    ) {
        showBookingSubmitMessage(
            "Một số sản phẩm trong giỏ không có trong danh mục hiện tại. Vui lòng kiểm tra lại giỏ hàng.",
            true
        );
    }

    renderPackageSteps();
    updateSummary();
}
