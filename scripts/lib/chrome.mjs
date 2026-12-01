// HTML templates for the portfolio chrome. All navigation comes from
// shared/nav.json; every internal URL is built from `root` (see paths.mjs).

export function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
}

// Applies the visitor's saved light/dark choice (from the header's toggle)
// before the page draws, so there's no flash of the wrong mode. Without a
// saved choice nothing is set and the device's setting decides, through
// @media (prefers-color-scheme) in the generated tokens.
export const THEME_KEY = "pf-theme";
export const THEME_SCRIPT = `<script>
(function () {
  try {
    var t = localStorage.getItem("${THEME_KEY}");
    if (t === "dark" || t === "light") document.documentElement.setAttribute("data-theme", t);
  } catch (e) {}
})();
</script>`;

export function chromeAssets(root) {
    return [
        THEME_SCRIPT,
        `<link rel="stylesheet" href="${root}shared/chrome/chrome.css">`,
        `<script src="${root}shared/chrome/chrome.js" defer></script>`
    ].join("\n");
}

export const THEME_PATH = "shared/theme/v1/theme.css";

// <head> assets for portfolio pages: the theme (tokens and shared
// components) and page-level base styles first, then the chrome.
export function pageAssets(root) {
    return [
        `<link rel="stylesheet" href="${root}${THEME_PATH}">`,
        `<link rel="stylesheet" href="${root}shared/base.css">`,
        chromeAssets(root)
    ].join("\n");
}

// The main navigation list. `current` is the active section id;
// `currentValue` is "page" on the section's own page and "true" inside a
// project that belongs to it.
function navList({ nav, root, current, currentValue }) {
    return nav.sections.map(section => {
        const attr = section.id === current ? ` aria-current="${currentValue}"` : "";
        return `<li><a class="pf-nav-link" href="${root}${section.path}"${attr}>${escapeHtml(section.label)}</a></li>`;
    }).join("\n");
}

function sectionById(nav, id) {
    return nav.sections.find(section => section.id === id);
}

// The header's logo and navigation, shared by portfolio pages and hosted
// applications so the menu is identical everywhere. `current` is the active
// section id; `currentValue` is "page" on the section's own page and "true"
// inside a project that belongs to it.
function headerInner({ nav, root, current, currentValue, menuId }) {
    const section = current ? sectionById(nav, current) : null;
    if (current && !section) throw new Error(`Unknown navigation section "${current}"`);
    // Wide-ish screens show the current section on the trigger (7.4); phones
    // show "Menu", since a long section name doesn't fit beside the wordmark.
    const buttonLabel = `<span class="pf-menu-label">${escapeHtml(section ? section.label : "Menu")}</span>`
        + `<span class="pf-menu-label-short">Menu</span>`;

    return `<div class="pf-site-header-inner">
<a class="pf-wordmark" href="${root}">${escapeHtml(nav.siteName)}</a>
<div class="pf-header-end">
<nav class="pf-menu pf-site-nav" aria-label="Main" data-pf-menu>
<button type="button" class="pf-menu-button" aria-expanded="false" aria-controls="${menuId}" data-pf-menu-button>${buttonLabel}<span class="pf-menu-caret" aria-hidden="true">▾</span></button>
<div class="pf-menu-panel" id="${menuId}" data-pf-menu-panel hidden>
<ul class="pf-menu-list">
${navList({ nav, root, current, currentValue })}
</ul>
</div>
</nav>
${THEME_TOGGLE}
</div>
</div>`;
}

// Light/dark switch: a toggle button, pressed in dark mode. Hidden until
// chrome.js wires it up, since it can't work without JavaScript. The moon
// shows in light mode and the sun in dark mode (chrome.css).
const THEME_TOGGLE = `<button type="button" class="pf-theme-toggle" aria-pressed="false" data-pf-theme-toggle hidden>`
    + `<span class="pf-sr-only">Dark mode</span>`
    + `<svg class="pf-icon-moon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`
    + `<svg class="pf-icon-sun" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
    + `</button>`;

// Inside a hosted application: the same header as the portfolio pages, with
// the project's section marked current. It's a <div>, not a <header>, so an
// app's own header rules can't reach it.
export function renderPortfolioBar({ nav, root, project }) {
    return `<!-- Portfolio bar: injected at build time from the Portfolio repository. -->
<div class="pf-scope pf-site-header pf-bar-root" data-pf-bar data-pf-isolate>
<a class="pf-skip" href="#pf-content" data-pf-skip>Skip to content</a>
${headerInner({ nav, root, current: project.section, currentValue: "true", menuId: "pf-bar-menu" })}
</div>
<div class="pf-content-anchor" id="pf-content" tabindex="-1"></div>
<!-- End portfolio bar. -->`;
}

export function renderSiteHeader({ nav, root, current }) {
    return `<header class="pf-scope pf-site-header" data-pf-isolate>
<a class="pf-skip" href="#main" data-pf-skip>Skip to content</a>
${headerInner({ nav, root, current, currentValue: "page", menuId: "pf-site-menu" })}
</header>`;
}

export function renderSiteFooter({ nav, root, year = new Date().getFullYear() }) {
    const links = nav.sections
        .map(section => `<li><a class="pf-footer-link" href="${root}${section.path}">${escapeHtml(section.label)}</a></li>`)
        .join("\n");
    const external = (url, label) => url
        ? `<li><a class="pf-footer-link" href="${escapeHtml(url)}">${label}<span aria-hidden="true"> ↗</span><span class="pf-sr-only"> (opens external site)</span></a></li>`
        : "";
    const contact = [
        external(nav.githubUrl, "GitHub"),
        external(nav.linkedinUrl, "LinkedIn"),
        nav.email ? `<li><a class="pf-footer-link" href="mailto:${escapeHtml(nav.email)}">Email</a></li>` : ""
    ].filter(Boolean).join("\n");

    return `<footer class="pf-scope pf-site-footer">
<a class="pf-wordmark" href="${root}">${escapeHtml(nav.siteName)}</a>
<ul class="pf-footer-links">
${links}
${contact}
</ul>
<p class="pf-footer-copy">© ${year} ${escapeHtml(nav.siteName)}</p>
</footer>`;
}

// 404.html is served at arbitrary depths, so relative links can't be
// precomputed. This sets <base> to the site root: "/" on the custom domain
// and locally, "/<repo>/" on a *.github.io project URL.
export const BASE_SCRIPT = `<script>
(function () {
  var seg = location.pathname.split("/")[1];
  var base = /\\.github\\.io$/.test(location.hostname) && seg ? "/" + seg + "/" : "/";
  var el = document.createElement("base");
  el.href = base;
  document.head.appendChild(el);
})();
</script>`;
