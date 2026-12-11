// [DEV: Nguyễn Thị Kim Nguyên & Võ Thị Ngọc Hiển] Admin Dashboard & CRUD (Mục 2.8.1)

function formatCurrency(num) {
  return Number(num || 0).toLocaleString("vi-VN") + "đ";
}

document.addEventListener("DOMContentLoaded", () => {
  renderKPIAndChart();
  renderAdminOrders();
  renderAdminServices();
  renderAdminVouchers();
  setupAddServiceForm();
  setupAddVoucherForm();
});

function renderKPIAndChart() {
  const orders = JSON.parse(localStorage.getItem("teavento_orders") || "[]");
  const services = JSON.parse(localStorage.getItem("teavento_services_detail") || "[]");
  const vouchers = JSON.parse(localStorage.getItem("teavento_vouchers") || "[]");

  const paidOrders = orders.filter((o) => o.paymentStatus === "Đã thanh toán");
  const totalRevenue = paidOrders.reduce((sum, o) => sum + Number(o.finalAmount || 0), 0);
  const pendingCount = orders.filter((o) => o.paymentStatus !== "Đã thanh toán" && o.orderStatus !== "Đã hủy").length;

  document.getElementById("kpi-revenue").textContent = formatCurrency(totalRevenue);
  document.getElementById("kpi-orders").textContent = orders.length + " đơn";
  document.getElementById("kpi-pending").textContent = pendingCount + " đơn";
  document.getElementById("kpi-services").textContent = `${services.length} gói / ${vouchers.length} mã`;

  // Biểu đồ cột doanh thu mẫu kết hợp dữ liệu thực tế
  const monthlyData = [
    { label: "Tháng 9", value: 12500000 },
    { label: "Tháng 10", value: 18200000 },
    { label: "Tháng 11", value: 24500000 },
    { label: "Tháng 12 (Hiện tại)", value: 29000000 + totalRevenue }
  ];
  const maxVal = Math.max(...monthlyData.map((m) => m.value));

  document.getElementById("revenue-chart").innerHTML = monthlyData
    .map((m) => {
      const pct = Math.round((m.value / maxVal) * 100);
      return `
        <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;">
          <span style="font-size:12px;font-weight:700;color:#8b1e24;">${(m.value / 1000000).toFixed(1)}tr</span>
          <div style="width:48px;height:${Math.max(pct, 15)}%;background:linear-gradient(180deg,#8b1e24,#b45309);border-radius:8px 8px 0 0;"></div>
          <span style="font-size:12px;color:#4b5563;">${m.label}</span>
        </div>`;
    })
    .join("");
}

// 1. QUẢN LÝ ĐƠN ĐẶT TIỆC (ORDER CRUD)
function renderAdminOrders() {
  const orders = JSON.parse(localStorage.getItem("teavento_orders") || "[]");
  const tbody = document.getElementById("admin-orders-body");
  if (orders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#666;">Chưa có đơn đặt tiệc nào. Hãy thử thanh toán ở Trang chủ!</td></tr>`;
    return;
  }

  tbody.innerHTML = orders
    .map(
      (o, idx) => `
      <tr>
        <td><strong>${o.orderId}</strong><br><small>${o.createdAt}</small></td>
        <td>${o.customerName}</td>
        <td>${o.gateway}<br><small>Mã: ${o.voucherCode}</small></td>
        <td><strong style="color:#8b1e24;">${formatCurrency(o.finalAmount)}</strong></td>
        <td>
          <span style="padding:4px 8px;border-radius:6px;font-size:12px;font-weight:600;background:${
            o.paymentStatus === "Đã thanh toán" ? "#dcfce7;color:#166534" : "#fef3c7;color:#92400e"
          };">${o.paymentStatus}</span>
        </td>
        <td>
          <button onclick="confirmOrder(${idx})" class="btn btn-outline" style="padding:4px 10px;font-size:12px;">Duyệt đơn</button>
          <button onclick="deleteOrder(${idx})" style="padding:4px 10px;font-size:12px;background:#fee2e2;color:#b91c1c;border:none;border-radius:6px;cursor:pointer;">Xóa</button>
        </td>
      </tr>`
    )
    .join("");
}

function confirmOrder(idx) {
  const orders = JSON.parse(localStorage.getItem("teavento_orders") || "[]");
  orders[idx].paymentStatus = "Đã thanh toán";
  orders[idx].orderStatus = "Đã xác nhận";
  localStorage.setItem("teavento_orders", JSON.stringify(orders));
  renderAdminOrders();
  renderKPIAndChart();
}

function deleteOrder(idx) {
  const orders = JSON.parse(localStorage.getItem("teavento_orders") || "[]");
  orders.splice(idx, 1);
  localStorage.setItem("teavento_orders", JSON.stringify(orders));
  renderAdminOrders();
  renderKPIAndChart();
}

// 2. QUẢN LÝ GÓI DỊCH VỤ (PRODUCT/SERVICE CRUD)
function renderAdminServices() {
  const services = JSON.parse(localStorage.getItem("teavento_services_detail") || "[]");
  const tbody = document.getElementById("admin-services-body");
  tbody.innerHTML = services
    .map(
      (s, idx) => `
      <tr>
        <td><strong>${s.name}</strong></td>
        <td>${s.category}</td>
        <td>${formatCurrency(s.basePrice)} / khách</td>
        <td>${(s.reviews || []).length} đánh giá</td>
        <td>
          <button onclick="deleteService(${idx})" style="padding:4px 10px;font-size:12px;background:#fee2e2;color:#b91c1c;border:none;border-radius:6px;cursor:pointer;">Xóa</button>
        </td>
      </tr>`
    )
    .join("");
}

function setupAddServiceForm() {
  document.getElementById("form-add-service").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("new-srv-name").value.trim();
    const category = document.getElementById("new-srv-cat").value;
    const basePrice = Number(document.getElementById("new-srv-price").value);

    const services = JSON.parse(localStorage.getItem("teavento_services_detail") || "[]");
    services.push({
      id: "srv-" + Date.now(),
      name,
      category,
      basePrice,
      images: ["images/table-service.jpg"],
      description: "Gói tiệc doanh nghiệp mới được thêm từ hệ thống quản trị TEAVENTO.",
      variants: {
        scales: [{ id: "s10", label: "10 – 20 khách", multiplier: 1, stock: 5 }],
        decors: [{ id: "basic", label: "Trang trí Cơ bản", extraFee: 0 }]
      },
      reviews: []
    });
    localStorage.setItem("teavento_services_detail", JSON.stringify(services));
    e.target.reset();
    renderAdminServices();
    renderKPIAndChart();
    alert("Đã thêm gói tiệc mới thành công!");
  });
}

function deleteService(idx) {
  const services = JSON.parse(localStorage.getItem("teavento_services_detail") || "[]");
  services.splice(idx, 1);
  localStorage.setItem("teavento_services_detail", JSON.stringify(services));
  renderAdminServices();
  renderKPIAndChart();
}

// 3. QUẢN LÝ MÃ GIẢM GIÁ (VOUCHER CRUD)
function renderAdminVouchers() {
  const vouchers = JSON.parse(localStorage.getItem("teavento_vouchers") || "[]");
  const tbody = document.getElementById("admin-vouchers-body");
  tbody.innerHTML = vouchers
    .map(
      (v, idx) => `
      <tr>
        <td><strong style="color:#8b1e24;">${v.code}</strong></td>
        <td>${v.type === "percent" ? v.value + "%" : formatCurrency(v.value)}</td>
        <td>${formatCurrency(v.minOrder)}</td>
        <td>${v.expiryDate}</td>
        <td>${v.usedCount} / ${v.usageLimit}</td>
        <td>
          <button onclick="deleteVoucher(${idx})" style="padding:4px 10px;font-size:12px;background:#fee2e2;color:#b91c1c;border:none;border-radius:6px;cursor:pointer;">Xóa</button>
        </td>
      </tr>`
    )
    .join("");
}

function setupAddVoucherForm() {
  document.getElementById("form-add-voucher").addEventListener("submit", (e) => {
    e.preventDefault();
    const code = document.getElementById("new-vc-code").value.trim().toUpperCase();
    const value = Number(document.getElementById("new-vc-val").value);
    const minOrder = Number(document.getElementById("new-vc-min").value);
    const expiryDate = document.getElementById("new-vc-exp").value;

    const vouchers = JSON.parse(localStorage.getItem("teavento_vouchers") || "[]");
    vouchers.push({
      code,
      description: `Mã ưu đãi ${code}`,
      type: value <= 100 ? "percent" : "fixed",
      value,
      minOrder,
      maxDiscount: value <= 100 ? 500000 : value,
      expiryDate,
      usageLimit: 30,
      usedCount: 0
    });
    localStorage.setItem("teavento_vouchers", JSON.stringify(vouchers));
    e.target.reset();
    renderAdminVouchers();
    renderKPIAndChart();
    alert("Đã tạo mã giảm giá " + code + " thành công!");
  });
}

function deleteVoucher(idx) {
  const vouchers = JSON.parse(localStorage.getItem("teavento_vouchers") || "[]");
  vouchers.splice(idx, 1);
  localStorage.setItem("teavento_vouchers", JSON.stringify(vouchers));
  renderAdminVouchers();
  renderKPIAndChart();
}