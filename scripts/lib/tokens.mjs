import { readFileSync } from "node:fs";
import path from "node:path";

// Brand tokens live once, in shared/brand-tokens.css, as unprefixed :root
// variables for portfolio pages. The chrome injected into hosted apps must
// not define unprefixed globals (an app may use --color-text itself), so the
// build derives a --pf- prefixed copy scoped to .pf-scope and prepends it to
// chrome.css. Editing brand-tokens.css updates both automatically.

function stripComments(css) {
    return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function declarations(body) {
    const tokens = [];
    for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
        tokens.push([match[1], match[2].trim()]);
    }
    return tokens;
}

export function parseRootTokens(css) {
    const block = stripComments(css).match(/:root\s*\{([^}]*)\}/);
    if (!block) throw new Error("brand-tokens.css: no :root block found");
    return declarations(block[1]);
}

// The dark-mode overrides: the :root[data-theme="dark"] block.
export function parseDarkTokens(css) {
    const block = stripComments(css).match(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/);
    if (!block) throw new Error('brand-tokens.css: no :root[data-theme="dark"] block found');
    const tokens = declarations(block[1]);
    const known = new Set(parseRootTokens(css).map(([name]) => name));
    const unknown = tokens.filter(([name]) => !known.has(name)).map(([name]) => name);
    if (unknown.length) throw new Error(`brand-tokens.css: dark mode overrides unknown tokens: ${unknown.join(", ")}`);
    return tokens;
}

// Dark mode applies when the visitor picked it (data-theme="dark" on <html>,
// set by the header's toggle), or when they haven't picked and their device
// is dark. `scope` is "" for :root itself, or a descendant selector such as
// ".pf-scope".
function renderModes({ light, dark, scope }) {
    const block = (selector, tokens, scheme, indent = "") => {
        const lines = tokens.map(([name, value]) => `${indent}  ${name}: ${value};`);
        // color-scheme makes the browser's own parts (scrollbars, form
        // controls) match; it belongs on the root only.
        if (!scope) lines.unshift(`${indent}  color-scheme: ${scheme};`);
        return `${indent}${selector} {\n${lines.join("\n")}\n${indent}}`;
    };
    const within = root => (scope ? `${root} ${scope}` : root);
    return [
        block(scope || ":root", light, "light"),
        "@media (prefers-color-scheme: dark) {",
        block(within(':root:not([data-theme="light"])'), dark, "dark", "  "),
        "}",
        block(within(':root[data-theme="dark"]'), dark, "dark")
    ].join("\n") + "\n";
}

export function prefixTokens(tokens, prefix = "pf") {
    return tokens.map(([name, value]) => [
        `--${prefix}-${name.slice(2)}`,
        value.replace(/var\(\s*--/g, `var(--${prefix}-`)
    ]);
}

export function renderScopedTokens(css, selector = ".pf-scope") {
    return renderModes({
        light: prefixTokens(parseRootTokens(css)),
        dark: prefixTokens(parseDarkTokens(css)),
        scope: selector
    });
}

// The theme (shared/theme/v<n>/theme.css) gets every brand token as an
// unprefixed :root variable above its components, so one stylesheet gives an
// application both. Applications opt into the theme, so unprefixed names are
// intended here (unlike the chrome, which apps never choose to load).
export function renderRootTokens(css) {
    return renderModes({ light: parseRootTokens(css), dark: parseDarkTokens(css), scope: "" });
}

export function buildThemeCss(sharedDir, themeFile) {
    const tokens = readFileSync(path.join(sharedDir, "brand-tokens.css"), "utf8");
    const components = readFileSync(themeFile, "utf8");
    return "/* Generated tokens: from shared/brand-tokens.css at build time. */\n"
        + renderRootTokens(tokens)
        + "\n"
        + components;
}

export function buildChromeCss(sharedDir) {
    const tokens = readFileSync(path.join(sharedDir, "brand-tokens.css"), "utf8");
    const chrome = readFileSync(path.join(sharedDir, "chrome", "chrome.css"), "utf8");
    return "/* Generated --pf- tokens: derived from shared/brand-tokens.css at build time. */\n"
        + renderScopedTokens(tokens)
        + "\n"
        + chrome;
}
