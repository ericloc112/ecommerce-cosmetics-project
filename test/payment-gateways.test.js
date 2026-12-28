"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  createMomoSignature,
  createVnpayUrl,
  verifyMomoCallback,
  verifyVnpay
} = require("../server/payment-gateways");
const { calculateVoucherDiscount } = require("../server/vouchers");

test("VNPAY payment URLs are signed and callback parameters are integrity-checked", () => {
  const secret = "test-vnpay-secret";
  const url = new URL(createVnpayUrl(
    "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    {
      vnp_Version: "2.1.0",
      vnp_Command: "pay",
      vnp_OrderInfo: "TEAVENTO order 42",
      vnp_Amount: "1000000"
    },
    secret
  ));
  const params = Object.fromEntries(url.searchParams);

  assert.equal(verifyVnpay(params, secret), true);
  params.vnp_Amount = "1000001";
  assert.equal(verifyVnpay(params, secret), false);
});

test("MoMo callback signatures reject changed transaction fields", () => {
  const secret = "test-momo-secret";
  const callback = {
    amount: "1000000",
    extraData: "NDI=",
    message: "Successful.",
    orderId: "TV-20261228-ABC123-1",
    orderInfo: "TEAVENTO order 42",
    orderType: "momo_wallet",
    partnerCode: "MOMO",
    payType: "qr",
    requestId: "request-1",
    responseTime: "1798450000000",
    resultCode: "0",
    transId: "transaction-1"
  };
  const requestFields = {
    accessKey: "test-access-key",
    amount: callback.amount,
    extraData: callback.extraData,
    ipnUrl: "https://api.example.test/api/payments/momo/ipn",
    orderId: callback.orderId,
    orderInfo: callback.orderInfo,
    partnerCode: callback.partnerCode,
    redirectUrl: "https://shop.example.test/return",
    requestId: callback.requestId,
    requestType: "captureWallet"
  };
  const requestSignature = createMomoSignature(requestFields, secret);
  const expectedRequestSignature = require("node:crypto").createHmac("sha256", secret)
    .update([
      "accessKey=test-access-key",
      `amount=${callback.amount}`,
      `extraData=${callback.extraData}`,
      `ipnUrl=${requestFields.ipnUrl}`,
      `orderId=${requestFields.orderId}`,
      `orderInfo=${requestFields.orderInfo}`,
      `partnerCode=${requestFields.partnerCode}`,
      `redirectUrl=${requestFields.redirectUrl}`,
      `requestId=${requestFields.requestId}`,
      `requestType=${requestFields.requestType}`
    ].join("&"))
    .digest("hex");
  assert.equal(requestSignature, expectedRequestSignature);

  const callbackSignature = require("node:crypto").createHmac("sha256", secret)
    .update([
      "accessKey=test-access-key",
      `amount=${callback.amount}`,
      `extraData=${callback.extraData}`,
      `message=${callback.message}`,
      `orderId=${callback.orderId}`,
      `orderInfo=${callback.orderInfo}`,
      `orderType=${callback.orderType}`,
      `partnerCode=${callback.partnerCode}`,
      `payType=${callback.payType}`,
      `requestId=${callback.requestId}`,
      `responseTime=${callback.responseTime}`,
      `resultCode=${callback.resultCode}`,
      `transId=${callback.transId}`
    ].join("&"))
    .digest("hex");
  callback.signature = callbackSignature;

  assert.equal(verifyMomoCallback(callback, secret, "test-access-key"), true);
  callback.amount = "1000001";
  assert.equal(verifyMomoCallback(callback, secret, "test-access-key"), false);
});

test("voucher validation enforces expiry, minimum, and maximum discount server-side", () => {
  const currentDate = "2026-12-28";
  const voucher = {
    expiry_date: "2027-01-01",
    usage_limit: null,
    min_order: 100000,
    type: "percent",
    value: 20,
    max_discount: 50000
  };

  assert.deepEqual(calculateVoucherDiscount(voucher, 500000, currentDate), {
    valid: true,
    discount: 50000
  });
  assert.equal(calculateVoucherDiscount(voucher, 50000, currentDate).valid, false);
  assert.equal(calculateVoucherDiscount({ ...voucher, expiry_date: "2026-12-27" }, 500000, currentDate).valid, false);
  assert.deepEqual(calculateVoucherDiscount({
    ...voucher,
    min_order: 0,
    type: "fixed",
    value: 75000,
    max_discount: null
  }, 50000, currentDate), { valid: true, discount: 50000 });
});
