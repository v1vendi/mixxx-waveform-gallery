#!/usr/bin/env python3
"""Copies the waveform shader viewer, the shader packages and the skin assets
it needs from Mixxx checkouts into this static site.

    python3 tools/sync.py --mixxx <checkout with res/waveforms> \
        --viewer <checkout with tools/waveform_shader_viewer>

The viewer's absolute paths (served by its serve.py) become relative ones, so
the site works from any directory, e.g. a GitHub Pages project site.
"""

import argparse
import json
import shutil
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
SKIN_FILES = [
    "buttons/btn_embedded_library.svg",
    "buttons/btn_embedded_library_active.svg",
    "buttons/btn__fx_selector_down.svg",
    "buttons/btn__lib_checkbox.svg",
    "buttons/btn__menu_checkbox_checked.svg",
    "sliders/knob_crossfader.svg",
]
FONT_FILES = [
    "OpenSans-Regular.ttf",
    "OpenSans-Semibold.ttf",
    "OpenSans-Bold.ttf",
    "OpenSans.LICENSE.txt",
]
SDK_FILES = ["prelude.glsl", "main.glsl", "vulkan.glsl"]
VIEWER_REPLACEMENTS = {
    "style.css": [
        ("url(/skin/", "url(../skin/"),
        ("url(/fonts/", "url(../fonts/"),
        ("are served by serve.py from", "are copied by the gallery's tools/sync.py from"),
    ],
    "viewer.js": [
        ('const PACKAGE_DIR = "res/waveforms/";', 'const PACKAGE_DIR = "../packages/";'),
        ("// Served by serve.py from the Mixxx checkout given by its --mixxx option.",
         "// Copied into the gallery by its tools/sync.py."),
        ('"python3 tools/waveform_shader_viewer/serve.py --mixxx <checkout>."',
         '"an HTTP server, e.g. python3 -m http.server."'),
    ],
}


def copy(source: Path, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)


def sync_viewer(viewer: Path) -> None:
    source = viewer / "tools" / "waveform_shader_viewer"
    for name in ["index.html", "style.css", "viewer.js"]:
        text = (source / name).read_text()
        for old, new in VIEWER_REPLACEMENTS.get(name, []):
            if old not in text:
                raise SystemExit(f"{name}: '{old}' not found")
            text = text.replace(old, new)
        target = SITE / "viewer" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text)


def sync_packages(mixxx: Path) -> list:
    source = mixxx / "res" / "waveforms"
    target = SITE / "packages"
    if target.exists():
        shutil.rmtree(target)
    names = []
    for package in sorted(source.iterdir()):
        files = [package / "manifest.json", package / "waveform.frag"]
        if all(f.is_file() for f in files):
            for f in files:
                copy(f, target / package.name / f.name)
            names.append(package.name)
    for name in SDK_FILES:
        copy(source / "sdk" / name, target / "sdk" / name)
    copy(source / "README.md", target / "README.md")
    (target / "index.json").write_text(json.dumps(names) + "\n")
    return names


def sync_assets(mixxx: Path) -> None:
    skin = mixxx / "res" / "skins" / "LateNight" / "palemoon"
    for name in SKIN_FILES:
        copy(skin / name, SITE / "skin" / name)
    for name in FONT_FILES:
        copy(mixxx / "res" / "fonts" / name, SITE / "fonts" / name)
    copy(mixxx / "LICENSE", SITE / "LICENSE")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mixxx", type=Path, required=True)
    parser.add_argument("--viewer", type=Path, required=True)
    args = parser.parse_args()
    sync_viewer(args.viewer)
    names = sync_packages(args.mixxx)
    sync_assets(args.mixxx)
    print("packages:", " ".join(names))


if __name__ == "__main__":
    main()
