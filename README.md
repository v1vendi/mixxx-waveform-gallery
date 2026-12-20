# Mixxx waveform gallery

A static page of [Mixxx](https://mixxx.org)'s waveforms: the ones in Mixxx's
main branch, as screenshots of Mixxx itself, and the looks proposed in issues
and pull requests, each with the GLSL shader that draws it as a waveform shader
package (mixxxdj/proposals#22). Every package runs live in the bundled WebGL 2
viewer on a synthetic track. The site needs no backend: GitHub Pages serves it
as is.

Not an official Mixxx page.

## Layout

| Path | What |
| --- | --- |
| `index.html`, `gallery.js`, `gallery.css` | The gallery page |
| `data/catalog.json` | Its entries: main waveform types and proposed looks, with links |
| `viewer/` | The waveform shader viewer; `?package=<name>` and query settings select a look |
| `packages/` | The shader packages and SDK, copied from the Mixxx branch |
| `shots/main/` | Screenshots of Mixxx main (commit in `catalog.json`) |
| `thumbs/` | Viewer renders of each entry with a package |
| `skin/`, `fonts/` | LateNight images and Open Sans, used by the viewer |

## Updating

Copy the viewer and packages from a Mixxx checkout with the shader branch and a
viewer checkout:

```bash
python3 tools/sync.py --mixxx <mixxx checkout> --viewer <viewer checkout>
```

Screenshots of Mixxx main (macOS, a built Mixxx; generates its own test tracks
with ffmpeg):

```bash
tools/main-shots/shots.sh <built mixxx checkout> <work folder>
```

Thumbnails: serve the site with `tools/capture_server.py`, which also accepts
PNG uploads to `thumbs/` and `shots/`, and render each entry's viewer link into
`thumbs/<id>.png` from the browser console (call the viewer's `frame()` before
`canvas.toBlob()`, then `PUT` the blob).

Preview locally with any static server, e.g. `python3 -m http.server`.

## License

GPL-2.0-or-later, as Mixxx: the shaders, viewer, skin images and screenshots come
from or show Mixxx. Open Sans is under the license in `fonts/`.
