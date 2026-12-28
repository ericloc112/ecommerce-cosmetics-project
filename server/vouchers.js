"use strict";

function calculateVoucherDiscount(
  voucher,
  subtotal,
  currentDate = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
) {
  if (!Number.isSafeInteger(subtotal) || subtotal < 0) {
    return { valid: false, error: 'Giá trị đơn hàng không hợp lệ.' }
  }
  if (voucher.expiry_date && voucher.expiry_date < currentDate) {
    return { valid: false, error: 'Voucher đã hết hạn.' }
  }
  if (voucher.usage_limit != null && Number(voucher.used_count || 0) >= Number(voucher.usage_limit)) {
    return { valid: false, error: 'Voucher đã hết lượt sử dụng.' }
  }

  const minimumOrder = Number(voucher.min_order || 0)
  if (!Number.isSafeInteger(minimumOrder) || minimumOrder < 0) {
    return { valid: false, error: 'Cấu hình giá trị tối thiểu của voucher không hợp lệ.' }
  }
  if (subtotal < minimumOrder) {
    return { valid: false, error: 'Đơn hàng chưa đạt giá trị tối thiểu của voucher.' }
  }

  const value = Number(voucher.value)
  if (!Number.isSafeInteger(value) || value < 0 || (voucher.type === 'percent' && value > 100)) {
    return { valid: false, error: 'Cấu hình mức giảm của voucher không hợp lệ.' }
  }
  let discount = voucher.type === 'percent'
    ? Math.round(subtotal * value / 100)
    : value
  const maximumDiscount = Number(voucher.max_discount || 0)
  if (!Number.isSafeInteger(maximumDiscount) || maximumDiscount < 0) {
    return { valid: false, error: 'Cấu hình mức giảm tối đa của voucher không hợp lệ.' }
  }
  if (voucher.type === 'percent' && maximumDiscount > 0) {
    discount = Math.min(discount, maximumDiscount)
  }
  discount = Math.min(discount, subtotal)
  if (!Number.isSafeInteger(discount) || discount < 0) {
    return { valid: false, error: 'Giá trị giảm của voucher không hợp lệ.' }
  }
  return { valid: true, discount }
}

module.exports = { calculateVoucherDiscount };
