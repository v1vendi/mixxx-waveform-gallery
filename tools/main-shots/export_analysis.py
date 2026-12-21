#!/usr/bin/env python3
"""Exports Mixxx's waveform analysis of the screenshot tracks for the viewer
(?analysis=): per track <out>/<title>.bands, uint8 low, mid, high, all per
channel and visual frame (441 per second), and for stem tracks <title>.stems,
uint8 peaks of the 4 stems in the same layout, <title>.summary, the overview
data in the .bands layout (about 1920 frames), and <title>.json with the
ReplayGain ratio Mixxx finds on loading the track (-18 LUFS over the
integrated loudness, measured here with ffmpeg's EBU R 128 filter; Mixxx
does not store it before the track is unloaded).

    export_analysis.py <mixxx profile> <out folder>
"""
import json
import os
import re
import sqlite3
import subprocess
import sys
import zlib


def varint(b, i):
    r = s = 0
    while True:
        c = b[i]
        i += 1
        r |= (c & 0x7F) << s
        s += 7
        if c < 128:
            return r, i


def fields(b):
    i = 0
    while i < len(b):
        k, i = varint(b, i)
        n, w = k >> 3, k & 7
        if w == 0:
            v, i = varint(b, i)
        elif w == 1:
            v, i = b[i:i + 8], i + 8
        elif w == 2:
            length, i = varint(b, i)
            v, i = b[i:i + length], i + length
        elif w == 5:
            v, i = b[i:i + 4], i + 4
        else:
            raise SystemExit(f"wire type {w}")
        yield n, w, v


def values(signal):
    out = []
    for n, w, v in fields(signal):
        if n == 1 and w == 2:
            j = 0
            while j < len(v):
                x, j = varint(v, j)
                out.append(x)
        elif n == 1:
            out.append(v)
    return out


# ReplayGain that Mixxx finds and ffmpeg does not: Mixxx main's analysis of
# the stem file (its on-the-fly mix of the stems) gives +2.91 dB, read from a
# debug build (total_gain); ffmpeg finds +1.4 dB for the mix and the stems.
MIXXX_REPLAY_GAIN = {"Kick Theory - Warehouse Tool (Stems)": 1.398}


def replay_gain(path):
    # The first audio stream: the mix of a stem file, as Mixxx mixes its stems.
    log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-map", "0:a:0",
                          "-af", "ebur128", "-f", "null", "-"],
                         capture_output=True, text=True, check=True).stderr
    lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", log)[-1])
    return 10 ** ((-18 - lufs) / 20)


def main():
    profile, out = sys.argv[1:]
    os.makedirs(out, exist_ok=True)
    db = sqlite3.connect(f"{profile}/mixxxdb.sqlite")
    rows = db.execute(
        "select a.id, a.type, l.artist, l.title, t.location from track_analysis a"
        " join library l on l.id = a.track_id join track_locations t on t.id = l.location"
        " where a.type in (1, 2)")
    for analysis, kind, artist, title, location in rows:
        # The data is a qCompress()ed protobuf: 4 bytes of size, then zlib.
        data = zlib.decompress(open(f"{profile}/analysis/{analysis}", "rb").read()[4:])
        signals = {}
        stems = []
        for n, _, v in fields(data):
            if n == 3:
                signals["all"] = values(v)
            elif n == 4:
                for m, _, s in fields(v):
                    if m in (1, 2, 3):
                        signals[("low", "mid", "high")[m - 1]] = values(s)
            elif n == 5:
                stems.append(values(v))
        count = len(signals["all"])
        bands = bytearray(count * 4)
        for b, name in enumerate(("low", "mid", "high", "all")):
            bands[b::4] = bytes(signals[name])
        name = f"{artist} - {title}"
        # Type 2 is the summary that the overviews draw.
        if int(kind) == 2:
            open(f"{out}/{name}.summary", "wb").write(bands)
            continue
        open(f"{out}/{name}.bands", "wb").write(bands)
        if stems:
            packed = bytearray(count * 4)
            for s, stem in enumerate(stems[:4]):
                packed[s::4] = bytes(stem)
            open(f"{out}/{name}.stems", "wb").write(packed)
        gain = MIXXX_REPLAY_GAIN.get(name) or replay_gain(location)
        json.dump({"replayGain": round(gain, 4)}, open(f"{out}/{name}.json", "w"))
        print(name, count // 2, "frames", len(stems), "stems, ReplayGain", round(gain, 3))


if __name__ == "__main__":
    main()
