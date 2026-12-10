// Bộ dữ liệu Voucher mẫu phục vụ kiểm thử dữ liệu biên (Mục 2.7.1 & 2.7.2)
const DEFAULT_VOUCHERS = [
  {
    code: "TET2027",
    description: "Giảm 10% (tối đa 500.000đ) cho đơn tiệc từ 2.000.000đ",
    type: "percent",
    value: 10,
    minOrder: 2000000,
    maxDiscount: 500000,
    expiryDate: "2027-02-28",
    usageLimit: 50,
    usedCount: 12
  },
  {
    code: "TEAVENTO300",
    description: "Giảm trực tiếp 300.000đ cho đơn tiệc từ 3.000.000đ",
    type: "fixed",
    value: 300000,
    minOrder: 3000000,
    maxDiscount: 300000,
    expiryDate: "2027-01-31",
    usageLimit: 20,
    usedCount: 5
  },
  {
    code: "EXPIRED2026",
    description: "Mã khuyến mãi đã hết hạn (Dùng để test case hết hạn)",
    type: "percent",
    value: 15,
    minOrder: 1000000,
    maxDiscount: 400000,
    expiryDate: "2026-12-01",
    usageLimit: 10,
    usedCount: 2
  },
  {
    code: "FULLUSED",
    description: "Mã đã hết lượt sử dụng (Dùng để test case hết lượt)",
    type: "fixed",
    value: 200000,
    minOrder: 1000000,
    maxDiscount: 200000,
    expiryDate: "2027-02-28",
    usageLimit: 5,
    usedCount: 5
  }
];

function getVouchers() {
  const saved = localStorage.getItem("teavento_vouchers");
  if (!saved) {
    localStorage.setItem("teavento_vouchers", JSON.stringify(DEFAULT_VOUCHERS));
    return DEFAULT_VOUCHERS;
  }
  return JSON.parse(saved);
}

// Hàm kiểm tra 5 điều kiện ràng buộc của Voucher
function validateAndCalculateVoucher(codeInput, orderSubtotal) {
  const code = (codeInput || "").trim().toUpperCase();
  if (!code) {
    return { valid: false, message: "Vui lòng nhập mã giảm giá.", discount: 0 };
  }

  const vouchers = getVouchers();
  const voucher = vouchers.find((v) => v.code === code);

  // 1. Kiểm tra tồn tại
  if (!voucher) {
    return { valid: false, message: `Mã "${code}" không tồn tại trên hệ thống.`, discount: 0 };
  }

  // 2. Kiểm tra hạn sử dụng
  const today = new Date().toISOString().split("T")[0];
  if (voucher.expiryDate < today) {
    return { valid: false, message: `Mã "${code}" đã hết hạn sử dụng (${voucher.expiryDate}).`, discount: 0 };
  }

  // 3. Kiểm tra giới hạn lượt dùng
  if (voucher.usedCount >= voucher.usageLimit) {
    return { valid: false, message: `Mã "${code}" đã hết lượt sử dụng.`, discount: 0 };
  }

  // 4. Kiểm tra đơn tối thiểu
  if (orderSubtotal < voucher.minOrder) {
    return {
      valid: false,
      message: `Đơn tối thiểu ${voucher.minOrder.toLocaleString("vi-VN")}đ mới được áp dụng mã "${code}".`,
      discount: 0
    };
  }

  // 5. Tính số tiền giảm & áp dụng trần giảm tối đa (maxDiscount)
  let discount = 0;
  if (voucher.type === "percent") {
    discount = Math.round((orderSubtotal * voucher.value) / 100);
    if (voucher.maxDiscount && discount > voucher.maxDiscount) {
      discount = voucher.maxDiscount;
    }
  } else {
    discount = voucher.value;
  }

  if (discount > orderSubtotal) {
    discount = orderSubtotal;
  }

  return {
    valid: true,
    voucher,
    discount,
    finalTotal: orderSubtotal - discount,
    message: `Áp dụng thành công mã ${code}: Giảm ${discount.toLocaleString("vi-VN")}đ!`
  };
}

// Tự động gắn khung nhập Voucher vào giao diện Đặt tiệc
document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("form");
  if (!form || document.getElementById("teavento-voucher-box")) return;

  const voucherBox = document.createElement("div");
  voucherBox.id = "teavento-voucher-box";
  voucherBox.style.cssText =
    "margin:20px 0;padding:18px;border-radius:12px;background:#fdf8f6;border:1.5px dashed #8b1e24;";

  voucherBox.innerHTML = `
    <h4 style="margin:0 0 8px 0;color:#8b1e24;font-size:16px;">
      <i class="fa-solid fa-ticket"></i> Mã giảm giá & Khuyến mãi Tết 2027
    </h4>
    <p style="font-size:13px;color:#666;margin-bottom:10px;">
      Gợi ý mã test: <strong>TET2027</strong> (Đơn từ 2tr), <strong>TEAVENTO300</strong> (Đơn từ 3tr), <strong>EXPIRED2026</strong>, <strong>FULLUSED</strong>
    </p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
      <input type="text" id="voucher-code-input" placeholder="Nhập mã voucher..." 
             style="flex:1;min-width:160px;padding:10px;border:1px solid #d1d5db;border-radius:8px;text-transform:uppercase;">
      <input type="number" id="voucher-test-subtotal" placeholder="Tạm tính đơn (VNĐ)" value="2500000"
             style="width:170px;padding:10px;border:1px solid #d1d5db;border-radius:8px;">
      <button type="button" id="btn-apply-voucher" class="btn btn-primary" style="padding:10px 18px;">
        Áp dụng mã
      </button>
    </div>
    <div id="voucher-feedback" style="font-size:14px;font-weight:600;margin-bottom:6px;"></div>
    <div id="voucher-summary" style="font-size:14px;color:#333;display:none;border-top:1px solid #e5e7eb;padding-top:8px;">
      <div>Tạm tính: <strong id="v-sub">0đ</strong></div>
      <div style="color:#15803d;">Giảm giá Voucher: <strong id="v-disc">-0đ</strong></div>
      <div style="font-size:16px;color:#8b1e24;margin-top:4px;">Tổng thanh toán sau giảm: <strong id="v-final">0đ</strong></div>
    </div>
  `;

  form.appendChild(voucherBox);

  document.getElementById("btn-apply-voucher").addEventListener("click", () => {
    const code = document.getElementById("voucher-code-input").value;
    const subtotal = Number(document.getElementById("voucher-test-subtotal").value) || 0;
    const result = validateAndCalculateVoucher(code, subtotal);

const feedbackEl = document.getElementById("voucher-feedback");
    const summaryEl = document.getElementById("voucher-summary");

    if (!result.valid) {
      feedbackEl.style.color = "#b91c1c";
      feedbackEl.textContent = "✖ " + result.message;
      summaryEl.style.display = "none";
      localStorage.removeItem("teavento_applied_voucher");
    } else {
      feedbackEl.style.color = "#15803d";
      feedbackEl.textContent = "✔ " + result.message;
      summaryEl.style.display = "block";
      document.getElementById("v-sub").textContent = subtotal.toLocaleString("vi-VN") + "đ";
      document.getElementById("v-disc").textContent = "-" + result.discount.toLocaleString("vi-VN") + "đ";
      document.getElementById("v-final").textContent = result.finalTotal.toLocaleString("vi-VN") + "đ";

      localStorage.setItem("teavento_applied_voucher", JSON.stringify(result));
    }
  });
});