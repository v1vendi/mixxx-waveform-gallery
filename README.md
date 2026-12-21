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
| `shots/main/` | Screenshots of Mixxx main (commit in `catalog.json`): deck 1's waveform, its overview, the library's overview column |
| `thumbs/` | Each package's render of the same views, drawn from Mixxx's analysis: `<id>-{scroll,highdetail,overview,library}.png` |
| `audio/` | The generated test tracks of the screenshots, for the viewer (`?audio=`) |
| `audio/mixxx/` | Mixxx main's analysis of the test tracks (peaks, overview summary, stems, ReplayGain), for the viewer (`?analysis=`) |
| `audio/*.stem.mp4`, `audio/stems/` | A stem file (NI Stems, 4 stems) of the first test track, and its stems for the viewer (`?stems=`) |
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

The stem file: `tools/stems/make_stems.sh <work folder>`. For its screenshot,
add it to the screenshots' music folder and load it in deck 1 with
`tools/main-shots/mixxx_run.py`. Crop it as `shots.sh` does, then export
Mixxx's analysis again with `tools/main-shots/export_analysis.py <work
folder>/profile audio/mixxx` (`shots.sh` runs it too; `CROP_ONLY=1` only crops
the full screenshots of an earlier run again).

Package renders, at the screenshots' pixel sizes, on the same test track and
from Mixxx's own analysis of it (`audio/mixxx/`), so that they differ from the
screenshots only in drawing (main's markers and beat grid, anti-aliasing):
serve the site with `tools/capture_server.py` (it also accepts PNG uploads to
`thumbs/` and `shots/`), open it and run in the browser console
`await (await import("/tools/capture-views.js")).captureAll()`
(or `captureAll(["rgb"], ["overview"])` for some entries and views).

Preview locally with any static server, e.g. `python3 -m http.server`.

## License

GPL-2.0-or-later, as Mixxx: the shaders, viewer, skin images and screenshots come
from or show Mixxx. Open Sans is under the license in `fonts/`.
