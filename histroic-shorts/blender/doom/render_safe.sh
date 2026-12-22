# One take at a time; a render that dies (the graphics card is shared) resumes from its last frame, and black frames are redone.
cd "$(dirname "$0")/../.."   # (run from anywhere: DOOM_DRESS=1 V=v4 bash blender/doom/render_safe.sh a b c d e; the full render: SCALE=100 SPP=32 V=full1)
V=${V:-v4}; S=blender/doom
BL="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
run() { # take, script, blend, first, last, clash
  d=out/doom/$V/$1; rm -rf $d/fr $d/st; mkdir -p $d/fr
  "$BL" -b --factory-startup -P blender/doom/$2 -- $d ${SCALE:-50} ${SPP:-16} "" "$6" > $d/log.txt 2>&1
  want=$(($5 - $4 + 1))
  for i in $(seq 1 120); do n=$(ls $d/fr | wc -l); [ "$n" -ge "$want" ] && break; s=$(($4 + n - (n > 0 ? 1 : 0))); "$BL" -b $d/$3 -o "//fr/####" -s $s -e $5 -a > $d/render.txt 2>&1; done
  for j in 1 2 3 4 5 6 7 8; do L=$(python "$S/black.py" $d/fr); [ -z "$L" ] && break; "$BL" -b $d/$3 -o "//fr/####" -f "$L" > $d/fix.txt 2>&1; done
  echo "TAKE $1: $(ls $d/fr | wc -l) frames, $i tries, black left: [$(python "$S/black.py" $d/fr)]"; grep -E "Error|Traceback|CLASH total|FLOOR|CAMERA" $d/log.txt | tail -5
}
for t in "$@"; do case $t in
  a) run a hook.py hook.blend 0 172 "0-172/3";;
  b) run b take_planet.py take.blend 164 345 "164-345/3";;
  c) run c take_family.py take.blend 337 638 "337-638/2";;
  d) run d take_wall.py take.blend 630 852 "630-852/2";;
  e) run e take_end.py take.blend 844 1108 "844-1108/2";;
esac; done
