"use strict";

const dashboardCurrency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0
});
const dashboardNumber = new Intl.NumberFormat("vi-VN");
const dashboardStatusInfo = [
  { key: "pending", label: "Chờ xác nhận (Pending)", color: "#8b1e3f" },
  { key: "assigned", label: "Đã xác nhận (Assigned)", color: "#f28565" },
  { key: "setting_up", label: "Đang setup (Setting up)", color: "#f2b844" },
  { key: "completed", label: "Đã hoàn tất (Completed)", color: "#38a18e" },
  { key: "cancelled", label: "Đã hủy (Cancelled)", color: "#9ca3af" }
];
let incomeChart = null;
let categoryChart = null;
let latestDashboard = null;

function dashboardToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function dashboardDateShift(dateString, days) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getDashboardQuery() {
  const period = document.getElementById("dashboard-period").value;
  let startDate;
  let endDate;
  if (period === "month") {
    const month = document.getElementById("dashboard-month").value;
    if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Hãy chọn tháng cần xem.");
    const [year, monthNumber] = month.split("-").map(Number);
    startDate = `${month}-01`;
    endDate = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
  } else if (period === "quarter") {
    const year = Number(document.getElementById("dashboard-year").value);
    const quarter = Number(document.getElementById("dashboard-quarter").value);
    const firstMonth = (quarter - 1) * 3;
    startDate = new Date(Date.UTC(year, firstMonth, 1)).toISOString().slice(0, 10);
    endDate = new Date(Date.UTC(year, firstMonth + 3, 0)).toISOString().slice(0, 10);
  } else if (period === "year") {
    const year = Number(document.getElementById("dashboard-year").value);
    startDate = `${year}-01-01`;
    endDate = `${year}-12-31`;
  } else {
    startDate = document.getElementById("dashboard-start-date").value;
    endDate = document.getElementById("dashboard-end-date").value;
    if (!startDate || !endDate) throw new Error("Hãy chọn ngày bắt đầu và ngày kết thúc.");
  }
  return { period, start_date: startDate, end_date: endDate };
}

function updateDashboardPeriodControls() {
  const period = document.getElementById("dashboard-period").value;
  document.getElementById("dashboard-month-control").hidden = period !== "month";
  document.getElementById("dashboard-quarter-control").hidden = period !== "quarter";
  document.getElementById("dashboard-year-control").hidden = period === "month";
  document.getElementById("dashboard-range-control").hidden = period !== "range";
}

function setDashboardChange(id, value) {
  const element = document.getElementById(id);
  element.className = "dashboard-change";
  if (value == null) {
    element.textContent = "—";
    element.classList.add("is-neutral");
    return;
  }
  const rounded = Math.round(value * 10) / 10;
  element.textContent = `${rounded > 0 ? "+" : ""}${rounded}%`;
  element.classList.add(rounded > 0 ? "is-positive" : rounded < 0 ? "is-negative" : "is-neutral");
}

function getChartLabel(key, period) {
  if (period === "year" || /^\d{4}-\d{2}$/.test(key)) {
    const [year, month] = key.split("-").map(Number);
    return new Intl.DateTimeFormat("vi-VN", { month: "short", timeZone: "Asia/Ho_Chi_Minh" })
      .format(new Date(Date.UTC(year, month - 1, 1)));
  }
  const date = new Date(`${key}T00:00:00+07:00`);
  return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh" })
    .format(date);
}

function abbreviateVnd(value) {
  const absolute = Math.abs(value);
  if (absolute >= 1000000000) return `${(value / 1000000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}B`;
  if (absolute >= 1000000) return `${(value / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}M`;
  if (absolute >= 1000) return `${(value / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}K`;
  return String(value);
}

function renderIncomeChart(data) {
  const labels = data.chart.labels.map((label) => getChartLabel(label, data.period.period));
  const chartData = {
    labels,
    datasets: [
      { type: "bar", label: "Doanh thu hoàn tất", data: data.chart.revenue, backgroundColor: "#8b1e3f", borderRadius: 3, yAxisID: "yMoney" },
      { type: "line", label: "Số đơn", data: data.chart.orders, borderColor: "#eaa146", backgroundColor: "#eaa146", tension: 0.25, yAxisID: "yOrders" }
    ]
  };
  if (incomeChart) incomeChart.destroy();
  incomeChart = new Chart(document.getElementById("dashboard-income-chart"), {
    type: "bar",
    data: chartData,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      scales: {
        x: { grid: { display: false }, ticks: { autoSkip: true, maxTicksLimit: 12, maxRotation: 0 } },
        yMoney: { type: "linear", position: "left", beginAtZero: true, ticks: { callback: abbreviateVnd } },
        yOrders: { type: "linear", position: "right", beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { precision: 0 } }
      },
      plugins: {
        tooltip: {
          callbacks: {
            title: (items) => items[0] ? data.chart.labels[items[0].dataIndex] : "",
            label: (context) => context.datasetIndex === 0
              ? `Doanh thu: ${dashboardCurrency.format(context.raw)}`
              : `Số đơn: ${dashboardNumber.format(context.raw)}`
          }
        },
        legend: { position: "top", align: "end" }
      }
    }
  });
  document.getElementById("dashboard-income-empty").hidden = data.chart.orders.some((value) => value !== 0);
  document.getElementById("dashboard-period-chart-title").textContent =
    `Doanh thu và số đơn theo chu kỳ (${data.period.startDate} – ${data.period.endDate})`;
}

function renderOrderStatusChart(data) {
  const statuses = dashboardStatusInfo.map((status) => ({
    ...status,
    count: data.orderStatuses.counts[status.key] || 0
  }));
  const total = data.orderStatuses.total;
  const legend = document.getElementById("dashboard-status-legend");
  const centerLabelPlugin = {
    id: "dashboardStatusCenter",
    afterDraw(chart) {
      const { ctx, chartArea } = chart;
      if (!chartArea) return;
      const x = (chartArea.left + chartArea.right) / 2;
      const y = (chartArea.top + chartArea.bottom) / 2;
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#141820";
      ctx.font = "700 17px 'Be Vietnam Pro', sans-serif";
      ctx.fillText(`${dashboardNumber.format(total)} đơn`, x, y);
      ctx.restore();
    }
  };
  if (categoryChart) categoryChart.destroy();
  categoryChart = new Chart(document.getElementById("dashboard-category-chart"), {
    type: "doughnut",
    data: {
      labels: statuses.map((item) => item.label),
      datasets: [{
        data: statuses.map((item) => item.count),
        backgroundColor: statuses.map((item) => item.color),
        borderWidth: 2,
        borderColor: "#fff"
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      plugins: { legend: { display: false } }
    },
    plugins: [centerLabelPlugin]
  });
  legend.replaceChildren();
  statuses.forEach((status) => {
    const li = document.createElement("li");
    const dot = document.createElement("span");
    dot.className = "dashboard-legend-dot";
    dot.style.backgroundColor = status.color;
    const label = document.createElement("span");
    const share = total ? (status.count / total) * 100 : 0;
    label.textContent = `${status.label} · ${Math.round(share)}%`;
    const value = document.createElement("span");
    value.className = "dashboard-category-value";
    value.textContent = `${dashboardNumber.format(status.count)} đơn`;
    li.append(dot, label, value);
    legend.appendChild(li);
  });
  document.getElementById("dashboard-status-chart-empty").hidden = total > 0;
}

function renderOrderStatuses(data) {
  const total = data.orderStatuses.total;
  const statusBar = document.getElementById("dashboard-status-bar");
  const statusList = document.getElementById("dashboard-status-list");
  statusBar.replaceChildren();
  statusList.replaceChildren();
  dashboardStatusInfo.forEach((status) => {
    const count = data.orderStatuses.counts[status.key] || 0;
    const percent = total ? (count / total) * 100 : 0;
    if (count > 0) {
      const segment = document.createElement("span");
      segment.className = "dashboard-status-segment";
      segment.style.width = `${percent}%`;
      segment.style.backgroundColor = status.color;
      segment.title = `${status.label}: ${count} (${Math.round(percent)}%)`;
      statusBar.appendChild(segment);
    }
    const row = document.createElement("div");
    row.className = "dashboard-status-row";
    const name = document.createElement("span");
    name.className = "dashboard-status-name";
    const dot = document.createElement("span");
    dot.className = "dashboard-legend-dot";
    dot.style.backgroundColor = status.color;
    const label = document.createElement("span");
    label.textContent = status.label;
    name.append(dot, label);
    const value = document.createElement("span");
    value.className = "dashboard-status-detail";
    value.textContent = `${dashboardNumber.format(count)} đơn (${Math.round(percent)}%)`;
    row.append(name, value);
    statusList.appendChild(row);
  });
  statusBar.setAttribute("aria-label", `Tổng số đơn hiện tại: ${dashboardNumber.format(total)}`);
}

function renderRecentOrders(data) {
  const tbody = document.getElementById("dashboard-recent-orders-body");
  tbody.replaceChildren();
  if (!data.recentOrders.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.className = "dashboard-empty-cell";
    cell.textContent = "Chưa có đơn hàng.";
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }
  data.recentOrders.forEach((order) => {
    const row = document.createElement("tr");
    const orderCell = document.createElement("td");
    const orderLink = document.createElement("a");
    orderLink.className = "dashboard-order-link";
    orderLink.href = "#admin-orders";
    orderLink.dataset.orderCode = order.order_code;
    orderLink.textContent = order.order_code;
    orderCell.appendChild(orderLink);
    const customer = document.createElement("td");
    customer.textContent = order.customer_name || "—";
    const eventDate = order.event_date
      ? new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })
        .format(new Date(`${order.event_date}T00:00:00+07:00`))
      : "—";
    const event = document.createElement("td");
    event.textContent = `${eventDate} · ${order.district || order.event_address || "—"}`;
    const guests = document.createElement("td");
    guests.textContent = order.guest_count == null ? "—" : dashboardNumber.format(order.guest_count);
    const amount = document.createElement("td");
    amount.textContent = dashboardCurrency.format(order.total_amount);
    const statusCell = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = `dashboard-badge ${order.order_status}`;
    badge.textContent = dashboardStatusInfo.find((status) => status.key === order.order_status)?.label || order.order_status;
    statusCell.appendChild(badge);
    row.append(orderCell, customer, event, guests, amount, statusCell);
    tbody.appendChild(row);
  });
}

function renderDashboard(data) {
  latestDashboard = data;
  document.getElementById("dashboard-revenue").textContent = dashboardCurrency.format(data.kpis.revenue.value);
  document.getElementById("dashboard-revenue-basis").textContent = "Đơn hoàn tất tạo trong chu kỳ đã chọn.";
  setDashboardChange("dashboard-revenue-change", data.kpis.revenue.changePercent);
  document.getElementById("dashboard-completed-orders").textContent = dashboardNumber.format(data.kpis.completedOrders.value);
  document.getElementById("dashboard-average-order").textContent = dashboardCurrency.format(data.kpis.averageCompletedOrder.value);
  setDashboardChange("dashboard-completed-orders-change", data.kpis.completedOrders.changePercent);
  setDashboardChange("dashboard-average-order-change", data.kpis.averageCompletedOrder.changePercent);
  document.getElementById("dashboard-order-total").textContent = dashboardNumber.format(data.kpis.orders.total);
  document.getElementById("dashboard-order-pending").textContent = dashboardNumber.format(data.kpis.orders.pending);
  document.getElementById("dashboard-order-setting-up").textContent = dashboardNumber.format(data.kpis.orders.setting_up);
  document.getElementById("dashboard-order-completed").textContent = dashboardNumber.format(data.kpis.orders.completed);
  renderIncomeChart(data);
  renderOrderStatusChart(data);
  renderOrderStatuses(data);
  renderRecentOrders(data);
}

async function loadAdminDashboard() {
  const status = document.getElementById("dashboard-status");
  status.textContent = "Đang tải số liệu từ Supabase...";
  latestDashboard = null;
  try {
    const query = getDashboardQuery();
    const search = new URLSearchParams(query);
    const data = await adminRequest(`/api/admin/dashboard?${search.toString()}`);
    renderDashboard(data);
    status.style.color = "#725d26";
    status.textContent = "Do chưa có thời điểm hoàn tất, doanh thu hiện được tính theo ngày tạo đơn.";
  } catch (error) {
    status.textContent = error.message;
    status.style.color = "#b91c1c";
  }
}

function downloadDashboardCsv() {
  if (!latestDashboard) {
    document.getElementById("dashboard-status").textContent = "Tải số liệu Dashboard trước khi xuất.";
    return;
  }
  const rows = [
    ["Loại", "Nhãn", "Giá trị"],
    ["Chu kỳ", `${latestDashboard.period.startDate} – ${latestDashboard.period.endDate}`, ""],
    ["KPI", "Tổng doanh thu", latestDashboard.kpis.revenue.value],
    ["KPI", "Tổng đơn hàng", latestDashboard.kpis.orders.total],
    ["KPI", "Đơn hoàn tất", latestDashboard.kpis.completedOrders.value],
    ["KPI", "Giá trị trung bình đơn hoàn tất", latestDashboard.kpis.averageCompletedOrder.value],
    ...latestDashboard.chart.labels.map((label, index) => [
      "Theo chu kỳ",
      label,
      `Doanh thu ${latestDashboard.chart.revenue[index]} / ${latestDashboard.chart.orders[index]} đơn`
    ]),
    ...dashboardStatusInfo.map((status) => [
      "Trạng thái",
      status.label,
      latestDashboard.orderStatuses.counts[status.key] || 0
    ])
  ];
  const csv = `\uFEFF${rows.map((row) => row.map((value) => {
    let text = String(value ?? "");
    if (typeof value === "string" && /^[=+\-@]/.test(text.trim())) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `teavento-dashboard-${latestDashboard.period.startDate}-${latestDashboard.period.endDate}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

document.addEventListener("DOMContentLoaded", () => {
  const today = dashboardToday();
  const currentMonth = today.slice(0, 7);
  const currentYear = Number(today.slice(0, 4));
  document.getElementById("dashboard-month").value = currentMonth;
  document.getElementById("dashboard-year").value = String(currentYear);
  document.getElementById("dashboard-quarter").value = String(Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1);
  updateDashboardPeriodControls();

  document.getElementById("dashboard-period").addEventListener("change", updateDashboardPeriodControls);
  document.getElementById("dashboard-apply").addEventListener("click", loadAdminDashboard);
  document.getElementById("dashboard-export").addEventListener("click", downloadDashboardCsv);
  document.querySelectorAll("[data-dashboard-quick]").forEach((button) => {
    button.addEventListener("click", () => {
      const kind = button.dataset.dashboardQuick;
      if (kind === "last30") {
        document.getElementById("dashboard-period").value = "range";
        document.getElementById("dashboard-start-date").value = dashboardDateShift(today, -29);
        document.getElementById("dashboard-end-date").value = today;
      } else {
        const period = kind === "quarter" ? "quarter" : "year";
        document.getElementById("dashboard-period").value = period;
        document.getElementById("dashboard-year").value = String(currentYear);
        if (period === "quarter") {
          document.getElementById("dashboard-quarter").value =
            String(Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1);
        }
      }
      updateDashboardPeriodControls();
      loadAdminDashboard();
    });
  });
  document.querySelector('[data-panel="admin-dashboard"]')?.addEventListener("click", loadAdminDashboard);
  document.getElementById("dashboard-recent-orders-body").addEventListener("click", (event) => {
    const link = event.target.closest("[data-order-code]");
    if (!link) return;
    event.preventDefault();
    document.querySelector('[data-panel="admin-orders"]')?.click();
    const search = document.getElementById("admin-search");
    if (search) {
      search.value = link.dataset.orderCode;
      search.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
});

window.loadAdminDashboard = loadAdminDashboard;
