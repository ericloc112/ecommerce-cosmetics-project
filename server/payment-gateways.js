"use strict";

const crypto = require("node:crypto");

const VNPAY_IGNORED_FIELDS = new Set(["vnp_SecureHash", "vnp_SecureHashType"]);
const MOMO_REQUEST_FIELDS = [
  "accessKey", "amount", "extraData", "ipnUrl", "orderId", "orderInfo",
  "partnerCode", "redirectUrl", "requestId", "requestType"
];
const MOMO_CALLBACK_FIELDS = [
  "accessKey", "amount", "extraData", "message", "orderId", "orderInfo",
  "orderType", "partnerCode", "payType", "requestId", "responseTime",
  "resultCode", "transId"
];

function secureEqualHex(actual, expected) {
  if (typeof actual !== "string" || !/^[\da-f]+$/i.test(actual) ||
      actual.length !== expected.length || actual.length % 2 !== 0) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

function encodeVnpay(value) {
  return encodeURIComponent(String(value))
    .replace(/[!'()*]/g, (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`
    )
    .replace(/%20/g, "+");
}

function vnpaySignatureData(params) {
  return Object.entries(params)
    .filter(([key, value]) =>
      key.startsWith("vnp_") && !VNPAY_IGNORED_FIELDS.has(key) &&
      value != null && value !== ""
    )
    .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
    .map(([key, value]) => `${encodeVnpay(key)}=${encodeVnpay(value)}`)
    .join("&");
}

function signVnpay(params, secret) {
  return crypto.createHmac("sha512", secret)
    .update(vnpaySignatureData(params), "utf8")
    .digest("hex");
}

function verifyVnpay(params, secret) {
  return secureEqualHex(params.vnp_SecureHash, signVnpay(params, secret));
}

function createVnpayUrl(endpoint, params, secret) {
  const url = new URL(endpoint);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    query.append(key, String(value));
  }
  url.search = query.toString();
  url.searchParams.set("vnp_SecureHash", signVnpay(params, secret));
  return url.href;
}

function signMomo(fields, secret, fieldOrder) {
  const raw = fieldOrder.map((field) => `${field}=${fields[field] ?? ""}`).join("&");
  return crypto.createHmac("sha256", secret).update(raw, "utf8").digest("hex");
}

function createMomoSignature(fields, secret) {
  return signMomo(fields, secret, MOMO_REQUEST_FIELDS);
}

function verifyMomoCallback(payload, secret, accessKey) {
  const fields = { ...payload, accessKey };
  return secureEqualHex(payload.signature, signMomo(fields, secret, MOMO_CALLBACK_FIELDS));
}

module.exports = {
  createMomoSignature,
  createVnpayUrl,
  verifyMomoCallback,
  verifyVnpay
};
