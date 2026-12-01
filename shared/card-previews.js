/* Card previews: the short silent loops at the top of project cards
   (BRAND_GUIDELINES 7.9). PORTFOLIO PAGES ONLY.

   Markup (see site/softwareengineering/index.html):
     <div class="card-media" data-card-preview data-label="Pathfinding Visualizer preview">
       <video muted loop playsinline preload="none" poster="...">...</video>
       <button type="button" class="card-media-toggle" hidden></button>
     </div>

   Behaviour:
   - plays only while at least half the preview is on screen, and stops when
     it scrolls away or the tab is hidden;
   - never starts by itself when the visitor prefers reduced motion: the
     poster shows, and the button can still play it;
   - the button pauses and resumes it (WCAG 2.2.2), and a pause sticks until
     the visitor presses play again;
   - without JavaScript the poster image shows and nothing moves.

   Light and dark mode: a card can name dark-mode versions of its files,
   data-poster-dark on the <video>, data-src-dark on each <source> and on a
   thumbnail <img>. They're swapped in while the site is dark (the device
   setting, or the header's toggle: data-theme on <html>), and back again. */

(() => {
    "use strict";

    const deviceDark = window.matchMedia("(prefers-color-scheme: dark)");
    const isDark = () => {
        const chosen = document.documentElement.getAttribute("data-theme");
        return chosen ? chosen === "dark" : deviceDark.matches;
    };

    // Points `attr` at the light or dark file; returns true if it changed.
    function pick(el, attr, darkKey, lightKey) {
        if (!el.dataset[darkKey]) return false;
        if (!el.dataset[lightKey]) el.dataset[lightKey] = el.getAttribute(attr) || "";
        const want = isDark() ? el.dataset[darkKey] : el.dataset[lightKey];
        if (el.getAttribute(attr) === want) return false;
        el.setAttribute(attr, want);
        return true;
    }

    // Thumbnails (and previews, below) follow the mode.
    const thumbnails = [...document.querySelectorAll(".card-media img[data-src-dark]")];
    const applyThumbnails = () => thumbnails.forEach(img => pick(img, "src", "srcDark", "srcLight"));
    applyThumbnails();

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const previews = [...document.querySelectorAll("[data-card-preview]")].map(root => ({
        root,
        video: root.querySelector("video"),
        button: root.querySelector(".card-media-toggle"),
        label: root.dataset.label || "preview",
        visible: false,
        userPaused: reducedMotion.matches
    })).filter(preview => preview.video && preview.button);

    // Swaps a preview's poster and video files for the current mode. A
    // reload stops the video, so sync() restarts it if it should be playing.
    function applyMode(preview) {
        const { video } = preview;
        const posterChanged = pick(video, "poster", "posterDark", "posterLight");
        const sources = [...video.querySelectorAll("source")].map(source => pick(source, "src", "srcDark", "srcLight"));
        if (sources.some(Boolean)) video.load();
        return posterChanged || sources.some(Boolean);
    }

    const modeChanged = () => {
        applyThumbnails();
        for (const preview of previews) {
            if (applyMode(preview)) sync(preview);
        }
    };
    deviceDark.addEventListener("change", modeChanged);
    new MutationObserver(modeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    if (previews.length === 0) return;
    previews.forEach(applyMode);

    function render(preview) {
        const playing = !preview.video.paused;
        preview.button.dataset.state = playing ? "playing" : "paused";
        preview.button.setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${preview.label}`);
    }

    function sync(preview) {
        const shouldPlay = preview.visible && !preview.userPaused && !document.hidden;
        if (shouldPlay && preview.video.paused) {
            preview.video.play().catch(() => {
                // Autoplay refused (for example in a power-saving mode):
                // leave the poster showing and the button on "Play".
                render(preview);
            });
        } else if (!shouldPlay && !preview.video.paused) {
            preview.video.pause();
        }
    }

    for (const preview of previews) {
        preview.video.muted = true;
        preview.button.hidden = false;
        preview.video.addEventListener("play", () => render(preview));
        preview.video.addEventListener("pause", () => render(preview));
        preview.button.addEventListener("click", event => {
            // The card is a stretched link; this button must not follow it.
            event.preventDefault();
            event.stopPropagation();
            preview.userPaused = !preview.video.paused;
            if (preview.userPaused) preview.video.pause();
            else {
                preview.visible = true;
                sync(preview);
            }
        });
        render(preview);
    }

    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            const preview = previews.find(p => p.root === entry.target);
            if (!preview) continue;
            preview.visible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
            sync(preview);
        }
    }, { threshold: [0, 0.5] });
    previews.forEach(preview => observer.observe(preview.root));

    document.addEventListener("visibilitychange", () => previews.forEach(sync));

    // Turning on "reduce motion" while the page is open stops everything.
    reducedMotion.addEventListener("change", () => {
        if (!reducedMotion.matches) return;
        for (const preview of previews) {
            preview.userPaused = true;
            sync(preview);
        }
    });
})();
