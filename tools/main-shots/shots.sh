#!/bin/zsh
# Captures shots/main/*.png (deck 1's waveform, its overview and the
# library's overview column) from a Mixxx build (macOS, LateNight PaleMoon,
# window 1280x696 at 2x): generates four test tracks with ffmpeg, scans them
# into a fresh profile, then runs Mixxx once per waveform configuration.
#   tools/main-shots/shots.sh <built mixxx checkout> <work folder>
# The first run asks for a music folder: cancel it, the script then adds one.
# Needs Screen Recording permission for the terminal.
set -e
export MIXXX=${1:?mixxx checkout} WORK=${2:?work folder}
[[ $WORK != *"'"* ]] || { echo "work folder must not contain '"; exit 1; }
HERE=${0:A:h}; OUT=$HERE/../../shots/main
mkdir -p $WORK/music $WORK/profile $OUT
swiftc -O $HERE/windows.swift -o $WORK/windows

gen() { # file bpm seconds phrase-offset artist title kick bass snare hats pad
  local b="(60/$2)" T="(t+$4*32*(60/$2))"
  local ph="mod(floor($T/(32*$b)),8)"; local brk="(eq($ph,3)+eq($ph,7))" intro="eq($ph,0)"
  local kick="$7*(1-$brk)*sin(2*PI*(45+90*exp(-mod($T,$b)*25))*mod($T,$b))*exp(-mod($T,$b)*7)"
  local bass="$8*(1-$intro)*(1-0.6*$brk)*sin(2*PI*55*$T)*exp(-mod($T+$b/2,$b)*4)"
  local snare="$9*(1-$brk)*(1-$intro)*(random(0)*2-1)*exp(-mod($T+$b,2*$b)*14)"
  local hats="${10}*(1-$brk)*(random(1)*2-1)*exp(-mod($T,$b/2)*30)"
  local pad="${11}*(0.4+0.6*$brk)*(sin(2*PI*440*t)+sin(2*PI*554.4*t)+sin(2*PI*659.2*t)+0.5*sin(2*PI*1318*t))/3*(0.7+0.3*sin(t*0.9))"
  ffmpeg -loglevel error -y \
    -f lavfi -i "aevalsrc=exprs='$kick|$kick':s=44100:d=$3" \
    -f lavfi -i "aevalsrc=exprs='$bass|$bass*0.9':s=44100:d=$3" \
    -f lavfi -i "aevalsrc=exprs='$snare|$snare':s=44100:d=$3" \
    -f lavfi -i "aevalsrc=exprs='$hats*0.7|$hats':s=44100:d=$3" \
    -f lavfi -i "aevalsrc=exprs='$pad|$pad*0.85':s=44100:d=$3" \
    -filter_complex "[0]lowpass=f=200[k];[1]lowpass=f=250[ba];[2]highpass=f=1500[s];[3]highpass=f=6000[h];[4]bandpass=f=900:w=1200[p];[k][ba][s][h][p]amix=inputs=5:normalize=0,alimiter=limit=0.95" \
    -metadata artist="$5" -metadata title="$6" -c:a flac "$WORK/music/$1.flac"
}
if [ -z "$CROP_ONLY" ]; then
gen "01 Kick Theory - Warehouse Tool" 128 150 1 "Kick Theory" "Warehouse Tool" 0.8 0.4 0.9 1.2 0.6
gen "02 Low End Society - Deep Pressure" 124 120 2 "Low End Society" "Deep Pressure" 0.7 0.7 0.5 0.6 0.4
gen "03 Hat Trick - Open Air" 132 110 4 "Hat Trick" "Open Air" 0.3 0.2 1.2 1.8 0.5
gen "04 Pad Lab - Slow Motion" 100 130 3 "Pad Lab" "Slow Motion" 0.3 0.3 0.4 0.6 1.4

# The same tracks for the viewer, named "Artist - Title".
mkdir -p $HERE/../../audio
for f in $WORK/music/*.flac; do
  name=${${f:t:r}#?? }
  ffmpeg -loglevel error -y -i $f -c:a aac -b:a 96k "$HERE/../../audio/$name.m4a"
done
fi

run() { python3 $HERE/mixxx_run.py "$@"; }
# CROP_ONLY=1: crop the full screenshots of an earlier run again.
if [ -z "$CROP_ONLY" ] && [ ! -f $WORK/profile/mixxxdb.sqlite ]; then
  run 12 2 0 $WORK/first.png
  sqlite3 $WORK/profile/mixxxdb.sqlite "INSERT OR IGNORE INTO directories VALUES ('$WORK/music')"
  run 12 2 0 $WORK/scan.png # scans the library
fi
[ -n "$CROP_ONLY" ] || run warm # analyses all four tracks

# The widgets' insides at 2x: deck 1's waveform, its overview inside the
# border, the library's overview column.
crop() { sips -c $3 $4 --cropOffset $5 $6 "$1" --out "$2" >/dev/null; }
mkdir -p $WORK/full
for cfg in "simple 5 0 0" "filtered 7 0 0" "filtered-hd 7 0 2" "hsv 8 1 0" \
    "rgb 12 2 0" "rgb-hd 12 2 2" "stacked 16 2 0" "stacked-hd 16 2 2"; do
  set -- ${=cfg}
  [ -n "$CROP_ONLY" ] || WAIT=40 run $2 $3 $4 $WORK/full/$1.png
  id=${1%-hd}
  if [ "$1" != "$id" ]; then crop $WORK/full/$1.png $OUT/$id-highdetail.png 110 2238 112 52; continue; fi
  crop $WORK/full/$1.png $OUT/$id-scroll.png 110 2238 112 52
  case $id in simple|stacked) ;; *)
    crop $WORK/full/$1.png $OUT/$id-overview.png 122 438 520 136
    crop $WORK/full/$1.png $OUT/$id-library.png 160 840 810 1080;;
  esac
done

# Mixxx's own analysis of the tracks, for the viewer's analysis=.
python3 $HERE/export_analysis.py $WORK/profile $HERE/../../audio/mixxx
