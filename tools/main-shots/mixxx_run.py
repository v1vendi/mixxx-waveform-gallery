#!/usr/bin/env python3
"""Runs a Mixxx build with a waveform configuration and captures its window
(macOS). WORK is the folder with music/ and profile/ (see shots.sh), MIXXX the
built Mixxx checkout.

    WORK=... MIXXX=... mixxx_run.py warm
    WORK=... MIXXX=... mixxx_run.py <WaveformType> <OverviewType> <waveform_options> <out.png>
"""
import base64, os, signal, sqlite3, subprocess, sys, time
S = os.environ["WORK"]
M = os.environ["MIXXX"]
P = f"{S}/profile"
MUSIC = sorted(os.listdir(f"{S}/music"))

def varint(n):
    out = b""
    while True:
        b = n & 0x7F; n >>= 7
        out += bytes([b | (0x80 if n else 0)])
        if not n: return out

def field(num, wire, payload):
    key = varint(num << 3 | wire)
    return key + (varint(payload) if wire == 0 else varint(len(payload)) + payload)

def header_state():
    cols = [("preview", 30), ("artist", 150), ("title", 170), ("wavesummaryhex", 420),
            ("bpm", 70), ("duration", 70), ("key", 60)]
    msg = b""
    for vi, (name, size) in enumerate(cols):
        hs = field(1, 0, 0) + field(2, 0, size) + field(3, 0, 0) + field(4, 0, vi) + field(5, 2, name.encode())
        msg += field(1, 2, hs)
    return base64.b64encode(msg).decode()

def write_cfg(wtype, otype, options):
    with open(f"{P}/mixxx.cfg", "w") as f:
        f.write(f"""[Config]
Locale en_US
ResizableSkin LateNight
Scheme PaleMoon

[Controls]
CueRecall 0

[Skin]
show_effectrack 0
show_samplers 0
show_microphones 0

[Waveform]
WaveformType {wtype}
WaveformOverviewType {otype}
waveform_options {options}
""")

def prepare_db(cue_seconds):
    db = sqlite3.connect(f"{P}/mixxxdb.sqlite")
    db.execute("INSERT OR REPLACE INTO settings(name, value) VALUES (?, ?)",
               ("mixxx.db.model.library.header_state_pb", header_state()))
    for (tid, title) in db.execute("SELECT id, title FROM library").fetchall():
        db.execute("DELETE FROM cues WHERE track_id=? AND type=2", (tid,))
        db.execute("INSERT INTO cues(track_id, type, position, length, hotcue, label) VALUES (?, 2, ?, 0, -1, '')",
                   (tid, cue_seconds * 44100 * 2))
    db.commit(); db.close()

def winid(pid):
    # Only this run's window: another Mixxx may be open on the same screen.
    out = subprocess.run([f"{S}/windows"], capture_output=True, text=True).stdout
    ids = [l.split()[-1] for l in out.splitlines() if l.startswith(f"{pid} 0 ")]
    return ids[0] if ids else None

def run(tracks, out=None, wait=25, cfg=(12, 2, 0)):
    write_cfg(*cfg)
    if os.path.exists(f"{P}/mixxxdb.sqlite"):
        prepare_db(45)
    args = [f"{M}/build/mixxx", "--settingsPath", P + "/", "--resourcePath", M + "/res/"]
    args += [f"{S}/music/{MUSIC[i]}" for i in tracks]
    proc = subprocess.Popen(args, stdout=open(f"{S}/last.log", "w"), stderr=subprocess.STDOUT)
    time.sleep(wait)
    wid = winid(proc.pid)
    if out and not wid:
        print(f"no window of pid {proc.pid}", file=sys.stderr)
    if out and wid:
        subprocess.run(["screencapture", "-x", "-o", "-l", wid, out], check=True)
    proc.send_signal(signal.SIGTERM)
    try:
        proc.wait(10)
    except subprocess.TimeoutExpired:
        proc.kill(); proc.wait()
    return wid

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "warm":
        run([2, 3], f"{S}/warm.png", 30)
        run([0, 1], f"{S}/warm2.png", 30)
    else:
        wtype, otype, options, out = sys.argv[1:5]
        print(run([0, 1], out, int(os.environ.get("WAIT", 25)), (int(wtype), int(otype), int(options))))
