#!/usr/bin/env bash
# Parallel render for machines without a GPU.
# With --gl=swangle every frame is drawn by Chrome's single GPU process, so one `remotion render`
# uses about one core whatever --concurrency says. This bundles once, renders N frame ranges in N
# separate Chromes at the same time, joins the parts without re-encoding and adds the mix.
#
#   bash scripts/prender.sh <Composition> <out.mp4> <public audio path> [N] [extra remotion flags...]
#   bash scripts/prender.sh WhyBatman out/batman-preview-v2.mp4 audio/batman/mix.wav 4 --scale=0.5 --jpeg-quality=80 --crf=24
#   bash scripts/prender.sh WhyBatman out/batman-full.mp4 audio/batman/mix.wav 4 --crf=16
set -euo pipefail
cd "$(dirname "$0")/.."
COMP="$1"; OUT="$2"; WAV="public/$3"; N="${4:-4}"
shift $(( $# < 4 ? $# : 4 ))
EXTRA=("$@")
CHROME="${CHROME:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}"
FLAGS=(--gl=swangle --browser-executable="$CHROME" --timeout=300000 --log=error --concurrency=1 --muted)

WORK="out/prender-$COMP"
rm -rf "$WORK"; mkdir -p "$WORK"
echo "bundling..."
npx remotion bundle src/index.ts --out-dir "$WORK/bundle" --log=error > "$WORK/bundle.log" 2>&1

TOTAL=$(npx remotion compositions "$WORK/bundle" --gl=swangle --browser-executable="$CHROME" 2>/dev/null \
  | awk -v c="$COMP" '$1 == c { print $4; exit }')
[[ "$TOTAL" =~ ^[0-9]+$ ]] || { echo "could not read the frame count of $COMP"; exit 1; }
echo "$COMP: $TOTAL frames in $N parts"

pids=()
for i in $(seq 0 $((N - 1))); do
  a=$(( TOTAL * i / N )); b=$(( TOTAL * (i + 1) / N - 1 ))
  npx remotion render "$WORK/bundle" "$COMP" "$WORK/part$i.mp4" --frames="$a-$b" "${FLAGS[@]}" "${EXTRA[@]}" \
    > "$WORK/part$i.log" 2>&1 &
  pids+=($!)
done
fail=0
for i in "${!pids[@]}"; do
  wait "${pids[$i]}" || { echo "part $i failed:"; tail -20 "$WORK/part$i.log"; fail=1; }
done
[ $fail = 0 ] || exit 1

: > "$WORK/list.txt"
for i in $(seq 0 $((N - 1))); do echo "file 'part$i.mp4'" >> "$WORK/list.txt"; done
ffmpeg -y -loglevel error -f concat -safe 0 -i "$WORK/list.txt" -i "$WAV" \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -af apad -shortest -movflags +faststart "$OUT"

GOT=$(ffprobe -v error -count_packets -select_streams v:0 -show_entries stream=nb_read_packets -of csv=p=0 "$OUT" | tr -dc 0-9)
echo "$OUT: $GOT / $TOTAL frames"
[ "$GOT" = "$TOTAL" ] || { echo "frame count mismatch"; exit 1; }
rm -rf "$WORK"
