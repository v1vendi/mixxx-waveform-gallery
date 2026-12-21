#!/usr/bin/env python3
"""Turns an MP4 with 5 audio tracks (mix, then 4 stems) into a stem file by
adding the NI Stems manifest atom moov/udta/stem, which Mixxx reads
(src/track/steminfoimporter.cpp). The moov box must be the file's last box,
so that the chunk offsets stay valid.

    add_manifest.py in.mp4 out.stem.mp4 Drums:#009E73 Bass:#D55E00 ...
"""
import json
import struct
import sys


def boxes(data, start, end):
    i = start
    while i < end:
        size, kind = struct.unpack(">I4s", data[i:i + 8])
        if size < 8:
            raise SystemExit("unsupported box size")
        yield i, size, kind
        i += size


def box(kind, payload):
    return struct.pack(">I4s", 8 + len(payload), kind) + payload


def main():
    source, target, *stems = sys.argv[1:]
    data = open(source, "rb").read()
    top = list(boxes(data, 0, len(data)))
    start, size, kind = top[-1]
    if kind != b"moov":
        raise SystemExit("moov is not the last box")
    manifest = json.dumps({
        "version": 1,
        "stems": [{"name": s.split(":")[0], "color": s.split(":")[1]} for s in stems],
    }).encode()
    stem = box(b"stem", manifest)
    moov = data[start + 8:start + size]
    children = list(boxes(moov, 0, len(moov)))
    udta = [c for c in children if c[2] == b"udta"]
    if udta:
        i, length, _ = udta[0]
        moov = moov[:i] + box(b"udta", moov[i + 8:i + length] + stem) + moov[i + length:]
    else:
        moov += box(b"udta", stem)
    open(target, "wb").write(data[:start] + box(b"moov", moov))


if __name__ == "__main__":
    main()
