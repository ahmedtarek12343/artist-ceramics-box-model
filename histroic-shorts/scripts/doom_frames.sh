# Any frames of Spider-Man vs Doctor Doom as the film will have them (full cards, motion blur): bash scripts/doom_frames.sh <out root> <scale> <samples> <blur steps> <frames, by comma, or "all"> [set ...]
export SHOTS=${SHOTS:-dshots}; BL="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; R=$1 S=$2 N=$3 M=$4 P=$5; shift 5; mkdir -p "$R"
[ "$P" = all ] && P="" || P="--frames $P"
for s in "${@:-snow day shop home lair roofs}"; do for t in $s; do "$BL" -b --factory-startup -P blender/spider/cut.py -- $t "$R" $S $N $M $P > "$R/$t.log" 2>&1; echo "$t $(grep -c Saved "$R/$t.log") $(date +%H:%M) $(grep -m1 "^CARD " "$R/$t.log") $(grep -m1 -A7 Traceback "$R/$t.log" | tail -4 | cut -c1-200)"; done; done
