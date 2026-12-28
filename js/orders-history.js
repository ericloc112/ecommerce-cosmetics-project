"use strict";

(() => {
    const status = document.getElementById("orderHistoryStatus");
    const orderList = document.getElementById("orderHistoryList");
    const legacySection = document.getElementById("legacyHistorySection");
    const legacyList = document.getElementById("legacyHistoryList");
    const legacyStorageKey = "teavento_bookings_v1";

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function formatCurrency(value) {
        return new Intl.NumberFormat("vi-VN", {
            style: "currency",
            currency: "VND"
        }).format(Number(value) || 0);
    }

    function formatDate(value) {
        if (!value) return "Chưa có thông tin";
        const date = new Date(`${value}T00:00:00`);
        return Number.isNaN(date.getTime())
            ? escapeHTML(value)
            : date.toLocaleDateString("vi-VN");
    }

    function statusLabel(value) {
        return ({
            pending: "Chờ xác nhận",
            assigned: "Đã phân công",
            setting_up: "Đang setup",
            completed: "Hoàn thành",
            cancelled: "Đã hủy"
        })[value] || "Đang xử lý";
    }

    function statusClass(value) {
        return ({
            pending: "status-pending",
            assigned: "status-assigned",
            setting_up: "status-assigned",
            completed: "status-completed",
            cancelled: "status-cancelled"
        })[value] || "status-assigned";
    }

    function renderOrders(orders) {
        if (!orders.length) {
            orderList.innerHTML = `
                <div class="empty-history">
                    <i class="fa-solid fa-calendar-xmark"></i>
                    <p>Bạn chưa có đơn đặt tiệc nào.</p>
                    <a href="pages/booking/index.html" class="btn btn-primary">Đặt tiệc ngay</a>
                </div>
            `;
            return;
        }

        orderList.innerHTML = orders.map(order => {
            const items = Array.isArray(order.order_items) ? order.order_items : [];
            const itemRows = items.map(item => {
                const customization = item.customization || {};
                const event = customization.event_override;
                const isProduct = customization.item_type === "product";
                const detailLines = [
                    `${Number(item.quantity) || 0} ${isProduct ? "sản phẩm" : "khách"} · ${formatCurrency(item.unit_price)} / ${isProduct ? "sản phẩm" : "khách"}`,
                    customization.package_notes
                        ? `Yêu cầu riêng: ${escapeHTML(customization.package_notes)}`
                        : "",
                    event
                        ? `Sự kiện riêng: ${formatDate(event.event_date)} ${escapeHTML(event.setup_time_slot || "")} · ${escapeHTML(event.event_address || "")}`
                        : ""
                ].filter(Boolean);

                return `
                    <li class="order-history-item">
                        <div>
                            <strong>${escapeHTML(item.service_name)} — ${escapeHTML(item.package_name)}</strong>
                            ${detailLines.map(line => `<small>${line}</small>`).join("")}
                        </div>
                        <strong>${formatCurrency(item.line_total)}</strong>
                    </li>
                `;
            }).join("");

            return `
                <article class="history-card">
                    <h3>${escapeHTML(order.order_code)}</h3>
                    <span class="status-badge ${statusClass(order.order_status)}">${escapeHTML(statusLabel(order.order_status))}</span>
                    <p><strong>Ngày tổ chức:</strong> ${formatDate(order.event_date)} · ${escapeHTML(order.setup_time_slot)}</p>
                    <p><strong>Địa điểm:</strong> ${escapeHTML(order.event_address)}, ${escapeHTML(order.district)}</p>
                    <p><strong>Tổng số khách:</strong> ${Number(order.guest_count) || 0}</p>
                    <ul class="order-history-items">${itemRows}</ul>
                    <p><strong>Thanh toán:</strong> ${escapeHTML(order.payment_status || "Chưa cập nhật")}</p>
                    <p class="order-history-total"><strong>Tổng đơn:</strong> ${formatCurrency(order.total_amount)}</p>
                </article>
            `;
        }).join("");
    }

    function getLegacyBookings(userEmail) {
        const saved = localStorage.getItem(legacyStorageKey);
        if (!saved) return [];
        const bookings = JSON.parse(saved);
        if (!Array.isArray(bookings)) {
            throw new Error("Dữ liệu lịch sử cũ không hợp lệ.");
        }
        return bookings.filter(booking =>
            typeof booking.email === "string" &&
            booking.email.trim().toLowerCase() === userEmail.toLowerCase()
        );
    }

    function renderLegacyBookings(bookings) {
        legacySection.hidden = bookings.length === 0;
        if (!bookings.length) return;

        legacyList.innerHTML = bookings.map(booking => `
            <article class="history-card">
                <h3>${escapeHTML(booking.serviceName)} — ${escapeHTML(booking.packageName)}</h3>
                <span class="status-badge ${booking.status === "cancelled" ? "status-cancelled" : "status-saved"}">
                    ${booking.status === "cancelled" ? "Đã hủy" : "Đã lưu yêu cầu"}
                </span>
                <p><strong>Mã yêu cầu:</strong> ${escapeHTML(booking.id)}</p>
                <p><strong>Ngày tổ chức:</strong> ${formatDate(booking.eventDate)} · ${escapeHTML(booking.eventTime)}</p>
                <p><strong>Số lượng:</strong> ${Number(booking.guests) || 0} ${escapeHTML(booking.unit || "khách")}</p>
                <p><strong>Tổng chi phí:</strong> ${formatCurrency(booking.total)}</p>
                <details>
                    <summary>Xem chi tiết</summary>
                    <p><strong>Doanh nghiệp:</strong> ${escapeHTML(booking.company || "Không có")}</p>
                    <p><strong>Địa điểm:</strong> ${escapeHTML(booking.location)}</p>
                    <p><strong>Yêu cầu:</strong> ${escapeHTML(booking.notes || "Không có")}</p>
                </details>
                ${booking.status === "cancelled" ? "" : `
                    <button type="button" class="btn btn-danger" data-cancel-local-booking="${escapeHTML(booking.id)}">
                        Hủy yêu cầu cũ
                    </button>
                `}
            </article>
        `).join("");
    }

    legacyList.addEventListener("click", event => {
        const button = event.target.closest("[data-cancel-local-booking]");
        if (!button || !window.confirm("Bạn có chắc chắn muốn hủy yêu cầu cũ này?")) return;

        try {
            const bookings = JSON.parse(localStorage.getItem(legacyStorageKey) || "[]");
            const target = bookings.find(item => String(item.id) === button.dataset.cancelLocalBooking);
            if (!target) return;
            target.status = "cancelled";
            localStorage.setItem(legacyStorageKey, JSON.stringify(bookings));
            const userEmail = window.teaventoHistoryUserEmail;
            renderLegacyBookings(getLegacyBookings(userEmail));
        } catch (error) {
            status.textContent = error.message || "Không thể cập nhật lịch sử cũ.";
        }
    });

    async function loadHistory() {
        try {
            const sessionResponse = await window.teaventoApiFetch("/api/auth/session", {
                credentials: "include"
            });
            if (!sessionResponse.ok) {
                throw new Error("Không thể kiểm tra phiên đăng nhập.");
            }
            const session = await sessionResponse.json();
            if (!session.user) {
                const loginUrl = new URL("index.html", document.baseURI);
                loginUrl.searchParams.set("login", "required");
                loginUrl.searchParams.set("returnTo", "pages/orders/history/index.html");
                window.location.assign(loginUrl.href);
                return;
            }
            if (session.user.role !== "customer") {
                status.textContent = "Chỉ khách hàng mới được xem lịch sử đặt tiệc cá nhân.";
                return;
            }

            const ordersResponse = await window.teaventoApiFetch("/api/orders", {
                credentials: "include"
            });
            const result = await ordersResponse.json();
            if (!ordersResponse.ok) {
                throw new Error(result.error || "Không tải được lịch sử đặt tiệc.");
            }

            const orders = Array.isArray(result.orders) ? result.orders : [];
            renderOrders(orders);
            status.textContent = `Đã tải ${orders.length} đơn đặt tiệc từ tài khoản của bạn.`;
            window.teaventoHistoryUserEmail = session.user.email || "";
            if (window.teaventoHistoryUserEmail) {
                try {
                    renderLegacyBookings(getLegacyBookings(window.teaventoHistoryUserEmail));
                } catch (error) {
                    console.error("Legacy booking history:", error);
                }
            }
        } catch (error) {
            status.textContent = error.message || "Không thể tải lịch sử đặt tiệc.";
        }
    }

    loadHistory();
})();
