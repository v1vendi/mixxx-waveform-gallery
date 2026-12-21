"use strict";

const REPO = "https://github.com/mixxxdj/mixxx";

const element = (tag, attributes = {}, children = []) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
        if (key === "text") {
            node.textContent = value;
        } else {
            node.setAttribute(key, value);
        }
    }
    node.append(...children);
    return node;
};

// The test tracks of the Mixxx screenshots; the first is in deck 1.
const AUDIO = ["Kick Theory - Warehouse Tool", "Hat Trick - Open Air",
    "Low End Society - Deep Pressure", "Pad Lab - Slow Motion"]
    .map((name) => `../audio/${name}.m4a`).join(",");

// The viewer with the entry's settings, on the synthetic track or, with
// sameTrack, on the screenshots' test track at their position and zoom.
function viewerLink(entry, sameTrack) {
    const query = new URLSearchParams(entry.query || "mode=both");
    query.set("package", entry.package);
    if (!sameTrack) {
        query.delete("audio");
        query.delete("stems");
    } else {
        query.set("bpm", "128");
        if (!query.has("position")) {
            query.set("position", "0.29847");
        }
        query.set("zoom", "0.585");
        if (!query.has("audio")) {
            query.set("audio", AUDIO);
        }
        query.set("analysis", "../audio/mixxx");
    }
    return `viewer/?${query}`.replaceAll("%2C", ",").replaceAll("%2F", "/");
}

// An image, or a note if there is none or it fails to load.
function picture(src, alt, missing) {
    if (!src) {
        return element("div", {class: "missing", text: missing});
    }
    const image = element("img", {src, alt, loading: "lazy"});
    image.addEventListener("error", () => {
        image.replaceWith(element("div", {class: "missing", text: "not captured yet"}));
    });
    return element("a", {href: src}, [image]);
}

// One view of a look: Mixxx main's screenshot above the package's render of
// the same track, or only the render for a proposed look.
function view(entry, name, caption, size, mainSrc) {
    const rows = [];
    if (entry.shots) {
        rows.push(element("div", {class: "row"}, [
            element("span", {class: "tag", text: "Mixxx main"}),
            picture(mainSrc, `${entry.name}, ${caption}, in Mixxx main`,
                entry.note ? "not captured" : "not in Mixxx main")]));
    }
    // Overviews use the overview type's package, e.g. RGB for stems.
    const other = (name === "overview" || name === "library") && entry.overviewPackage;
    if (entry.package) {
        rows.push(element("div", {class: "row"}, [
            element("span", {class: "tag package", text: other ? `Package: ${other}` : "Shader package"}),
            picture(`thumbs/${entry.id}-${name}.png`,
                `${entry.name}, ${caption}, drawn by the ${other || "type's"} shader package`)]));
    }
    return element("figure", {class: size}, [element("figcaption", {text: caption}), ...rows]);
}

function views(entry) {
    const shots = entry.shots || {};
    const list = [view(entry, "scroll", "Scrolling waveform, deck 1", "wide", shots.scroll)];
    if (shots.highDetail) {
        list.push(view(entry, "highdetail", "High details, deck 1", "wide", shots.highDetail));
    }
    list.push(view(entry, "overview", `Deck overview${entry.overview ? ` (${entry.overview})` : ""}`,
        "overview", shots.overview));
    list.push(view(entry, "library", "Library overview column", "library", shots.library));
    return element("div", {class: "shots"}, list);
}

function packageBlock(entry) {
    const block = element("div", {class: "package"});
    if (!entry.package) {
        block.append(element("p", {class: "nopackage", text: "No shader package yet."}));
        return block;
    }
    const code = element("pre");
    const details = element("details", {}, [
        element("summary", {text: `Shader: packages/${entry.package}/waveform.frag`}), code]);
    details.addEventListener("toggle", async () => {
        if (!details.open || code.textContent) {
            return;
        }
        try {
            const [manifest, frag] = await Promise.all(["manifest.json", "waveform.frag"].map(
                    (file) => fetch(`packages/${entry.package}/${file}`).then((r) => {
                        if (!r.ok) {
                            throw new Error(`${file}: HTTP ${r.status}`);
                        }
                        return r.text();
                    })));
            code.textContent = `// manifest.json\n${manifest}\n// waveform.frag\n${frag}`;
        } catch (error) {
            code.textContent = `Cannot load the package: ${error.message}`;
        }
    });
    block.append(element("p", {class: "actions"}, [
        element("a", {href: viewerLink(entry, true), text: "Open in the viewer (this track)"}), " · ",
        element("a", {href: viewerLink(entry, false), text: "synthetic track"}), " · ",
        element("a", {href: `packages/${entry.package}/manifest.json`, text: "manifest.json"}), " · ",
        element("a", {href: `packages/${entry.package}/waveform.frag`, text: "waveform.frag"}),
    ]), details);
    return block;
}

function mainCard(entry, commit) {
    const sources = element("p", {class: "links"}, ["Main: "]);
    entry.sources.forEach((path, i) => {
        sources.append(i ? ", " : "", element("a", {href: `${REPO}/blob/${commit}/${path}`,
            text: path.split("/").pop()}));
    });
    return element("article", {id: entry.id, class: "card"}, [
        element("h3", {text: entry.type ? `${entry.name} (type ${entry.type})` : entry.name}),
        element("p", {text: entry.description}),
        ...(entry.note ? [element("p", {class: "note", text: entry.note})] : []),
        views(entry),
        ...(entry.difference ? [element("p", {class: "note", text: entry.difference})] : []),
        sources,
        ...(entry.stemFile ? [element("p", {class: "links"}, ["The test track as a stem file, as loaded here: ",
            element("a", {href: entry.stemFile, text: entry.stemFile.split("/").pop()}),
            " (4 stems: drums, bass, pads, lead; generated, free to use)"])] : []),
        packageBlock(entry),
    ]);
}

function proposedCard(entry) {
    const links = element("ul", {class: "links"},
            entry.links.map((link) => element("li", {}, [
                element("a", {href: link.url, text: link.label})])));
    return element("article", {id: entry.id, class: "card"}, [
        element("h3", {text: entry.name}),
        element("p", {text: entry.description}),
        links, ...(entry.package ? [views(entry)] : []), packageBlock(entry),
    ]);
}

async function start() {
    const catalog = await fetch("data/catalog.json").then((r) => r.json());
    document.getElementById("mainCommit").href = `${REPO}/tree/${catalog.mainCommit}`;
    document.getElementById("mainCommit").textContent = `main (${catalog.mainCommit})`;
    document.getElementById("mainCards").append(
            ...catalog.main.map((entry) => mainCard(entry, catalog.mainCommit)));
    document.getElementById("proposedCards").append(...catalog.proposed.map(proposedCard));
    if (location.hash) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
}

start();
