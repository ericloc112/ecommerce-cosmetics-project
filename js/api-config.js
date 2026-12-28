
"use strict";

(function () {
    const localHosts = new Set([
        "localhost",
        "127.0.0.1",
        "::1"
    ]);

    const configuredBaseUrl =
        typeof window.TEAVENTO_API_BASE_URL === "string"
            ? window.TEAVENTO_API_BASE_URL.trim()
            : "";

    const apiBaseUrl = configuredBaseUrl ||
        (localHosts.has(window.location.hostname)
            ? window.location.origin
            : "https://teavento-backend.onrender.com");

    window.TEAVENTO_API_BASE_URL =
        apiBaseUrl.replace(/\/+$/, "");

    window.teaventoApiUrl = function (path) {
        if (!window.TEAVENTO_API_BASE_URL) return path;

        return new URL(
            path,
            `${window.TEAVENTO_API_BASE_URL}/`
        ).toString();
    };
})();
