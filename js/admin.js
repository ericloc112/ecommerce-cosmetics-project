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

function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0
  }).format(amount);
}

function setStatus(elementId, message, isError = false) {
  const element = document.getElementById(elementId);
  element.textContent = message;
  element.style.color = isError ? "#b91c1c" : "#166534";
}

async function adminRequest(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    throw new Error("Không thể kết nối máy chủ quản trị.")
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

async function loadCustomers() {
  const tbody = document.getElementById("admin-customers-body");
  setStatus("customers-status", "Đang tải khách hàng...");

  try {
    const { customers } = await adminRequest("/api/admin/customers");
    document.getElementById("kpi-customers").textContent = String(customers.length);
    tbody.replaceChildren();

    if (!customers.length) {
      renderEmptyRow(tbody, 7, "Chưa có tài khoản khách hàng.");
    }

    customers.forEach((customer) => {
      const profile = Array.isArray(customer.profiles) ? customer.profiles[0] : customer.profiles;
      const row = document.createElement("tr");
      row.append(createCell(customer.username), createCell(customer.email));

      const fullName = createInput(profile && profile.full_name || customer.username, 150);
      const phone = createInput(profile && profile.phone, 30, "tel");
      const address = createTextarea(profile && profile.address, 500);
      const company = createInput(profile && profile.company_name, 150);
      [fullName, phone, address, company].forEach((input) => {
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
      const message = document.createElement("small");
      message.className = "row-status";
      saveButton.addEventListener("click", async () => {
        saveButton.disabled = true;
        message.textContent = "Đang lưu...";
        message.style.color = "";
        try {
          await adminRequest(`/api/admin/customers/${encodeURIComponent(customer.id)}`, {
            method: "PATCH",
            body: JSON.stringify({
              full_name: fullName.value.trim(),
              phone: phone.value.trim(),
              address: address.value.trim(),
              company_name: company.value.trim()
            })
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
    }

    orders.forEach((order) => {
      const row = document.createElement("tr");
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
        });
      } else {
        itemsCell.textContent = "Chưa có chi tiết món";
      }
      row.appendChild(itemsCell);
      const amountCell = document.createElement("td");
      const subtotal = document.createElement("div");
      subtotal.textContent = `Tạm tính: ${formatCurrency(order.subtotal)}`;
      const discount = document.createElement("div");
      discount.textContent = `Giảm: ${formatCurrency(order.discount_amount)}`;
      const total = document.createElement("strong");
      total.textContent = `Tổng: ${formatCurrency(order.total_amount)}`;
      amountCell.append(subtotal, discount, total);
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
          await adminRequest(`/api/admin/orders/${encodeURIComponent(order.id)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ order_status: select.value })
          });
          await loadOrders();
        } catch (error) {
          message.textContent = error.message;
          message.style.color = "#b91c1c";
          updateButton.disabled = false;
        }
      });
      actionCell.append(select, updateButton, message);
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
    }

    bookings.forEach((booking) => {
      const row = document.createElement("tr");
      const customerCell = document.createElement("td");
      const customerName = document.createElement("strong");
      customerName.textContent = booking.customer_name;
      const customerContact = document.createElement("small");
      customerContact.textContent = [booking.company_name, booking.email, booking.phone].filter(Boolean).join(" · ");
      customerCell.append(customerName, document.createElement("br"), customerContact);
      row.appendChild(customerCell);

      const eventDate = booking.event_date
        ? new Date(`${booking.event_date}T00:00:00`).toLocaleDateString("vi-VN")
        : "—";
      row.appendChild(createCell(`${eventDate} · ${booking.event_time || "Chưa có giờ"}`));
      row.appendChild(createCell(booking.service_name));
      row.appendChild(createCell(booking.location));
      row.appendChild(createCell(booking.guest_count));
      row.appendChild(createCell(formatCurrency(booking.total_price)));
      row.appendChild(createCell(booking.notes));
      row.appendChild(createCell(booking.status));
      tbody.appendChild(row);
    });

    setStatus("bookings-status", "");
  } catch (error) {
    setStatus("bookings-status", error.message, true);
  }
}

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

    setStatus("categories-status", "");
  } catch (error) {
    setStatus("categories-status", error.message, true);
  }
}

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

    setStatus("services-status", "");
  } catch (error) {
    setStatus("services-status", error.message, true);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("form-add-category").addEventListener("submit", async (event) => {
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
      await loadCategories();
      setStatus("categories-status", "Đã thêm danh mục.");
    } catch (error) {
      setStatus("categories-status", error.message, true);
    } finally {
      submitButton.disabled = false;
    }
  });

  document.getElementById("admin-logout").addEventListener("click", async (event) => {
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

  loadCustomers();
  loadOrders();
  loadBookings();
  loadCategories();
  loadServices();
});
