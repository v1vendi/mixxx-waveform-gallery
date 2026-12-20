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

const viewerLink = (entry) =>
    `viewer/?package=${entry.package}${entry.query ? `&${entry.query}` : "&mode=both"}`;

// A screenshot, or a note if it fails to load.
function shot(src, caption, alt, size = "wide") {
    const figure = element("figure", {class: size});
    const image = element("img", {src, alt, loading: "lazy"});
    image.addEventListener("error", () => {
        image.replaceWith(element("div", {class: "missing", text: "not captured yet"}));
    });
    figure.append(element("a", {href: src}, [image]));
    figure.append(element("figcaption", {text: caption}));
    return figure;
}

// The package's thumbnail, its viewer link and its code, loaded when opened.
function packageBlock(entry) {
    const block = element("div", {class: "package"});
    if (!entry.package) {
        block.append(element("p", {class: "nopackage", text: "No shader package yet."}));
        return block;
    }
    const thumb = element("img", {src: `thumbs/${entry.id}.png`, alt: `${entry.name} in the viewer`,
        loading: "lazy"});
    thumb.addEventListener("error", () => thumb.remove());
    block.append(element("a", {class: "thumb", href: viewerLink(entry)}, [thumb]));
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
        element("a", {href: viewerLink(entry), text: "Open in the viewer"}), " · ",
        element("a", {href: `packages/${entry.package}/manifest.json`, text: "manifest.json"}), " · ",
        element("a", {href: `packages/${entry.package}/waveform.frag`, text: "waveform.frag"}),
    ]), details);
    return block;
}

function mainCard(entry, commit) {
    const shots = entry.shots || {};
    const sources = element("p", {class: "links"}, ["Main: "]);
    entry.sources.forEach((path, i) => {
        sources.append(i ? ", " : "", element("a", {href: `${REPO}/blob/${commit}/${path}`,
            text: path.split("/").pop()}));
    });
    const figures = element("div", {class: "shots"}, [
        [shots.scroll, "Scrolling waveform"],
        [shots.highDetail, "High details"],
        [shots.overview, `Overview${entry.overview ? ` (${entry.overview})` : ""}`, "small"],
        [shots.library, "Library overview column"],
    ].filter(([src]) => src).map(([src, caption, size]) =>
            shot(src, caption, `${entry.name} in Mixxx main: ${caption}`, size)));
    return element("article", {id: entry.id, class: "card"}, [
        element("h3", {text: entry.type ? `${entry.name} (type ${entry.type})` : entry.name}),
        element("p", {text: entry.description}),
        ...(entry.note ? [element("p", {class: "note", text: entry.note})] : []),
        figures, sources, packageBlock(entry),
    ]);
}

function proposedCard(entry) {
    const links = element("ul", {class: "links"},
            entry.links.map((link) => element("li", {}, [
                element("a", {href: link.url, text: link.label})])));
    return element("article", {id: entry.id, class: "card"}, [
        element("h3", {text: entry.name}),
        element("p", {text: entry.description}),
        links, packageBlock(entry),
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
