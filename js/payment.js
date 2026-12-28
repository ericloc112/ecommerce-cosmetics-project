// [DEV: Võ Thị Ngọc Hiển & Nguyễn Thị Kim Nguyên] Cổng thanh toán Sandbox (Mục 2.5.1 & 2.5.2)

function getOrdersHistory() {
  return JSON.parse(localStorage.getItem("teavento_orders") || "[]");
}

function saveOrderHistory(order) {
  const orders = getOrdersHistory();
  const idx = orders.findIndex((o) => o.orderId === order.orderId);
  if (idx >= 0) {
    orders[idx] = order;
  } else {
    orders.unshift(order);
  }
  localStorage.setItem("teavento_orders", JSON.stringify(orders));
}

document.addEventListener("DOMContentLoaded", () => {
  const voucherBox = document.getElementById("teavento-voucher-box");
  const targetContainer = voucherBox || document.getElementById("bookingForm");
  if (!targetContainer || document.getElementById("teavento-payment-box")) return;

  // Khung chọn cổng thanh toán gắn ngay dưới Voucher
  const paymentBox = document.createElement("div");
  paymentBox.id = "teavento-payment-box";
  paymentBox.style.cssText =
    "margin-top:16px;padding:18px;border-radius:12px;background:#fff;border:1.5px solid #8b1e24;";

  paymentBox.innerHTML = `
    <h4 style="margin:0 0 10px 0;color:#8b1e24;font-size:16px;">
      <i class="fa-solid fa-credit-card"></i> Thanh toán trực tuyến (VNPay / MoMo)
    </h4>
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
      <label style="flex:1;min-width:140px;padding:10px;border:1px solid #d1d5db;border-radius:8px;cursor:pointer;">
        <input type="radio" name="pay_gateway" value="vnpay" checked> <strong>VNPay QR / Thẻ nội địa</strong>
      </label>
      <label style="flex:1;min-width:140px;padding:10px;border:1px solid #d1d5db;border-radius:8px;cursor:pointer;">
        <input type="radio" name="pay_gateway" value="momo"> <strong>Ví điện tử MoMo</strong>
      </label>
    </div>
    <button type="button" id="btn-open-gateway" class="btn btn-primary" style="width:100%;padding:12px;font-size:15px;">
      Tiến hành thanh toán
    </button>
    <div id="payment-result-banner" style="margin-top:12px;font-size:14px;"></div>
  `;

  targetContainer.insertAdjacentElement("afterend", paymentBox);

  // Tạo Modal mô phỏng giao diện Cổng thanh toán (VNPay/MoMo Sandbox)
  const modal = document.createElement("div");
  modal.id = "sandbox-gateway-modal";
  modal.style.cssText =
    "display:none;position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;align-items:center;justify-content:center;padding:16px;";
  modal.innerHTML = `
    <div style="background:#fff;max-width:460px;width:100%;border-radius:16px;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.25);">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #eee;padding-bottom:12px;">
        <h3 id="gw-title" style="margin:0;color:#1d4ed8;font-size:18px;">CỔNG THANH TOÁN SANDBOX</h3>
        <span style="background:#fef3c7;color:#b45309;padding:4px 8px;border-radius:6px;font-size:12px;font-weight:700;">TEST MODE</span>
      </div>
      <div style="margin:16px 0;font-size:14px;line-height:1.7;background:#f8fafc;padding:14px;border-radius:10px;">
        <div>Mã giao dịch (Order ID): <strong id="gw-order-id"></strong></div>
        <div>Khách hàng: <strong id="gw-customer"></strong></div>
        <div>Mã giảm giá áp dụng: <strong id="gw-voucher">Không có</strong></div>
        <div>Số tiền thanh toán: <strong id="gw-amount" style="color:#8b1e24;font-size:18px;"></strong></div>
        <div style="font-size:12px;color:#64748b;word-break:break-all;margin-top:6px;">
          Chữ ký bảo mật (Checksum): <code id="gw-checksum"></code>
        </div>
      </div>
      <p style="font-size:13px;color:#475569;margin-bottom:12px;">
        Chọn kịch bản Callback / IPN trả về để kiểm thử đối soát đơn hàng:
      </p>
      <div style="display:grid;grid-template-columns:1fr;gap:8px;">
        <button type="button" id="btn-sim-success" style="padding:11px;border:none;border-radius:8px;background:#15803d;color:#fff;font-weight:600;cursor:pointer;">
          ✔ Giả lập Thanh toán Thành công (ResponseCode: 00)
        </button>
        <button type="button" id="btn-sim-failed" style="padding:11px;border:none;border-radius:8px;background:#b91c1c;color:#fff;font-weight:600;cursor:pointer;">
          ✖ Giả lập Thanh toán Thất bại / Không đủ số dư (Code: 51)
        </button>
        <button type="button" id="btn-sim-cancel" style="padding:11px;border:1px solid #cbd5e1;border-radius:8px;background:#f1f5f9;color:#334155;font-weight:600;cursor:pointer;">
          ↩ Hủy giao dịch & Quay lại (Code: 24)
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  let currentTx = null;

  document.getElementById("btn-open-gateway").addEventListener("click", async () => {
    const order = window.teaventoCurrentOrder;
    if (!order?.id) {
      alert("Vui lòng đặt tiệc trước khi tiến hành thanh toán.");
      return;
    }

    const gateway = document.querySelector('input[name="pay_gateway"]:checked').value;
    const button = document.getElementById("btn-open-gateway");
    const banner = document.getElementById("payment-result-banner");
    button.disabled = true;
    banner.textContent = "";
    currentTx = {
      orderId: order.order_code,
      databaseOrderId: order.id,
      customerName: document.getElementById("fullName")?.value.trim() || "",
      gateway,
      finalAmount: Number(order.total_amount),
      voucherCode: Number(order.discount_amount) > 0 ? "Đã tính trong đơn hàng" : "Không áp dụng",
      paymentStatus: "Chờ thanh toán",
      orderStatus: "Chờ xác nhận",
      createdAt: new Date().toLocaleString("vi-VN")
    };

    try {
      const response = await window.teaventoApiFetch("/api/payments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id, gateway })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Không thể tạo giao dịch thanh toán.");

      if (result.mode === "provider" && typeof result.paymentUrl === "string") {
        window.location.assign(result.paymentUrl);
        return;
      }
      if (result.mode !== "sandbox-simulator") {
        throw new Error("Máy chủ trả về chế độ thanh toán không hợp lệ.");
      }

      saveOrderHistory(currentTx);
      document.getElementById("gw-title").textContent = gateway.toUpperCase();
      document.getElementById("gw-order-id").textContent = order.order_code;
      document.getElementById("gw-customer").textContent = currentTx.customerName;
      document.getElementById("gw-voucher").textContent = currentTx.voucherCode;
      document.getElementById("gw-amount").textContent = currentTx.finalAmount.toLocaleString("vi-VN") + "đ";
      document.getElementById("gw-checksum").textContent = "Sandbox mô phỏng được xử lý tại máy chủ";
      modal.style.display = "flex";
    } catch (error) {
      banner.textContent = error.message || "Không thể kết nối máy chủ thanh toán.";
      banner.style.color = "#b91c1c";
    } finally {
      button.disabled = false;
    }
  });

  async function handleCallback(statusType, code, msg) {
    if (!currentTx) return;
    const banner = document.getElementById("payment-result-banner");
    const resultByStatus = { success: "success", failed: "failed", cancelled: "cancelled" };
    const newStatus = { success: "Đã thanh toán", failed: "Thanh toán thất bại", cancelled: "Đã hủy giao dịch" };
    try {
      const response = await window.teaventoApiFetch(
        `/api/payments/${encodeURIComponent(currentTx.databaseOrderId)}/sandbox-result`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ result: resultByStatus[statusType] })
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Không thể cập nhật thanh toán sandbox.");
      currentTx.paymentStatus = newStatus[statusType];
      saveOrderHistory(currentTx);

      const card = document.createElement("div");
      card.style.cssText = `padding:12px;border-radius:8px;background:${
        statusType === "success" ? "#dcfce7" : statusType === "failed" ? "#fee2e2" : "#f1f5f9"
      };color:${statusType === "success" ? "#166534" : statusType === "failed" ? "#991b1b" : "#475569"};font-weight:600;`;
      card.textContent = `${statusType === "success" ? "✔" : statusType === "failed" ? "✖" : "↩"} [Sandbox ${code}] ${msg}. Đơn ${currentTx.orderId}: ${currentTx.paymentStatus}.`;
      banner.replaceChildren(card);
      modal.style.display = "none";
    } catch (error) {
      banner.textContent = error.message || "Không thể cập nhật thanh toán sandbox.";
      banner.style.color = "#b91c1c";
    }
  }

  document.getElementById("btn-sim-success").onclick = () =>
    handleCallback("success", "00", "Giao dịch thành công");
  document.getElementById("btn-sim-failed").onclick = () =>
    handleCallback("failed", "51", "Giao dịch thất bại do thẻ/tài khoản không đủ số dư");
  document.getElementById("btn-sim-cancel").onclick = () =>
    handleCallback("cancelled", "24", "Khách hàng hủy giao dịch");
});