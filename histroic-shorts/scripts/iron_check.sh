# Changed cards, then what goes THROUGH a card in every set, then the frames named: bash scripts/iron_check.sh "<shot-part ...>" <out root> <frames by comma>
export SHOTS=ishots; BL="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; mkdir -p "$2"
[ -n "$1" ] && { python scripts/spider_cut_takes.py $1 2>&1 | tail -3; for p in $1; do python scripts/card_relief.py out/superiorironman/cut/$p/ 2>&1 | tail -1; done; echo "cards $(date +%H:%M)"; }
for t in noon gold field hotel works night; do "$BL" -b --factory-startup -P blender/spider/cut.py -- $t "$2/clash" 40 1 1 --clash > "$2/clash-$t.log" 2>&1; echo "clash $t $(date +%H:%M)"; grep -i "clash\|through\|Traceback" "$2/clash-$t.log" | head -30; done
[ -n "$3" ] && bash scripts/iron_frames.sh "$2" 40 8 3 "$3"
