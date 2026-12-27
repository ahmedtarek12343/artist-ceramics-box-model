#!/usr/bin/env bash
# The full-size frames of a film cut shot by shot (a script like blender/spider/cut.py). Run again, it goes on at the first missing frame.
#   bash scripts/full_render.sh <cut script> <root> <how many frames> <set> [<set> ...]
#   bash scripts/full_render.sh blender/spider/cut.py out/spider/full 1474 street roof lab
# The cards are drawn first (scripts/spider_cut_takes.py --w 1080). Waits up to 20 minutes for room on the graphics card, and throws away
# whatever Blender saved after the driver took the card from it (black frames, or a copy of the frame before).
BL="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; CUT=$1 R=$2 N=$3; shift 3
count() { ls "$R/fr" 2>/dev/null | grep -c png; }
for go in $(seq 1 12); do for s in "$@"; do
  [ "$(count)" -ge "$N" ] && { echo ALLFRAMES; exit 0; }
  n=0; for w in $(seq 1 80); do
    u=$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits | tr -d '\r ')
    [ "${u:-0}" -lt 1500 ] && n=$((n+1)) || n=0; [ $n -ge 2 ] && break; sleep 15; done
  L=$R/$s-$go.log
  "$BL" -b --factory-startup -P "$CUT" -- "$s" "$R" 100 32 4 > "$L" 2>&1
  python - "$L" "$R/fr" <<'P'
import os, re, sys
bad, lost = [], False
for l in open(sys.argv[1], encoding="utf-8", errors="replace"):
    lost = lost or "DEVICE_LOST" in l
    m = re.search(r"Saved: .*?(\d{4})\.png", l)
    if m and lost:
        bad.append(m[1])
for b in bad:
    if os.path.exists(f"{sys.argv[2]}/{b}.png"):
        os.remove(f"{sys.argv[2]}/{b}.png")
print("  card lost, dropped" if lost else "  card kept", bad)
P
  echo "pass $go $s: $(count) of $N at $(date +%H:%M), shadow buffer full $(grep -c 'Shadow buffer full' "$L")"
done; done
[ "$(count)" -ge "$N" ] && echo ALLFRAMES || { echo "STILL MISSING $((N - $(count)))"; exit 1; }
