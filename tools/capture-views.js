// Renders each catalog entry's package views into thumbs/<id>-<view>.png, at
// the pixel sizes of the Mixxx screenshots: serve the site with
// tools/capture_server.py, open it and run in the console
//   await (await import("/tools/capture-views.js")).captureAll()
// or captureAll(["rgb", "hsv"], ["overview"]) for some entries and views.

const AUDIO = ["Kick Theory - Warehouse Tool", "Hat Trick - Open Air",
    "Low End Society - Deep Pressure", "Pad Lab - Slow Motion"]
    .map((name) => `../audio/${encodeURIComponent(name)}.m4a`).join(",");
// Drawn from Mixxx's own analysis of the tracks (tools/main-shots), so that
// the images differ from the screenshots only in how they are drawn.
const BASE = `bpm=128&paused=1&position=0.2984587&dpr=2&audio=${AUDIO}&analysis=../audio/mixxx`;
// Deck 1's waveform is 1119x55 logical px in the screenshots (default zoom 3:
// 1.5 visual frames per device px), its overview 219x61, the library's
// overview column 420 wide.
const VIEWS = {
    scroll: {query: "mode=scroll&decks=1&height=55&zoom=0.585", width: 1119},
    highdetail: {query: "mode=scroll&decks=1&height=55&zoom=0.585&highDetail=1", width: 1119},
    overview: {query: "mode=overview&decks=1&height=122", width: 219},
    library: {query: "mode=library", width: 900, library: true},
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// options.target: where to put the images, thumbs by default.
export async function captureOne(entry, name, options = {}) {
    const view = VIEWS[name];
    const extra = new URLSearchParams(entry.query || "");
    extra.delete("mode");
    if (name === "overview" || name === "library") {
        extra.delete("decks");
    }
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;left:0;top:0;width:1500px;height:900px;z-index:99";
    // The entry's own settings win, e.g. another audio list.
    // Overviews use the overview type's package, e.g. RGB for stems.
    const overview = name === "overview" || name === "library";
    const pkg = overview && entry.overviewPackage || entry.package;
    const params = new URLSearchParams(`package=${pkg}&${view.query}&${BASE}`);
    for (const [key, value] of extra) {
        params.set(key, value);
    }
    iframe.src = `/viewer/?${params}`;
    document.body.append(iframe);
    await new Promise((resolve) => { iframe.onload = resolve; });
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const mode = new URLSearchParams(view.query).get("mode");
    const ready = () => {
        const status = doc.getElementById("status").textContent;
        return status.startsWith("Package") && status.includes(".m4a") &&
            doc.getElementById("mode").value === mode;
    };
    for (let i = 0; i < 300 && !ready(); i++) {
        await sleep(200);
    }
    try {
        if (!ready()) {
            return "timeout";
        }
        if (pkg === "stems") {
            const stems = doc.getElementById("stemLayer");
            stems.checked = true;
            stems.dispatchEvent(new Event("change"));
        }
        const canvas = doc.getElementById("canvas");
        canvas.parentElement.style.width = `${view.width}px`;
        canvas.parentElement.style.flex = "none";
        // No padding: the canvas exactly view.width wide.
        canvas.parentElement.style.padding = "0";
        doc.getElementById("library").style.inset = "0 auto auto 0";
        if (view.library) {
            const style = doc.createElement("style");
            // The overview column as wide as in the screenshots, 420 px.
            style.textContent = "#library { width: auto; } " +
                "#library td:last-child { width: 420px; min-width: 420px; max-width: 420px; padding: 0; }";
            doc.head.append(style);
        }
        await sleep(400);
        win.frame(win.performance.now());
        win.frame(win.performance.now());
        let blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
        if (view.library) {
            const cells = doc.getElementById("library").rows[0].cells;
            const cell = cells[cells.length - 1];
            const image = await createImageBitmap(blob);
            const column = new OffscreenCanvas(cell.offsetWidth * 2, canvas.height);
            column.getContext("2d").drawImage(image, -cell.offsetLeft * 2, 0);
            blob = await column.convertToBlob({type: "image/png"});
        }
        const response = await fetch(`/${options.target || "thumbs"}/${entry.id}-${name}.png`, {method: "PUT", body: blob});
        const errors = doc.getElementById("errors").textContent;
        return response.status === 204 && !errors ? "ok" : errors || response.status;
    } finally {
        iframe.remove();
    }
}

export async function captureAll(ids, only, options) {
    const catalog = await fetch("/data/catalog.json", {cache: "reload"}).then((r) => r.json());
    const result = {};
    for (const entry of [...catalog.main, ...catalog.proposed]) {
        if (!entry.package || (ids && !ids.includes(entry.id))) {
            continue;
        }
        const names = ["scroll", "overview", "library"];
        if (entry.shots && entry.shots.highDetail) {
            names.splice(1, 0, "highdetail");
        }
        const done = [];
        for (const name of names) {
            if (!only || only.includes(name)) {
                done.push(await captureOne(entry, name, options));
            }
        }
        result[entry.id] = done.every((r) => r === "ok") ? "ok" : done.join(",");
    }
    return result;
}
