# Stills of every shot of Spider-Man vs Doctor Doom (first, middle, last frame): bash scripts/doom_stills.sh <out root> <scale> <samples> [set ...]
export SHOTS=${SHOTS:-dshots}; BL="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; R=$1 S=$2 N=$3; shift 3; mkdir -p "$R"
for s in "${@:-snow day shop home lair roofs}"; do for t in $s; do "$BL" -b --factory-startup -P blender/spider/cut.py -- $t "$R" $S $N --still ${ONLY:+--only $ONLY} > "$R/$t.log" 2>&1; echo "$t $(grep -c Saved "$R/$t.log") $(grep -m1 -A7 Traceback "$R/$t.log" | tail -4 | cut -c1-200)"; done; done
