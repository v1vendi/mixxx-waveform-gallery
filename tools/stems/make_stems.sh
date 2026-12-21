#!/bin/zsh
# Generates the stem test track: Kick Theory - Warehouse Tool with a lead,
# as 4 stems (drums, bass, pads, lead), their mix, the NI stem file and the
# gallery's AAC copies. Usage: make_stems.sh <work folder>
set -e
work=$1
here=${0:A:h}
gallery=${here:h:h}
mkdir -p $work && cd $work
bpm=128; dur=150; off=1; b="(60/$bpm)"; T="(t+$off*32*$b)"
ph="mod(floor($T/(32*$b)),8)"; brk="(eq($ph,3)+eq($ph,7))"; intro="eq($ph,0)"
kick="0.8*(1-$brk)*sin(2*PI*(45+90*exp(-mod($T,$b)*25))*mod($T,$b))*exp(-mod($T,$b)*7)"
snare="0.9*(1-$brk)*(1-$intro)*(random(0)*2-1)*exp(-mod($T+$b,2*$b)*14)"
hats="1.2*(1-$brk)*(random(1)*2-1)*exp(-mod($T,$b/2)*30)"
bass="0.5*(1-$intro)*(1-0.6*$brk)*sin(2*PI*55*$T)*exp(-mod($T+$b/2,$b)*4)"
pad="0.5*(0.4+0.6*$brk)*(sin(2*PI*440*t)+sin(2*PI*554.4*t)+sin(2*PI*659.2*t)+0.5*sin(2*PI*1318*t))/3*(0.7+0.3*sin(t*0.9))"
n="(3*mod(floor($T/($b/2)),4)+12*mod(floor($T/(8*$b)),2))"
lead="0.4*(1-$intro)*(1-$brk)*exp(-mod($T,$b/2)*5)*(sin(2*PI*523.25*pow(2,$n/12)*t)+0.3*sin(4*PI*523.25*pow(2,$n/12)*t))"
src() { echo "aevalsrc=exprs='$1|$2':s=44100:d=$dur" }
ff() { ffmpeg -loglevel error -y "$@" }
ff -f lavfi -i "$(src $kick $kick)" -f lavfi -i "$(src $snare $snare)" -f lavfi -i "$(src "$hats*0.7" $hats)" \
    -filter_complex "[0]lowpass=f=200[k];[1]highpass=f=1500[s];[2]highpass=f=6000[h];[k][s][h]amix=inputs=3:normalize=0" \
    -c:a pcm_f32le drums.wav
ff -f lavfi -i "$(src $bass "$bass*0.9")" -af lowpass=f=250 -c:a pcm_f32le bass.wav
ff -f lavfi -i "$(src $pad "$pad*0.85")" -af "highpass=f=300,lowpass=f=3000" -c:a pcm_f32le pads.wav
ff -f lavfi -i "$(src "$lead*0.8" $lead)" -c:a pcm_f32le lead.wav
ff -i drums.wav -i bass.wav -i pads.wav -i lead.wav -filter_complex "amix=inputs=4:normalize=0" -c:a pcm_f32le mix.wav
# 12 dB of headroom, so that the stems sum to the mix without clipping.
for f in mix drums bass pads lead; do
    ff -i $f.wav -af volume=-12dB -c:a pcm_s16le ${f}16.wav
done
name="Kick Theory - Warehouse Tool (Stems)"
ff -i mix16.wav -i drums16.wav -i bass16.wav -i pads16.wav -i lead16.wav -map 0 -map 1 -map 2 -map 3 -map 4 \
    -c:a aac -b:a 128k -metadata artist="Kick Theory" -metadata title="Warehouse Tool (Stems)" plain.mp4
python3 $here/add_manifest.py plain.mp4 "$name.stem.mp4" \
    "Drums:#009E73" "Bass:#D55E00" "Pads:#CC79A7" "Lead:#56B4E9"
cp "$name.stem.mp4" $gallery/audio/
ff -i mix16.wav -c:a aac -b:a 96k "$gallery/audio/$name.m4a"
mkdir -p $gallery/audio/stems
for f in drums bass pads lead; do
    ff -i ${f}16.wav -c:a aac -b:a 64k $gallery/audio/stems/$f.m4a
done
