const adminOrderStatuses = {
  pending: "Chờ xác nhận",
  assigned: "Đã phân công",
  setting_up: "Đang setup",
  completed: "Hoàn thành",
  cancelled: "Đã hủy"
};

const orderStatusTransitions = {
  pending: ["pending", "assigned", "cancelled"],
  assigned: ["assigned", "setting_up", "cancelled"],
  setting_up: ["setting_up", "completed", "cancelled"],
  completed: ["completed"],
  cancelled: ["cancelled"]
};

<<<<<<< HEAD
const ACCOUNT_ROLES = ["admin", "manager", "staff", "viewer", "customer"];
const FALLBACK_IMAGE = "images/hero.jpg";
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const adminState = {
  categories: [],
  services: [],
  users: [],
  drawerMode: null, // "service" | "user" | "password"
  editingServiceId: null,
  editingUserId: null,
  currentRole: null
};

=======
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0
  }).format(amount);
}

<<<<<<< HEAD
function escapeAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function setStatus(elementId, message, isError = false) {
  const element = document.getElementById(elementId);
  if (!element) return;
=======
function setStatus(elementId, message, isError = false) {
  const element = document.getElementById(elementId);
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
  element.textContent = message;
  element.style.color = isError ? "#b91c1c" : "#166534";
}

<<<<<<< HEAD
function showToast(message, isError = false) {
  const toast = document.getElementById("tv-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.style.background = isError ? "#b91c1c" : "#166534";
  toast.style.display = "block";
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.style.display = "none";
  }, 3500);
}

=======
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
async function adminRequest(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
<<<<<<< HEAD
    throw new Error("Không thể kết nối máy chủ quản trị.");
=======
    throw new Error("Không thể kết nối máy chủ quản trị.")
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Máy chủ trả về phản hồi không hợp lệ.");
  }

  if (response.status === 401) {
    window.location.assign("/?login=required&next=admin");
    throw new Error("Phiên quản trị đã hết hạn.");
  }
  if (!response.ok) throw new Error(result.error || "Yêu cầu không thành công.");
  return result;
}

function createCell(text) {
  const cell = document.createElement("td");
  cell.textContent = text == null || text === "" ? "—" : String(text);
  return cell;
}

function createInput(value, maxLength, type = "text") {
  const input = document.createElement("input");
  input.type = type;
  input.maxLength = maxLength;
  input.value = value || "";
  return input;
}

function createTextarea(value, maxLength) {
  const textarea = document.createElement("textarea");
  textarea.maxLength = maxLength;
  textarea.value = value || "";
  return textarea;
}

function renderEmptyRow(tbody, columnCount, message) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = columnCount;
  cell.textContent = message;
  row.appendChild(cell);
  tbody.replaceChildren(row);
}

<<<<<<< HEAD
function createActionCell(buttons, statusElement = null) {
  const cell = document.createElement("td");
  const wrap = document.createElement("div");
  wrap.className = "row-actions";
  wrap.append(...buttons);
  cell.appendChild(wrap);
  if (statusElement) cell.appendChild(statusElement);
  return cell;
}

function createRowStatus() {
  const el = document.createElement("small");
  el.className = "row-status";
  return el;
}

async function runRowAction(button, statusEl, pendingText, successText, fn) {
  button.disabled = true;
  if (statusEl) {
    statusEl.textContent = pendingText;
    statusEl.style.color = "";
  }
  try {
    await fn();
    if (statusEl && successText) {
      statusEl.textContent = successText;
      statusEl.style.color = "#166534";
    }
    if (successText) showToast(successText);
  } catch (error) {
    if (statusEl) {
      statusEl.textContent = error.message;
      statusEl.style.color = "#b91c1c";
    }
    showToast(error.message, true);
    button.disabled = false;
    return;
  }
  button.disabled = false;
}

function openDrawer(title, mode) {
  adminState.drawerMode = mode;
  document.getElementById("tv-drawer-title").textContent = title;
  document.getElementById("tv-drawer").classList.add("is-open");
  document.getElementById("tv-drawer-backdrop").classList.add("is-open");
}

function closeDrawer() {
  const drawer = document.getElementById("tv-drawer");
  drawer?.classList.remove("is-open", "has-sections");
  document.getElementById("tv-drawer-backdrop")?.classList.remove("is-open");
  const form = document.getElementById("tv-drawer-form");
  if (form) form.innerHTML = "";
  const hint = document.getElementById("tv-drawer-price-hint");
  if (hint) hint.textContent = "";
  adminState.drawerMode = null;
  adminState.editingServiceId = null;
  adminState.editingUserId = null;
}

function computeCategoryCounts(services) {
  const counts = new Map();
  for (const service of services || []) {
    if (service.category_id == null) continue;
    const key = String(service.category_id);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

async function loadSessionBadge() {
  try {
    const res = await fetch("/api/auth/session");
    if (!res.ok) return;
    const data = await res.json();
    adminState.currentRole = data.user?.role || null;
    const rolePill = document.getElementById("admin-current-role");
    if (rolePill && data.user?.role) {
      rolePill.textContent = `Role: ${data.user.role}`;
    }
  } catch {
    // Không chặn tải dữ liệu chính
  }
}

=======
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
async function loadCustomers() {
  const tbody = document.getElementById("admin-customers-body");
  setStatus("customers-status", "Đang tải khách hàng...");

  try {
    const { customers } = await adminRequest("/api/admin/customers");
    document.getElementById("kpi-customers").textContent = String(customers.length);
    tbody.replaceChildren();

    if (!customers.length) {
      renderEmptyRow(tbody, 7, "Chưa có tài khoản khách hàng.");
<<<<<<< HEAD
      setStatus("customers-status", "");
      return;
=======
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
    }

    customers.forEach((customer) => {
      const profile = Array.isArray(customer.profiles) ? customer.profiles[0] : customer.profiles;
      const row = document.createElement("tr");
      row.append(createCell(customer.username), createCell(customer.email));

<<<<<<< HEAD
      const fullName = createInput(profile?.full_name || customer.username, 150);
      const phone = createInput(profile?.phone, 30, "tel");
      const address = createTextarea(profile?.address, 500);
      const company = createInput(profile?.company_name, 150);
=======
      const fullName = createInput(profile && profile.full_name || customer.username, 150);
      const phone = createInput(profile && profile.phone, 30, "tel");
      const address = createTextarea(profile && profile.address, 500);
      const company = createInput(profile && profile.company_name, 150);
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
      [fullName, phone, address, company].forEach((input) => {
        const cell = document.createElement("td");
        cell.appendChild(input);
        row.appendChild(cell);
      });

<<<<<<< HEAD
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn btn-primary";
      saveBtn.textContent = "Lưu";
      const statusEl = createRowStatus();

      saveBtn.addEventListener("click", () =>
        runRowAction(saveBtn, statusEl, "Đang lưu...", "Đã lưu.", () =>
          adminRequest(`/api/admin/customers/${encodeURIComponent(customer.id)}`, {
=======
      const actionCell = document.createElement("td");
      const actions = document.createElement("div");
      actions.className = "row-actions";
      const saveButton = document.createElement("button");
      saveButton.type = "button";
      saveButton.className = "btn btn-primary";
      saveButton.textContent = "Lưu";
      const message = document.createElement("small");
      message.className = "row-status";
      saveButton.addEventListener("click", async () => {
        saveButton.disabled = true;
        message.textContent = "Đang lưu...";
        message.style.color = "";
        try {
          await adminRequest(`/api/admin/customers/${encodeURIComponent(customer.id)}`, {
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
            method: "PATCH",
            body: JSON.stringify({
              full_name: fullName.value.trim(),
              phone: phone.value.trim(),
              address: address.value.trim(),
              company_name: company.value.trim()
            })
<<<<<<< HEAD
          })
        )
      );

      row.appendChild(createActionCell([saveBtn], statusEl));
=======
          });
          message.textContent = "Đã lưu.";
          message.style.color = "#166534";
        } catch (error) {
          message.textContent = error.message;
          message.style.color = "#b91c1c";
        } finally {
          saveButton.disabled = false;
        }
      });
      actions.appendChild(saveButton);
      actionCell.append(actions, message);
      row.appendChild(actionCell);
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
      tbody.appendChild(row);
    });

    setStatus("customers-status", "");
  } catch (error) {
    setStatus("customers-status", error.message, true);
  }
}

function createOrderStatusSelect(currentStatus) {
  const select = document.createElement("select");
  const validStatuses = orderStatusTransitions[currentStatus] || [currentStatus];
  validStatuses.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = adminOrderStatuses[value] || value;
    select.appendChild(option);
  });
  select.value = currentStatus;
  return select;
}

async function loadOrders() {
  const tbody = document.getElementById("admin-orders-body");
  setStatus("orders-status", "Đang tải đơn hàng...");

  try {
    const { orders } = await adminRequest("/api/admin/orders");
    document.getElementById("kpi-orders").textContent = String(orders.length);
    document.getElementById("kpi-pending").textContent = String(
      orders.filter((order) => order.order_status === "pending").length
    );
    tbody.replaceChildren();

    if (!orders.length) {
      renderEmptyRow(tbody, 8, "Chưa có đơn hàng trên Supabase.");
<<<<<<< HEAD
      setStatus("orders-status", "");
      return;
=======
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
    }

    orders.forEach((order) => {
      const row = document.createElement("tr");
<<<<<<< HEAD

      const customerCell = document.createElement("td");
      const orderCode = document.createElement("div");
      orderCode.textContent = order.order_code;
      const customerName = document.createElement("strong");
      customerName.textContent = order.customer?.full_name || order.customer?.username || "Khách hàng";
      const customerEmail = document.createElement("small");
      customerEmail.textContent = order.customer?.email || "";
      customerCell.append(orderCode, customerName, document.createElement("br"), customerEmail);
      row.appendChild(customerCell);

      const eventDate = order.event_date
        ? new Date(`${order.event_date}T00:00:00`).toLocaleDateString("vi-VN")
        : "—";
      row.append(
        createCell(`${eventDate} · ${order.setup_time_slot || "Chưa có khung giờ"}`),
        createCell([order.event_address, order.district].filter(Boolean).join(", ")),
        createCell(order.guest_count)
      );

      const itemsCell = document.createElement("td");
      if (Array.isArray(order.order_items) && order.order_items.length) {
        order.order_items.forEach((item) => {
          const line = document.createElement("div");
          line.textContent = `${item.service_name} — ${item.package_name} × ${item.quantity}`;
          itemsCell.appendChild(line);
=======
      const customerCell = document.createElement("td");
      const customerName = document.createElement("strong");
      customerName.textContent = order.customer && (order.customer.full_name || order.customer.username) || "Khách hàng";
      const customerEmail = document.createElement("small");
      customerEmail.textContent = order.customer && order.customer.email || "";
      customerCell.append(customerName, document.createElement("br"), customerEmail);
      const orderCode = document.createElement("div");
      orderCode.textContent = order.order_code;
      customerCell.prepend(orderCode);
      row.appendChild(customerCell);

      const eventCell = document.createElement("td");
      const eventDate = order.event_date
        ? new Date(`${order.event_date}T00:00:00`).toLocaleDateString("vi-VN")
        : "—";
      eventCell.textContent = `${eventDate} · ${order.setup_time_slot || "Chưa có khung giờ"}`;
      row.appendChild(eventCell);
      row.appendChild(createCell([order.event_address, order.district].filter(Boolean).join(", ")));
      row.appendChild(createCell(order.guest_count));
      const itemsCell = document.createElement("td");
      if (Array.isArray(order.order_items) && order.order_items.length) {
        order.order_items.forEach((item) => {
          const itemLine = document.createElement("div");
          itemLine.textContent = `${item.service_name} — ${item.package_name} × ${item.quantity}`;
          itemsCell.appendChild(itemLine);
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
        });
      } else {
        itemsCell.textContent = "Chưa có chi tiết món";
      }
      row.appendChild(itemsCell);
<<<<<<< HEAD

=======
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
      const amountCell = document.createElement("td");
      const subtotal = document.createElement("div");
      subtotal.textContent = `Tạm tính: ${formatCurrency(order.subtotal)}`;
      const discount = document.createElement("div");
      discount.textContent = `Giảm: ${formatCurrency(order.discount_amount)}`;
      const total = document.createElement("strong");
      total.textContent = `Tổng: ${formatCurrency(order.total_amount)}`;
      amountCell.append(subtotal, discount, total);
<<<<<<< HEAD
      row.append(amountCell, createCell(order.payment_status));

      const actionCell = document.createElement("td");
      const select = createOrderStatusSelect(order.order_status);
      const updateBtn = document.createElement("button");
      updateBtn.type = "button";
      updateBtn.className = "btn btn-outline";
      updateBtn.textContent = "Cập nhật";
      const statusEl = createRowStatus();

      updateBtn.addEventListener("click", () =>
        runRowAction(updateBtn, statusEl, "Đang cập nhật...", "Đã cập nhật trạng thái.", async () => {
=======
      row.appendChild(amountCell);
      row.appendChild(createCell(order.payment_status));

      const actionCell = document.createElement("td");
      const select = createOrderStatusSelect(order.order_status);
      const updateButton = document.createElement("button");
      updateButton.type = "button";
      updateButton.className = "btn btn-outline";
      updateButton.textContent = "Cập nhật";
      const message = document.createElement("small");
      message.className = "row-status";
      updateButton.addEventListener("click", async () => {
        updateButton.disabled = true;
        message.textContent = "Đang cập nhật...";
        try {
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
          await adminRequest(`/api/admin/orders/${encodeURIComponent(order.id)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ order_status: select.value })
          });
          await loadOrders();
<<<<<<< HEAD
        })
      );

      actionCell.append(select, updateBtn, statusEl);
=======
        } catch (error) {
          message.textContent = error.message;
          message.style.color = "#b91c1c";
          updateButton.disabled = false;
        }
      });
      actionCell.append(select, updateButton, message);
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
      row.appendChild(actionCell);
      tbody.appendChild(row);
    });

    setStatus("orders-status", "");
  } catch (error) {
    setStatus("orders-status", error.message, true);
  }
}

async function loadBookings() {
  const tbody = document.getElementById("admin-bookings-body");
  setStatus("bookings-status", "Đang tải yêu cầu đặt tiệc...");

  try {
    const { bookings } = await adminRequest("/api/admin/bookings");
    document.getElementById("kpi-bookings").textContent = String(bookings.length);
    tbody.replaceChildren();

    if (!bookings.length) {
      renderEmptyRow(tbody, 8, "Chưa có yêu cầu nào trong bảng bookings.");
<<<<<<< HEAD
      setStatus("bookings-status", "");
      return;
=======
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
    }

    bookings.forEach((booking) => {
      const row = document.createElement("tr");
      const customerCell = document.createElement("td");
      const customerName = document.createElement("strong");
      customerName.textContent = booking.customer_name;
      const customerContact = document.createElement("small");
      customerContact.textContent = [booking.company_name, booking.email, booking.phone].filter(Boolean).join(" · ");
      customerCell.append(customerName, document.createElement("br"), customerContact);
<<<<<<< HEAD
=======
      row.appendChild(customerCell);
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc

      const eventDate = booking.event_date
        ? new Date(`${booking.event_date}T00:00:00`).toLocaleDateString("vi-VN")
        : "—";
<<<<<<< HEAD

      row.append(
        customerCell,
        createCell(`${eventDate} · ${booking.event_time || "Chưa có giờ"}`),
        createCell(booking.service_name),
        createCell(booking.location),
        createCell(booking.guest_count),
        createCell(formatCurrency(booking.total_price)),
        createCell(booking.notes),
        createCell(booking.status)
      );
=======
      row.appendChild(createCell(`${eventDate} · ${booking.event_time || "Chưa có giờ"}`));
      row.appendChild(createCell(booking.service_name));
      row.appendChild(createCell(booking.location));
      row.appendChild(createCell(booking.guest_count));
      row.appendChild(createCell(formatCurrency(booking.total_price)));
      row.appendChild(createCell(booking.notes));
      row.appendChild(createCell(booking.status));
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
      tbody.appendChild(row);
    });

    setStatus("bookings-status", "");
  } catch (error) {
    setStatus("bookings-status", error.message, true);
  }
}

<<<<<<< HEAD
function renderCategoriesTable() {
  const tbody = document.getElementById("admin-categories-body");
  if (!tbody) return;
  const counts = computeCategoryCounts(adminState.services);
  tbody.replaceChildren();

  if (!adminState.categories.length) {
    renderEmptyRow(tbody, 5, "Chưa có danh mục sản phẩm.");
    return;
  }

  adminState.categories.forEach((category, idx) => {
    const row = document.createElement("tr");
    const name = createInput(category.name, 150);
    const slug = createInput(category.slug, 100);
    const description = createTextarea(category.description, 1000);

    const nameCell = document.createElement("td");
    const countBadge = document.createElement("small");
    countBadge.style.color = "#6b7280";
    countBadge.textContent = `${counts.get(String(category.id)) || 0} SP`;
    nameCell.append(name, countBadge);

    const slugCell = document.createElement("td");
    slugCell.appendChild(slug);

    const orderCell = createCell(category.sort_order ?? idx + 1);

    const descCell = document.createElement("td");
    descCell.appendChild(description);

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "btn btn-primary";
    saveBtn.textContent = "Lưu";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-outline";
    deleteBtn.textContent = "Xóa";

    const statusEl = createRowStatus();

    saveBtn.addEventListener("click", () =>
      runRowAction(saveBtn, statusEl, "Đang lưu...", "Đã lưu danh mục.", async () => {
        await adminRequest(`/api/admin/categories/${encodeURIComponent(category.id)}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: name.value.trim(),
            slug: slug.value.trim(),
            description: description.value.trim()
          })
        });
        await Promise.all([loadCategories(), loadServices()]);
      })
    );

    deleteBtn.addEventListener("click", async () => {
      if (!window.confirm("Xóa danh mục này? Các dịch vụ liên quan sẽ không bị xóa.")) return;
      await runRowAction(deleteBtn, statusEl, "Đang xóa...", "Đã xóa danh mục.", async () => {
        await adminRequest(`/api/admin/categories/${encodeURIComponent(category.id)}`, { method: "DELETE" });
        await Promise.all([loadCategories(), loadServices()]);
      });
    });

    row.append(nameCell, slugCell, orderCell, descCell, createActionCell([saveBtn, deleteBtn], statusEl));
    tbody.appendChild(row);
  });
}

async function loadCategories() {
  setStatus("categories-status", "Đang tải danh mục...");
  try {
    const { categories } = await adminRequest("/api/admin/categories");
    adminState.categories = Array.isArray(categories) ? categories : [];
    document.getElementById("kpi-categories").textContent = String(adminState.categories.length);
    renderCategoriesTable();
=======
async function loadCategories() {
  const tbody = document.getElementById("admin-categories-body");
  setStatus("categories-status", "Đang tải danh mục...");

  try {
    const { categories } = await adminRequest("/api/admin/categories");
    document.getElementById("kpi-categories").textContent = String(categories.length);
    tbody.replaceChildren();

    if (!categories.length) {
      renderEmptyRow(tbody, 4, "Chưa có danh mục sản phẩm.");
    }

    categories.forEach((category) => {
      const row = document.createElement("tr");
      const name = createInput(category.name, 150);
      const slug = createInput(category.slug, 100);
      const description = createTextarea(category.description, 1000);
      [name, slug, description].forEach((input) => {
        const cell = document.createElement("td");
        cell.appendChild(input);
        row.appendChild(cell);
      });

      const actionCell = document.createElement("td");
      const actions = document.createElement("div");
      actions.className = "row-actions";
      const saveButton = document.createElement("button");
      saveButton.type = "button";
      saveButton.className = "btn btn-primary";
      saveButton.textContent = "Lưu";
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "btn btn-outline";
      deleteButton.textContent = "Xóa";
      const message = document.createElement("small");
      message.className = "row-status";

      saveButton.addEventListener("click", async () => {
        saveButton.disabled = true;
        message.textContent = "Đang lưu...";
        try {
          await adminRequest(`/api/admin/categories/${encodeURIComponent(category.id)}`, {
            method: "PATCH",
            body: JSON.stringify({
              name: name.value.trim(),
              slug: slug.value.trim(),
              description: description.value.trim()
            })
          });
          message.textContent = "Đã lưu.";
          message.style.color = "#166534";
          await loadCategories();
        } catch (error) {
          message.textContent = error.message;
          message.style.color = "#b91c1c";
        } finally {
          saveButton.disabled = false;
        }
      });

      deleteButton.addEventListener("click", async () => {
        if (!window.confirm("Xóa danh mục này? Các dịch vụ liên quan sẽ không bị xóa.")) return;
        deleteButton.disabled = true;
        message.textContent = "Đang xóa...";
        try {
          await adminRequest(`/api/admin/categories/${encodeURIComponent(category.id)}`, { method: "DELETE" });
          await loadCategories();
        } catch (error) {
          message.textContent = error.message;
          message.style.color = "#b91c1c";
          deleteButton.disabled = false;
        }
      });

      actions.append(saveButton, deleteButton);
      actionCell.append(actions, message);
      row.appendChild(actionCell);
      tbody.appendChild(row);
    });

>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
    setStatus("categories-status", "");
  } catch (error) {
    setStatus("categories-status", error.message, true);
  }
}

<<<<<<< HEAD
function openServiceDetailModal(service) {
  const backdrop = document.getElementById("tv-detail-backdrop");
  if (!backdrop || !service) return;
  const meta = service.metadata || {};

  const banner = document.getElementById("td-banner");
  banner.onerror = () => {
    banner.onerror = null;
    banner.src = FALLBACK_IMAGE;
  };
  banner.src = service.image_url || FALLBACK_IMAGE;
  banner.alt = meta.image_alt || service.name;

  const badge = document.getElementById("td-badge");
  if (meta.badge) {
    badge.textContent = meta.badge;
    badge.style.display = "inline-block";
  } else {
    badge.style.display = "none";
  }

  document.getElementById("td-title").textContent = service.name;
  document.getElementById("td-desc").textContent = service.description || "Chưa có mô tả chi tiết.";
  document.getElementById("td-min-guests").textContent = `${service.min_guests || 1} khách`;
  document.getElementById("td-lead-time").textContent = meta.lead_time || "48 giờ";
  document.getElementById("td-price-from").textContent = formatCurrency(service.price_per_guest);

  const menuItems = Array.isArray(meta.sample_menu) ? meta.sample_menu : [];
  document.getElementById("td-menu-grid").innerHTML = menuItems.length
    ? menuItems
        .map(
          (m) =>
            `<div style="padding:10px 12px;border:1px solid #f0e2dc;border-radius:10px;background:#fdf8f6;">${escapeAttr(m)}</div>`
        )
        .join("")
    : `<div style="padding:10px 12px;border:1px solid #f0e2dc;border-radius:10px;background:#fdf8f6;">Danh mục: <strong>${escapeAttr(service.category_name || "Chưa phân loại")}</strong></div>`;

  const packages = Array.isArray(meta.packages) ? meta.packages : [];
  document.getElementById("td-packages-grid").innerHTML = packages.length
    ? packages
        .map((pkg) => {
          const rec = pkg.is_recommended;
          return `<div style="border:${rec ? "2px solid #8b1e24" : "1px solid #e5e7eb"};background:${rec ? "#8b1e24" : "#fff"};color:${rec ? "#fff" : "#1f1b1a"};border-radius:14px;padding:16px;text-align:center;">
            <h4 style="margin:0;">${escapeAttr(pkg.name)}</h4>
            <div style="font-size:20px;font-weight:800;margin:8px 0;">${formatCurrency(pkg.price)} <small>${escapeAttr(pkg.unit || "/khách")}</small></div>
            <p style="margin:0;font-size:13px;">${escapeAttr(pkg.description || "")}</p>
          </div>`;
        })
        .join("")
    : `<div style="border:1px solid #e5e7eb;border-radius:14px;padding:16px;text-align:center;">Giá từ ${formatCurrency(service.price_per_guest)} / khách</div>`;

  backdrop.style.display = "block";
}

function compressImageForDrawer(file, maxWidth = 1024, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File ảnh không hợp lệ."));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/webp", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function updateDrawerPriceHint() {
  const hint = document.getElementById("tv-drawer-price-hint");
  if (!hint || adminState.drawerMode !== "service") {
    if (hint) hint.textContent = "";
    return;
  }
  const manualPrice = Number(document.getElementById("svc-price-from")?.value);
  const prices = [...document.querySelectorAll("#svc-pkg-list .pkg-price")]
    .map((el) => Number(el.value))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const effective = manualPrice > 0 ? manualPrice : (prices.length ? Math.min(...prices) : 0);
  hint.textContent = manualPrice > 0
    ? `Giá từ đang đặt: ${formatCurrency(effective)}`
    : `Tự lấy giá gói thấp nhất: ${formatCurrency(effective)}`;
}

function appendMenuRow(container, value = "") {
  const row = document.createElement("div");
  row.style.cssText = "display:grid;grid-template-columns:1fr auto auto auto;gap:6px;align-items:center;";
  row.innerHTML = `
    <input class="svc-menu-input" value="${escapeAttr(value)}" placeholder="VD: Bánh tart trái cây">
    <button type="button" class="btn btn-outline tv-icon-btn" data-dir="up" title="Lên">↑</button>
    <button type="button" class="btn btn-outline tv-icon-btn" data-dir="down" title="Xuống">↓</button>
    <button type="button" class="btn btn-outline tv-icon-btn" data-del title="Xóa">✕</button>
  `;
  row.querySelector('[data-dir="up"]').onclick = () => {
    if (row.previousElementSibling) container.insertBefore(row, row.previousElementSibling);
  };
  row.querySelector('[data-dir="down"]').onclick = () => {
    if (row.nextElementSibling) container.insertBefore(row.nextElementSibling, row);
  };
  row.querySelector("[data-del]").onclick = () => row.remove();
  container.appendChild(row);
}

function appendPackageRow(container, pkg = {}) {
  const card = document.createElement("div");
  card.className = `tv-pkg-card${pkg.is_recommended ? " is-recommended" : ""}`;
  card.innerHTML = `
    <div class="tv-grid-3" style="grid-template-columns:1.4fr 1fr 0.8fr auto;align-items:center;">
      <input class="pkg-name" value="${escapeAttr(pkg.name || "")}" placeholder="Basic / Premium / Luxury">
      <input class="pkg-price" type="number" min="0" value="${escapeAttr(pkg.price ?? 0)}" placeholder="Đơn giá">
      <input class="pkg-unit" value="${escapeAttr(pkg.unit || "/khách")}" placeholder="/khách">
      <button type="button" class="btn btn-outline tv-icon-btn" data-del title="Xóa gói">✕</button>
    </div>
    <input class="pkg-desc" value="${escapeAttr(pkg.description || "")}" placeholder="Mô tả ngắn gói dịch vụ">
    <label style="display:flex;align-items:center;gap:8px;color:#8b1e24;">
      <input type="checkbox" class="pkg-rec" style="width:auto;min-width:0;" ${pkg.is_recommended ? "checked" : ""}>
      Gói đề xuất (nhãn &amp; highlight như Premium)
    </label>
  `;
  const checkbox = card.querySelector(".pkg-rec");
  checkbox.addEventListener("change", () => card.classList.toggle("is-recommended", checkbox.checked));
  card.querySelector(".pkg-price").addEventListener("input", updateDrawerPriceHint);
  card.querySelector("[data-del]").onclick = () => {
    card.remove();
    updateDrawerPriceHint();
  };
  container.appendChild(card);
  updateDrawerPriceHint();
}

function openServiceDrawer(service = null) {
  adminState.editingServiceId = service ? service.id : null;
  adminState.editingUserId = null;
  const meta = service?.metadata || {};
  const counts = computeCategoryCounts(adminState.services);

  const packages = Array.isArray(meta.packages) && meta.packages.length
    ? meta.packages
    : [
        { name: "Basic", price: 149000, unit: "/khách", description: "Tiết kiệm và tinh tế", is_recommended: false },
        { name: "Premium", price: 199000, unit: "/khách", description: "Cân bằng chi phí và trải nghiệm", is_recommended: true },
        { name: "Luxury", price: 249000, unit: "/khách", description: "Trải nghiệm ẩm thực cao cấp", is_recommended: false }
      ];
  const sampleMenu = Array.isArray(meta.sample_menu) && meta.sample_menu.length ? meta.sample_menu : [""];
  const catOptions = adminState.categories
    .map((c) => {
      const selected = String(service?.category_id) === String(c.id) ? " selected" : "";
      const count = counts.get(String(c.id)) || 0;
      return `<option value="${escapeAttr(c.id)}"${selected}>${escapeAttr(c.name)} (${count} SP)</option>`;
    })
    .join("");

  const form = document.getElementById("tv-drawer-form");
  form.innerHTML = `
    <div class="tv-box" id="sec-general">
      <div class="tv-box-title">Thông tin chung</div>
      <label>Tên sản phẩm / thực đơn * <input id="svc-name" maxlength="150" required value="${escapeAttr(service?.name || "")}"></label>
      <div class="tv-grid-2">
        <label>Danh mục <select id="svc-category"><option value="">-- Không chọn danh mục --</option>${catOptions}</select></label>
        <label>Badge / Nhãn <input id="svc-badge" maxlength="80" value="${escapeAttr(meta.badge || "")}" placeholder="TẾT COLLECTION 2027"></label>
      </div>
      <label>Mô tả ngắn <textarea id="svc-desc" maxlength="1500" rows="2">${escapeAttr(service?.description || "")}</textarea></label>
      <div class="tv-grid-3">
        <label>Khách tối thiểu <input id="svc-min-guests" type="number" min="1" required value="${escapeAttr(service?.min_guests ?? 20)}"></label>
        <label>Đặt trước <input id="svc-lead-time" maxlength="40" value="${escapeAttr(meta.lead_time || "48 giờ")}"></label>
        <label>Giá từ (trống = tự lấy thấp nhất) <input id="svc-price-from" type="number" min="0" value="${escapeAttr(service?.price_per_guest ?? "")}"></label>
      </div>
      <label style="display:flex;align-items:center;gap:8px;">
        <input id="svc-featured" type="checkbox" style="width:auto;min-width:0;" ${service?.is_featured ? "checked" : ""}> Đánh dấu nổi bật
      </label>
    </div>

    <div class="tv-box" id="sec-media">
      <div class="tv-box-title">Hình ảnh sản phẩm (JPG, PNG, WebP · tối đa 2MB)</div>
      <div class="tv-upload-bar">
        <input id="svc-image-file" type="file" accept="image/jpeg,image/png,image/webp" style="flex:1;min-width:180px;">
        <button type="button" class="btn btn-outline" id="svc-clear-image">Đặt lại ảnh</button>
      </div>
      <input id="svc-image-url" maxlength="500" value="${escapeAttr(service?.image_url || FALLBACK_IMAGE)}" placeholder="images/hero.jpg">
      <input id="svc-image-alt" maxlength="160" value="${escapeAttr(meta.image_alt || "")}" placeholder="Alt text mô tả ảnh">
      <div class="tv-preview-wrap"><img id="svc-preview" src="${escapeAttr(service?.image_url || FALLBACK_IMAGE)}" alt="Preview"></div>
      <label>Gallery phụ (mỗi dòng 1 URL/path)
        <textarea id="svc-gallery" rows="2" placeholder="images/gallery-1.jpg">${escapeAttr((meta.gallery || []).join("\n"))}</textarea>
      </label>
    </div>

    <div class="tv-box" id="sec-menu">
      <div class="tv-repeater-head">
        <span class="tv-box-title">Thực đơn tham khảo</span>
        <button type="button" class="btn btn-outline" id="btn-add-menu-row">+ Thêm món</button>
      </div>
      <div id="svc-menu-list" style="display:grid;gap:6px;"></div>
    </div>

    <div class="tv-box" id="sec-packages">
      <div class="tv-repeater-head">
        <span class="tv-box-title">Gói dịch vụ theo sản phẩm</span>
        <button type="button" class="btn btn-outline" id="btn-add-pkg-row">+ Thêm gói</button>
      </div>
      <p class="tv-hint">Đánh dấu gói đề xuất để làm nổi bật thẻ gói trên modal chi tiết.</p>
      <div id="svc-pkg-list" style="display:grid;gap:8px;"></div>
    </div>
  `;

  const preview = document.getElementById("svc-preview");
  const urlInput = document.getElementById("svc-image-url");
  const fileInput = document.getElementById("svc-image-file");
  preview.onerror = () => { preview.onerror = null; preview.src = FALLBACK_IMAGE; };
  urlInput.addEventListener("input", () => { preview.src = urlInput.value.trim() || FALLBACK_IMAGE; });
  document.getElementById("svc-clear-image").addEventListener("click", () => {
    fileInput.value = "";
    urlInput.value = FALLBACK_IMAGE;
    preview.src = FALLBACK_IMAGE;
  });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      showToast("Chỉ hỗ trợ JPG, PNG hoặc WebP.", true);
      fileInput.value = "";
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      showToast("Dung lượng ảnh tối đa 2MB.", true);
      fileInput.value = "";
      return;
    }
    try {
      const compressed = await compressImageForDrawer(file);
      preview.src = compressed;
      if (compressed.length <= 500) {
        urlInput.value = compressed;
      } else {
        showToast("Đã xem trước ảnh. Hãy nhập URL/path ảnh (vd: images/hero.jpg) để lưu DB.", true);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });
  document.getElementById("svc-price-from").addEventListener("input", updateDrawerPriceHint);

  const menuList = document.getElementById("svc-menu-list");
  sampleMenu.forEach((item) => appendMenuRow(menuList, item));
  document.getElementById("btn-add-menu-row").onclick = () => appendMenuRow(menuList, "");

  const pkgList = document.getElementById("svc-pkg-list");
  packages.forEach((pkg) => appendPackageRow(pkgList, pkg));
  document.getElementById("btn-add-pkg-row").onclick = () => appendPackageRow(pkgList, {});

  document.getElementById("tv-drawer").classList.add("has-sections");
  document.querySelectorAll(".tv-drawer-tab").forEach((t, i) => t.classList.toggle("is-active", i === 0));
  openDrawer(service ? `Sửa sản phẩm: ${service.name}` : "Thêm sản phẩm / thực đơn", "service");
}

function openUserDrawer() {
  adminState.editingServiceId = null;
  adminState.editingUserId = null;
  const form = document.getElementById("tv-drawer-form");
  form.innerHTML = `
    <div class="tv-box">
      <div class="tv-box-title">Tài khoản nội bộ &amp; phân quyền</div>
      <label>Username * <input id="usr-username" maxlength="80" required></label>
      <label>Email * <input id="usr-email" type="email" maxlength="254" required></label>
      <label>Mật khẩu (tối thiểu 8 ký tự) * <input id="usr-password" type="password" minlength="8" required></label>
      <label>Vai trò *
        <select id="usr-role">
          ${ACCOUNT_ROLES.map((r) => `<option value="${r}">${r}</option>`).join("")}
        </select>
      </label>
    </div>
  `;
  openDrawer("Thêm user", "user");
}

function openPasswordDrawer(user) {
  adminState.editingServiceId = null;
  adminState.editingUserId = user.id;

  const form = document.getElementById("tv-drawer-form");
  form.innerHTML = `
    <div class="tv-box">
      <div class="tv-box-title">Đặt lại mật khẩu tài khoản</div>
      <p class="tv-hint">Tài khoản: <strong>${escapeAttr(user.username)}</strong> (${escapeAttr(user.email)}) · Role: <strong>${escapeAttr(user.role)}</strong></p>
      <label>Mật khẩu mới (8–72 ký tự) *
        <input id="pwd-new" type="password" minlength="8" maxlength="72" required autocomplete="new-password">
      </label>
      <label>Nhập lại mật khẩu mới *
        <input id="pwd-confirm" type="password" minlength="8" maxlength="72" required autocomplete="new-password">
      </label>
    </div>
  `;
  openDrawer(`Đổi mật khẩu: ${user.username}`, "password");
}

function renderServicesTable() {
  const tbody = document.getElementById("admin-services-body");
  if (!tbody) return;
  tbody.replaceChildren();

  if (!adminState.services.length) {
    renderEmptyRow(tbody, 7, "Chưa có sản phẩm / gói dịch vụ.");
    return;
  }

  adminState.services.forEach((service) => {
    const meta = service.metadata || {};
    const pkgs = Array.isArray(meta.packages) ? meta.packages : [];
    const menuCount = Array.isArray(meta.sample_menu) ? meta.sample_menu.length : 0;
    const catName =
      service.category_name ||
      adminState.categories.find((c) => String(c.id) === String(service.category_id))?.name ||
      "Chưa phân loại";

    const nameCell = document.createElement("td");
    const pkgSummary = pkgs.length
      ? pkgs.map((p) => `${p.name}${p.is_recommended ? " ★" : ""}: ${formatCurrency(p.price)}`).join(" · ")
      : "Gói tiêu chuẩn";
    nameCell.innerHTML = `
      <div style="display:flex;gap:10px;align-items:center;">
        <img src="${escapeAttr(service.image_url || FALLBACK_IMAGE)}" alt="${escapeAttr(service.name)}" style="width:64px;height:42px;object-fit:cover;border-radius:6px;border:1px solid #e5e7eb;" onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}';">
        <div>
          <strong>${escapeAttr(service.name)}</strong>
          <div style="font-size:12px;color:#6b7280;">${escapeAttr(service.description || "")}</div>
        </div>
      </div>
    `;

    const metaCell = document.createElement("td");
    metaCell.style.fontSize = "12px";
    metaCell.innerHTML = `<div><strong>${menuCount}</strong> món · <strong>${pkgs.length}</strong> gói</div><div style="color:#6b7280;">${escapeAttr(pkgSummary)}</div>`;

    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.className = "btn btn-outline";
    viewBtn.textContent = "Xem";
    viewBtn.addEventListener("click", () => openServiceDetailModal(service));

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-outline";
    editBtn.textContent = "Sửa";
    editBtn.addEventListener("click", () => openServiceDrawer(service));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-primary";
    delBtn.textContent = "Xóa";
    delBtn.addEventListener("click", async () => {
      if (!window.confirm(`Xóa "${service.name}"?`)) return;
      await runRowAction(delBtn, null, "", "Đã xóa sản phẩm.", async () => {
        await adminRequest(`/api/admin/services/${encodeURIComponent(service.id)}`, { method: "DELETE" });
        await Promise.all([loadServices(), loadCategories()]);
      });
    });

    const row = document.createElement("tr");
    row.append(
      nameCell,
      createCell(catName),
      createCell(meta.badge || (service.is_featured ? "Nổi bật" : "—")),
      createCell(`${service.min_guests} khách · ${meta.lead_time || "48 giờ"}`),
      createCell(formatCurrency(service.price_per_guest)),
      metaCell,
      createActionCell([viewBtn, editBtn, delBtn])
    );
    tbody.appendChild(row);
  });
}

async function loadServices() {
  setStatus("services-status", "Đang tải sản phẩm / gói dịch vụ...");
  try {
    const { services } = await adminRequest("/api/services");
    adminState.services = Array.isArray(services) ? services : [];
    renderServicesTable();
    renderCategoriesTable();
=======
async function loadServices() {
  const tbody = document.getElementById("admin-services-body");
  setStatus("services-status", "Đang tải gói dịch vụ...");

  try {
    const { services } = await adminRequest("/api/services");
    tbody.replaceChildren();

    if (!services.length) {
      renderEmptyRow(tbody, 5, "Chưa có gói dịch vụ.");
    }

    services.forEach((service) => {
      const row = document.createElement("tr");
      row.append(
        createCell(service.name),
        createCell(service.category_name),
        createCell(formatCurrency(service.price_per_guest)),
        createCell(service.min_guests),
        createCell(service.is_featured ? "Có" : "Không")
      );
      tbody.appendChild(row);
    });

>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
    setStatus("services-status", "");
  } catch (error) {
    setStatus("services-status", error.message, true);
  }
}

<<<<<<< HEAD
async function loadUsers() {
  const tbody = document.getElementById("admin-users-body");
  if (!tbody) return;
  setStatus("users-status", "Đang tải tài khoản...");

  try {
    const { users } = await adminRequest("/api/admin/users");
    adminState.users = Array.isArray(users) ? users : [];
    tbody.replaceChildren();

    if (!adminState.users.length) {
      renderEmptyRow(tbody, 6, "Chưa có tài khoản.");
      setStatus("users-status", "");
      return;
    }

    adminState.users.forEach((user) => {
      const row = document.createElement("tr");

      const roleSelect = document.createElement("select");
      ACCOUNT_ROLES.forEach((role) => {
        const opt = document.createElement("option");
        opt.value = role;
        opt.textContent = role;
        opt.selected = user.role === role;
        roleSelect.appendChild(opt);
      });

      const activeSelect = document.createElement("select");
      [
        { value: "true", label: "Hoạt động" },
        { value: "false", label: "Đã khóa" }
      ].forEach((st) => {
        const opt = document.createElement("option");
        opt.value = st.value;
        opt.textContent = st.label;
        opt.selected = String(Boolean(user.is_active)) === st.value;
        activeSelect.appendChild(opt);
      });

      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn btn-outline";
      saveBtn.textContent = "Lưu";
      const statusEl = createRowStatus();

      saveBtn.addEventListener("click", () =>
        runRowAction(saveBtn, statusEl, "Đang lưu...", "Đã cập nhật tài khoản.", async () => {
          await adminRequest(`/api/admin/users/${encodeURIComponent(user.id)}`, {
            method: "PATCH",
            body: JSON.stringify({
              role: roleSelect.value,
              is_active: activeSelect.value === "true"
            })
          });
          await loadUsers();
        })
      );

      const actions = [saveBtn];
      if (adminState.currentRole === "admin") {
        const pwdBtn = document.createElement("button");
        pwdBtn.type = "button";
        pwdBtn.className = "btn btn-outline";
        pwdBtn.textContent = "Đổi MK";
        pwdBtn.addEventListener("click", () => openPasswordDrawer(user));
        actions.push(pwdBtn);
      }

      const roleCell = document.createElement("td");
      roleCell.appendChild(roleSelect);
      const activeCell = document.createElement("td");
      activeCell.appendChild(activeSelect);

      row.append(
        createCell(user.username),
        createCell(user.email),
        roleCell,
        activeCell,
        createCell(user.created_at ? new Date(user.created_at).toLocaleDateString("vi-VN") : "—"),
        createActionCell(actions, statusEl)
      );
      tbody.appendChild(row);
    });

    setStatus("users-status", "");
  } catch (error) {
    setStatus("users-status", error.message, true);
  }
}

async function handleDrawerSubmit(event) {
  event.preventDefault();
  const submitBtn = document.getElementById("tv-drawer-submit");
  if (submitBtn) submitBtn.disabled = true;

  try {
    if (adminState.drawerMode === "service") {
      const packages = [...document.querySelectorAll("#svc-pkg-list .tv-pkg-card")]
        .map((card) => ({
          name: card.querySelector(".pkg-name").value.trim(),
          price: Number(card.querySelector(".pkg-price").value) || 0,
          unit: card.querySelector(".pkg-unit").value.trim() || "/khách",
          description: card.querySelector(".pkg-desc").value.trim(),
          is_recommended: card.querySelector(".pkg-rec").checked
        }))
        .filter((p) => p.name);

      const manualPrice = Number(document.getElementById("svc-price-from").value);
      const minPkgPrice = packages.length ? Math.min(...packages.map((p) => p.price)) : 0;
      const categoryRaw = document.getElementById("svc-category").value;

      const payload = {
        name: document.getElementById("svc-name").value.trim(),
        category_id: categoryRaw ? Number(categoryRaw) : null,
        description: document.getElementById("svc-desc").value.trim(),
        price_per_guest: manualPrice > 0 ? manualPrice : minPkgPrice,
        min_guests: Math.max(1, Number(document.getElementById("svc-min-guests").value) || 1),
        image_url: document.getElementById("svc-image-url").value.trim() || FALLBACK_IMAGE,
        is_featured: document.getElementById("svc-featured").checked,
        metadata: {
          badge: document.getElementById("svc-badge").value.trim() || null,
          lead_time: document.getElementById("svc-lead-time").value.trim() || "48 giờ",
          image_alt: document.getElementById("svc-image-alt").value.trim() || null,
          gallery: document
            .getElementById("svc-gallery")
            .value.split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean),
          sample_menu: [...document.querySelectorAll(".svc-menu-input")]
            .map((i) => i.value.trim())
            .filter(Boolean),
          packages
        }
      };

      const isEdit = adminState.editingServiceId != null;
      await adminRequest(
        isEdit ? `/api/admin/services/${encodeURIComponent(adminState.editingServiceId)}` : "/api/admin/services",
        { method: isEdit ? "PATCH" : "POST", body: JSON.stringify(payload) }
      );
      closeDrawer();
      await Promise.all([loadServices(), loadCategories()]);
      showToast(isEdit ? "Đã cập nhật sản phẩm." : "Đã thêm sản phẩm mới.");
      return;
    }

    if (adminState.drawerMode === "user") {
      const payload = {
        username: document.getElementById("usr-username").value.trim(),
        email: document.getElementById("usr-email").value.trim(),
        password: document.getElementById("usr-password").value,
        role: document.getElementById("usr-role").value
      };
      await adminRequest("/api/admin/users", { method: "POST", body: JSON.stringify(payload) });
      closeDrawer();
      await loadUsers();
      showToast("Đã tạo tài khoản.");
      return;
    }

    if (adminState.drawerMode === "password") {
      const password = document.getElementById("pwd-new").value;
      const confirm = document.getElementById("pwd-confirm").value;
      if (password !== confirm) {
        throw new Error("Mật khẩu nhập lại không khớp.");
      }
      await adminRequest(`/api/admin/users/${encodeURIComponent(adminState.editingUserId)}/password`, {
        method: "PATCH",
        body: JSON.stringify({ password })
      });
      closeDrawer();
      showToast("Đã cập nhật mật khẩu mới.");
    }
  } catch (error) {
    showToast(error.message, true);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function reloadAll() {
  return Promise.all([
    loadSessionBadge(),
    loadCustomers(),
    loadOrders(),
    loadBookings(),
    loadCategories(),
    loadServices(),
    loadUsers()
  ]);
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("form-add-category")?.addEventListener("submit", async (event) => {
=======
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("form-add-category").addEventListener("submit", async (event) => {
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
    event.preventDefault();
    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    setStatus("categories-status", "Đang thêm danh mục...");

    try {
      await adminRequest("/api/admin/categories", {
        method: "POST",
        body: JSON.stringify({
          name: document.getElementById("new-category-name").value.trim(),
          slug: document.getElementById("new-category-slug").value.trim(),
          description: document.getElementById("new-category-description").value.trim()
        })
      });
      form.reset();
<<<<<<< HEAD
      await Promise.all([loadCategories(), loadServices()]);
      setStatus("categories-status", "Đã thêm danh mục.");
      showToast("Đã thêm danh mục.");
    } catch (error) {
      setStatus("categories-status", error.message, true);
      showToast(error.message, true);
=======
      await loadCategories();
      setStatus("categories-status", "Đã thêm danh mục.");
    } catch (error) {
      setStatus("categories-status", error.message, true);
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
    } finally {
      submitButton.disabled = false;
    }
  });

<<<<<<< HEAD
  document.getElementById("btn-open-service-drawer")?.addEventListener("click", () => openServiceDrawer(null));
  document.getElementById("btn-open-user-drawer")?.addEventListener("click", openUserDrawer);
  document.getElementById("tv-drawer-close")?.addEventListener("click", closeDrawer);
  document.getElementById("tv-drawer-cancel")?.addEventListener("click", closeDrawer);
  document.getElementById("tv-drawer-backdrop")?.addEventListener("click", closeDrawer);
  document.getElementById("tv-drawer-form")?.addEventListener("submit", handleDrawerSubmit);
  document.getElementById("td-close")?.addEventListener("click", () => {
    document.getElementById("tv-detail-backdrop").style.display = "none";
  });
  document.getElementById("admin-refresh")?.addEventListener("click", reloadAll);

  document.getElementById("admin-logout")?.addEventListener("click", async (event) => {
=======
  document.getElementById("admin-logout").addEventListener("click", async (event) => {
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await adminRequest("/api/auth/logout", { method: "POST" });
      window.location.assign("/");
    } catch (error) {
      setStatus("admin-status", error.message, true);
      button.disabled = false;
    }
  });

<<<<<<< HEAD
  reloadAll();
});
=======
  loadCustomers();
  loadOrders();
  loadBookings();
  loadCategories();
  loadServices();
});
>>>>>>> fa26a10d5c3269807f34fc4f87e35991bf7d3adc
