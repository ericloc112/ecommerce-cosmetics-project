"use strict";

(() => {
  const configuredBase = String(window.TEAVENTO_API_BASE_URL || "").trim();
  const isGitHubPages = window.location.hostname === "github.io" ||
    window.location.hostname.endsWith(".github.io");

  let apiBase;
  if (configuredBase) {
    apiBase = new URL(configuredBase);
    if (apiBase.protocol !== "https:" || apiBase.pathname !== "/" ||
        apiBase.search || apiBase.hash || apiBase.username || apiBase.password) {
      throw new Error("TEAVENTO_API_BASE_URL must be an HTTPS origin without a path.");
    }
  } else {
    apiBase = window.location.origin === "null"
      ? null
      : new URL(window.location.origin);
  }

  const appBase = new URL("./", document.baseURI);
  window.teaventoPageUrl = (path = "") => {
    if (typeof path !== "string") {
      throw new Error("Đường dẫn trang TEAVENTO không hợp lệ.");
    }
    const target = new URL(path.replace(/^\/+/, ""), appBase);
    if (target.origin !== appBase.origin || !target.pathname.startsWith(appBase.pathname)) {
      throw new Error("Không thể điều hướng ra ngoài website TEAVENTO.");
    }
    return target.href;
  };

  window.teaventoApiFetch = (path, options = {}) => {
    if (isGitHubPages && !configuredBase) {
      return Promise.reject(new Error("TEAVENTO_API_BASE_URL chưa được cấu hình cho GitHub Pages."));
    }
    if (!apiBase) {
      return Promise.reject(new Error("Chạy `npm start` rồi mở http://localhost:3000 để dùng API."));
    }
    if (typeof path !== "string" || !path.startsWith("/api/")) {
      return Promise.reject(new Error("Đường dẫn API TEAVENTO không hợp lệ."));
    }

    const url = new URL(path, apiBase);
    if (url.origin !== apiBase.origin) {
      return Promise.reject(new Error("API URL phải cùng origin với backend TEAVENTO."));
    }

    return window.fetch(url.href, { ...options, credentials: "include" });
  };
})();
