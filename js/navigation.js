"use strict";

const menuToggle = document.getElementById("menuToggle");
const navigation = document.getElementById("navigation");

if (menuToggle && navigation) {
    function setMenuOpen(isOpen) {
        navigation.classList.toggle("active", isOpen);
        menuToggle.classList.toggle("is-open", isOpen);
        menuToggle.setAttribute("aria-expanded", String(isOpen));
        menuToggle.setAttribute(
            "aria-label",
            isOpen ? "Đóng menu" : "Mở menu"
        );
        menuToggle.innerHTML = isOpen
            ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i>'
            : '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
    }

    menuToggle.addEventListener("click", (event) => {
        event.stopPropagation();
        const isOpen = menuToggle.getAttribute("aria-expanded") !== "true";
        setMenuOpen(isOpen);
    });

    navigation.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => setMenuOpen(false));
    });

    document.addEventListener("click", (event) => {
        if (!navigation.contains(event.target) && !menuToggle.contains(event.target)) {
            setMenuOpen(false);
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            setMenuOpen(false);
        }
    });
}

const header = document.querySelector(".header, .tv-topbar");
let headerActions = document.querySelector(".header-actions, .tv-topbar-actions");

if (header && !headerActions) {
    const headerContent = header.querySelector(".header-content");
    if (headerContent) {
        headerActions = document.createElement("div");
        headerActions.className = "header-actions";
        headerContent.appendChild(headerActions);
    }
}

if (headerActions && !document.getElementById("globalSearchTrigger")) {
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "global-search-trigger";
    trigger.id = "globalSearchTrigger";
    trigger.setAttribute("aria-label", "Tìm kiếm  ");
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>';

    const menuButton = headerActions.querySelector(".menu-toggle");
    headerActions.insertBefore(trigger, menuButton || null);

    const backdrop = document.createElement("div");
    backdrop.className = "global-search-backdrop";
    backdrop.id = "globalSearchModal";
    backdrop.hidden = true;
    backdrop.innerHTML = `
        <section class="global-search-dialog" role="dialog" aria-modal="true" aria-labelledby="globalSearchTitle">
            <button type="button" class="global-search-close" aria-label="Đóng tìm kiếm">
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
            <span class="section-label">TEAVENTO</span>
            <h2 id="globalSearchTitle">Tìm kiếm </h2>
                    <form id="globalSearchForm">
                <label for="globalSearchInput">Từ khóa</label>
                <div class="global-search-form-row">
                    <input id="globalSearchInput" name="q" type="search" maxlength="120"
                        autocomplete="off" placeholder="Ví dụ: hotline, địa chỉ, Tea Break">
                    <button type="submit" class="btn btn-primary">Tìm kiếm</button>
                </div>
                <p id="globalSearchMessage" class="global-search-message" role="status" aria-live="polite"></p>
            </form>
            <div id="globalSearchResults" class="global-search-results" aria-live="polite" hidden></div>
        </section>
    `;
    document.body.appendChild(backdrop);

    const form = backdrop.querySelector("#globalSearchForm");
    const input = backdrop.querySelector("#globalSearchInput");
    const message = backdrop.querySelector("#globalSearchMessage");
    const results = backdrop.querySelector("#globalSearchResults");
    const closeButton = backdrop.querySelector(".global-search-close");
    const submitButton = form.querySelector('button[type="submit"]');
    let returnFocus = null;
    let siteIndexPromise = null;
    let catalogIndexPromise = null;

    const searchablePages = [
        { path: "index.html", title: "Trang chủ" },
        { path: "pages/about/index.html", title: "Giới thiệu" },
        { path: "pages/services/index.html", title: "Dịch vụ" },
        { path: "pages/contact/index.html", title: "Liên hệ" },
        { path: "pages/products/index.html", title: "Danh mục sản phẩm" },
        { path: "pages/products/party-packages/index.html", title: "Gói tiệc" },
        { path: "pages/products/add-on-items/index.html", title: "Món lẻ & Finger Food" },
        { path: "pages/products/setup-services/index.html", title: "Dịch vụ setup" },
        { path: "pages/booking/index.html", title: "Đặt tiệc" }
    ];

    function normalizeSearchText(value) {
        return String(value || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d")
            .replace(/[^a-z0-9]+/g, " ")
            .trim();
    }

    function searchMatches(text, tokens) {
        const normalized = normalizeSearchText(text);
        return tokens.every(token => normalized.includes(token));
    }

    function escapeSearchHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function extractPageBlocks(markup) {
        const parsed = new DOMParser().parseFromString(markup, "text/html");
        parsed.querySelectorAll("script,style,noscript,svg,form,dialog,[hidden]").forEach(element => element.remove());
        const main = parsed.querySelector("main");
        const roots = main ? [main] : [parsed.body];
        const blocks = new Map();

        roots.forEach(root => {
            root.querySelectorAll("h1,h2,h3,h4,p,li,address,dt,dd,td,span").forEach(element => {
                const text = (element.innerText || element.textContent || "").replace(/\s+/g, " ").trim();
                if (text.length < 3 || text.length > 500) return;
                const section = element.closest("section[id]");
                const anchor = section ? `#${section.id}` : "";
                const key = `${normalizeSearchText(text)}|${anchor}`;
                if (!blocks.has(key)) blocks.set(key, { text, anchor });
            });
        });

        return { title: parsed.title || "", blocks: Array.from(blocks.values()) };
    }

    function loadSiteIndex() {
        if (!siteIndexPromise) {
            siteIndexPromise = Promise.allSettled(searchablePages.map(async page => {
                const url = new URL(page.path, document.baseURI);
                const response = await fetch(url.href, { credentials: "same-origin" });
                if (!response.ok) throw new Error(`Không tải được trang ${page.title}.`);
                const content = extractPageBlocks(await response.text());
                const blocks = content.title
                    ? [{ text: content.title, anchor: "" }, ...content.blocks]
                    : content.blocks;
                const searchableText = blocks.map(block => block.text).join(" ");
                const normalizedContent = normalizeSearchText(searchableText);
                const aliases = [];
                if (/ho chi minh|address|dia chi|tru so/.test(normalizedContent)) {
                    aliases.push("địa chỉ trụ sở văn phòng địa điểm");
                }
                if (/hotline|dien thoai|phone/.test(normalizedContent)) {
                    aliases.push("hotline số điện thoại sđt liên hệ");
                }

                return {
                    title: page.title,
                    url,
                    blocks,
                    searchableText: normalizeSearchText(`${page.title} ${content.title} ${searchableText} ${aliases.join(" ")}`)
                };
            })).then(results => {
                const pages = results
                    .filter(result => result.status === "fulfilled")
                    .map(result => result.value);
                const failedCount = results.filter(result => result.status === "rejected").length;
                if (!pages.length) throw new Error("Không thể tải nội dung các trang website.");
                return { pages, failedCount };
            }).catch(error => {
                siteIndexPromise = null;
                throw error;
            });
        }
        return siteIndexPromise;
    }

    function loadCatalogIndex() {
        if (!catalogIndexPromise) {
            catalogIndexPromise = fetch("/api/catalog", { credentials: "include" })
                .then(async response => {
                    if (!response.ok) throw new Error("Không thể tải dữ liệu gói tiệc.");
                    return response.json();
                })
                .catch(error => {
                    catalogIndexPromise = null;
                    throw error;
                });
        }
        return catalogIndexPromise;
    }

    function searchPageContent(index, tokens, keyword) {
        const normalizedKeyword = normalizeSearchText(keyword);
        const addressQuery = /dia chi|tru so|van phong|dia diem/.test(normalizedKeyword);
        const phoneQuery = /hotline|dien thoai|sdt|phone/.test(normalizedKeyword);
        return index.pages
            .filter(page => searchMatches(page.searchableText, tokens))
            .map(page => {
                const matchingBlock = page.blocks.find(block => searchMatches(block.text, tokens));
                let relatedBlock = null;
                if (addressQuery) {
                    relatedBlock = page.blocks.find(block => /ho chi minh|address/.test(normalizeSearchText(block.text))) ||
                        page.blocks.find(block => /dia diem/.test(normalizeSearchText(block.text)));
                } else if (phoneQuery) {
                    relatedBlock = page.blocks.find(block => /hotline|dien thoai|phone/.test(normalizeSearchText(block.text)));
                }
                const block = matchingBlock || relatedBlock || { text: "Có nội dung liên quan trên trang này.", anchor: "" };
                const href = new URL(page.url.href);
                if (block?.anchor) href.hash = block.anchor;
                const normalizedTitle = normalizeSearchText(page.title);
                const score = normalizedTitle === normalizedKeyword ? 4 : matchingBlock ? 3 : 1;
                return {
                    title: page.title,
                    snippet: block?.text || "Nội dung liên quan trên trang này.",
                    href: href.href,
                    kind: "Nội dung trang",
                    score
                };
            })
            .sort((a, b) => b.score - a.score)
            .slice(0, 5);
    }

    function searchCatalogContent(catalog, tokens, keyword) {
        const categories = new Map((catalog.categories || []).map(category => [String(category.id), category.name]));
        const linkedProducts = new Map();
        (catalog.products || []).forEach(product => {
            (product.serviceIds || []).forEach(serviceId => {
                const key = String(serviceId);
                const list = linkedProducts.get(key) || [];
                list.push(product);
                linkedProducts.set(key, list);
            });
        });

        return (catalog.services || [])
            .map(service => {
                const packages = Array.isArray(service.packages) ? service.packages : [];
                const products = linkedProducts.get(String(service.id)) || [];
                const parts = [
                    service.name,
                    service.description,
                    service.tag,
                    categories.get(String(service.category_id)),
                    service.min_guests ? `${service.min_guests} khách` : "",
                    service.lead_time_hours ? `${service.lead_time_hours} giờ` : "",
                    ...packages.flatMap(item => [item.package_name, item.description]),
                    ...products.flatMap(item => [item.name, item.description, item.category])
                ].filter(Boolean).map(String);
                const searchableText = parts.join(" ");
                if (!searchMatches(searchableText, tokens)) return null;

                const normalizedKeyword = normalizeSearchText(keyword);
                const normalizedName = normalizeSearchText(service.name);
                const snippet = parts.find(part => searchMatches(part, tokens)) ||
                    parts.find(part => normalizeSearchText(part).includes(tokens[0])) ||
                    service.description ||
                    "";
                const detailUrl = new URL("pages/service-detail/index.html", document.baseURI);
                detailUrl.searchParams.set("type", "service");
                detailUrl.searchParams.set("id", service.id);

                return {
                    title: service.name,
                    snippet,
                    href: detailUrl.href,
                    kind: "Gói tiệc / dịch vụ",
                    score: normalizedName === normalizedKeyword ? 5 : normalizedName.includes(normalizedKeyword) ? 4 : 2
                };
            })
            .filter(Boolean)
            .sort((a, b) => b.score - a.score)
            .slice(0, 5);
    }

    function renderSearchResults(keyword, pageResults, catalogResults, warnings) {
        const resultSections = [];
        if (pageResults.length) {
            resultSections.push(`
                <section class="global-search-result-section" aria-label="Kết quả nội dung website">
                    <h3>Nội dung website</h3>
                    ${pageResults.map(result => `
                        <a class="global-search-result" href="${escapeSearchHtml(result.href)}">
                            <span class="global-search-result-kind">${escapeSearchHtml(result.kind)}</span>
                            <strong>${escapeSearchHtml(result.title)}</strong>
                            <span class="global-search-result-snippet">${escapeSearchHtml(result.snippet)}</span>
                        </a>
                    `).join("")}
                </section>
            `);
        }
        if (catalogResults.length) {
            resultSections.push(`
                <section class="global-search-result-section" aria-label="Kết quả gói tiệc và dịch vụ">
                    <h3>Gói tiệc và dịch vụ</h3>
                    ${catalogResults.map(result => `
                        <a class="global-search-result" href="${escapeSearchHtml(result.href)}">
                            <span class="global-search-result-kind">${escapeSearchHtml(result.kind)}</span>
                            <strong>${escapeSearchHtml(result.title)}</strong>
                            <span class="global-search-result-snippet">${escapeSearchHtml(result.snippet)}</span>
                        </a>
                    `).join("")}
                    <a class="global-search-all" href="${escapeSearchHtml(new URL(`pages/products/index.html?q=${encodeURIComponent(keyword)}`, document.baseURI).href)}">
                        Xem tất cả kết quả trong danh mục <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                    </a>
                </section>
            `);
        }
        if (!resultSections.length) {
            resultSections.push(`<p class="global-search-no-results">Không tìm thấy nội dung phù hợp với “${escapeSearchHtml(keyword)}”.</p>`);
        }
        results.innerHTML = resultSections.join("");
        results.hidden = false;

        const count = pageResults.length + catalogResults.length;
        const summary = count
            ? `Tìm thấy ${count} kết quả${warnings.length ? `; ${warnings.join(" ")}` : "."}`
            : warnings.length
                ? warnings.join(" ")
                : "Không tìm thấy nội dung phù hợp.";
        message.textContent = summary;
    }

    function closeSearch() {
        backdrop.hidden = true;
        document.body.classList.remove("global-search-open");
        trigger.setAttribute("aria-expanded", "false");
        if (returnFocus) returnFocus.focus();
        returnFocus = null;
    }

    function openSearch() {
        returnFocus = document.activeElement;
        backdrop.hidden = false;
        document.body.classList.add("global-search-open");
        trigger.setAttribute("aria-expanded", "true");
        const currentCatalog = /\/pages\/products\/index\.html$/i.test(window.location.pathname);
        input.value = currentCatalog ? new URLSearchParams(window.location.search).get("q") || "" : "";
        message.textContent = "";
        results.hidden = true;
        results.replaceChildren();
        requestAnimationFrame(() => input.focus());
    }

    trigger.addEventListener("click", openSearch);
    closeButton.addEventListener("click", closeSearch);
    backdrop.addEventListener("click", event => {
        if (event.target === backdrop) closeSearch();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !backdrop.hidden) {
            event.preventDefault();
            closeSearch();
        }
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();
        const keyword = input.value.trim();
        if (!keyword) {
            message.textContent = "Nhập từ khóa bạn muốn tìm.";
            input.focus();
            return;
        }

        try {
            const recent = JSON.parse(localStorage.getItem("tv_catalog_recent_v1") || "[]");
            const values = Array.isArray(recent) ? recent : [];
            const next = [keyword, ...values.filter(value =>
                typeof value === "string" && value.toLowerCase() !== keyword.toLowerCase()
            )].slice(0, 5);
            localStorage.setItem("tv_catalog_recent_v1", JSON.stringify(next));
        } catch {
            // Tìm kiếm vẫn tiếp tục nếu trình duyệt chặn local storage.
        }

        const tokens = normalizeSearchText(keyword).split(/\s+/).filter(Boolean);
        if (!tokens.length) {
            message.textContent = "Nhập từ khóa gồm chữ hoặc số.";
            input.focus();
            return;
        }

        submitButton.disabled = true;
        message.textContent = "Đang tìm kiếm ...";
        results.hidden = false;
        results.innerHTML = '<p class="global-search-loading">Đang tìm kiếm...</p>';

        try {
            const [pagesResult, catalogResult] = await Promise.allSettled([
                loadSiteIndex(),
                loadCatalogIndex()
            ]);
            const warnings = [];
            let pageResults = [];
            let catalogResults = [];

            if (pagesResult.status === "fulfilled") {
                pageResults = searchPageContent(pagesResult.value, tokens, keyword);
                if (pagesResult.value.failedCount) {
                    warnings.push("Một số trang nội dung chưa tải được.");
                }
            } else {
                warnings.push(pagesResult.reason.message || "Không tải được nội dung các trang.");
            }

            if (catalogResult.status === "fulfilled") {
                catalogResults = searchCatalogContent(catalogResult.value, tokens, keyword);
            } else {
                warnings.push(catalogResult.reason.message || "Không tải được dữ liệu gói tiệc.");
            }

            renderSearchResults(keyword, pageResults, catalogResults, warnings);
        } catch (error) {
            results.innerHTML = `<p class="global-search-no-results">${escapeSearchHtml(error.message || "Không thể tìm kiếm lúc này.")}</p>`;
            results.hidden = false;
            message.textContent = "Tìm kiếm không thành công. Hãy thử lại sau.";
        } finally {
            submitButton.disabled = false;
        }
    });
}