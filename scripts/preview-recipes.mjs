// How to record each project's card preview (npm run previews).
//
// For each project id in projects.json:
//   viewport   browser size, in CSS pixels. BRAND_GUIDELINES 7.9 suggests
//              1440×900; use another size when it frames the app better
//   prepare    sets the app up before recording starts
//   frame      CSS selector of the element to film; the clip is a 16:10
//              crop centred on it (anchor "top" keeps its top edge instead)
//   start      starts the motion; recording begins just before it runs
//   done       optional JS expression that is true once the motion has
//              finished; recording stops `hold` seconds after it, or at
//              `maxSeconds`, whichever comes first
//   length     optional: hold on the result until the clip is this long,
//              so the cards' clips match
//   seconds    fixed length when there is no `done` (prepare may set it)
//   poster     when to take the still image: "end", or seconds after the
//              start. It shows before playback and with reduced motion
//   alt        what the preview shows, for screen readers (BRAND_GUIDELINES 7.9)
//
// Each recipe drives the real app through its own controls, so previews
// show the app exactly as it is. Re-record after a visual change to an app.
//
// Clips loop by cutting straight back to their first frame (no fade), so
// film one complete action: the start state, the motion, a short hold on
// the result.
//
// The apps run at one of their slower speeds and every clip lasts about
// CLIP_SECONDS, so the cards move calmly, and in step, rather than
// grabbing attention when the page opens.
const CLIP_SECONDS = 22;

export default {
    "pathfinding-visualizer": {
        alt: "Pathfinding Visualizer: A* searches generated terrain and draws the shortest path",
        // At this width the grid is close to 16:10, so the clip shows nearly
        // all of it, start to end (at 1440 it is much wider than 16:10).
        viewport: [1100, 930],
        async prepare(page) {
            await page.waitFor(`document.getElementById("gridCanvas")?.width > 0`);
            await page.click("#generate-map-btn");
            // 3×, between the menu's 2× (about 28 s for A*) and 4× (about
            // 12 s). The app reads the menu's value as a number, so add the
            // option just for the recording.
            await page.eval(`document.getElementById("playback-speed").add(new Option("3x", "3"))`);
            await page.select("#playback-speed", "3");
            // Generating animates the terrain for about 2 seconds, and the
            // app ignores algorithm clicks until it has finished.
            await page.wait(3000);
        },
        frame: "#gridCanvas",
        start: page => page.click('.algorithm-btn[data-algorithm="astar"]'),
        done: `(() => { const s = document.getElementById("playback-slider"); return Number(s.max) > 0 && Number(s.value) >= Number(s.max); })()`,
        hold: 1.2,
        length: CLIP_SECONDS,
        maxSeconds: 30,
        poster: "end"
    },

    "genetic-snake": {
        alt: "Genetic Snake: an evolved neural network steers the snake until it fills the board, with its vision rays and network activity",
        viewport: [1440, 900],
        // One whole run, first move to win, so the loop simply restarts it:
        // generation 100 clears the 5×5 board in 174 moves.
        generation: 100,
        speed: 1, // one of the player's speed options (1, 3, 10, 20, 50); rays show below 10
        async prepare(page) {
            await page.waitFor(`document.getElementById("featured-generation")?.options.length > 0`);
            // Film just the board and the network: hide the sticky header,
            // which would cover the player, and the caption and controls.
            await page.addStyle(".site-header, .featured-meta, .featured-controls { display: none !important; }");
            await page.eval(`document.getElementById("featured").scrollIntoView({ block: "start", behavior: "instant" })`);
            // Pause, then load the run: it waits on its first frame until
            // start() presses play. (The controls are hidden, so press the
            // button directly rather than with the mouse.)
            await page.eval(`document.getElementById("featured-play").click()`);
            await page.select("#featured-speed", String(this.speed));
            await page.select("#featured-generation", String(this.generation));
            await page.wait(2000);
            // Record the run at this speed, holding on the win for at least
            // a second and until the clip is CLIP_SECONDS long.
            const run = await page.eval(`fetch("data/manifest.json").then(r => r.json()).then(m =>
                [...m.grid_generations, ...m.featured_generations].find(e => e.generation === ${this.generation}))`);
            this.seconds = Math.max(run.frame_count / (run.ticks_per_second * this.speed) + 1, CLIP_SECONDS);
        },
        frame: ".featured-demo",
        anchor: "top",
        start: page => page.eval(`document.getElementById("featured-play").click()`),
        // Mid-run, with a long snake (the run lasts about 17.4 s at 1×).
        poster: 12
    },

    "sorting-visualizer": {
        alt: "Sorting Visualizer: heap sort puts a 25 by 25 grid of colors in order by hue, building the sorted rows up from the bottom",
        // Tall enough for the grid to reach its full 640px.
        viewport: [1440, 1000],
        cols: 25,
        async prepare(page) {
            await page.waitFor(`document.querySelectorAll(".algo-picker__option").length > 0`);
            // Speed first: in Tutorial speed the app locks the grid to 5×5.
            // "Medium" (preset 3) plays a whole sort in about 20 s.
            await page.select("#speed-preset", "3");
            await page.eval(`(() => {
                const cols = document.getElementById("grid-cols");
                cols.value = "${this.cols}";
                cols.dispatchEvent(new Event("input", { bubbles: true }));
            })()`);
            await page.wait(300);
            await page.eval(`document.querySelector('.algo-picker__option[data-value="heap"]').click()`);
            // Hue numbers off: at this size they are noise.
            await page.eval(`(() => {
                const values = document.getElementById("show-hue");
                if (values.checked) values.click();
            })()`);
            await page.wait(500);
            // Film the whole square grid, centred in a 16:10 box with room
            // either side, so no rows are cropped (heap sort fills the
            // sorted rows from the bottom up). The box is an invisible
            // element, because the recorder films one element. (The heap
            // tree panel only shows in Tutorial speed.)
            await page.eval(`(() => {
                const r = document.querySelector(".canvas-container").getBoundingClientRect();
                const pad = 16;
                const height = r.height + 2 * pad;
                const width = height * 16 / 10;
                const box = document.createElement("div");
                box.id = "pf-preview-frame";
                Object.assign(box.style, {
                    position: "absolute", pointerEvents: "none",
                    left: (r.left + r.width / 2 - width / 2 + scrollX) + "px",
                    top: (r.top - pad + scrollY) + "px",
                    width: width + "px",
                    height: height + "px"
                });
                document.body.append(box);
            })()`);
        },
        frame: "#pf-preview-frame",
        start: page => page.click("#play-toggle"),
        done: `document.getElementById("status").textContent.startsWith("Sorted")`,
        hold: 1.2,
        length: CLIP_SECONDS,
        maxSeconds: 30,
        // Partway through: the heap above, the sorted rainbow growing from
        // the bottom.
        poster: 12
    },

    "frequensee": {
        alt: "FrequenSee: a pink-noise sweep from 20 Hz to 20 kHz moves across the RTA spectrum while the spectrogram fills in below",
        // Tall enough for the spectrum and the spectrogram (together about
        // 740px, starting about 480px down) to fit on screen.
        viewport: [1440, 1300],
        async prepare(page) {
            await page.waitFor(`document.getElementById("meta")?.textContent.includes("test_pink_sweep.wav")`);
            await page.select("#view-select", "rta");
            await page.wait(800);
            // The sample is 10 s and plays at its own speed (Web Audio has no
            // slower option), so play it twice: when the first sweep ends,
            // seek back to the start and press play again, as a visitor would.
            await page.eval(`(() => {
                const button = document.getElementById("play-btn");
                const time = document.getElementById("playback-time");
                const seek = document.getElementById("seek-slider");
                window.pfSweeps = 0;
                new MutationObserver(() => {
                    if (button.getAttribute("aria-label") !== "Play" || !time.textContent.startsWith("0:10")) return;
                    window.pfSweeps++;
                    if (window.pfSweeps === 1) {
                        seek.value = "0";
                        seek.dispatchEvent(new Event("input", { bubbles: true }));
                        seek.dispatchEvent(new Event("change", { bubbles: true }));
                        button.click();
                    }
                }).observe(button, { attributes: true, attributeFilter: ["aria-label"] });
            })()`);
            // Film the spectrum and the spectrogram together, centred in a
            // 16:10 box (the pair is taller than 16:10).
            await page.eval(`(() => {
                const r = document.getElementById("rta-stack").getBoundingClientRect();
                const pad = 12;
                const height = r.height + 2 * pad;
                const width = height * 16 / 10;
                const box = document.createElement("div");
                box.id = "pf-preview-frame";
                Object.assign(box.style, {
                    position: "absolute", pointerEvents: "none",
                    left: (r.left + r.width / 2 - width / 2 + scrollX) + "px",
                    top: (r.top - pad + scrollY) + "px",
                    width: width + "px", height: height + "px"
                });
                document.body.append(box);
            })()`);
        },
        frame: "#pf-preview-frame",
        start: page => page.click("#play-btn"),
        done: `window.pfSweeps >= 2`,
        hold: 1.2,
        length: CLIP_SECONDS,
        maxSeconds: 30,
        // Mid-sweep: the peak partway across the spectrum.
        poster: 5
    }
};
