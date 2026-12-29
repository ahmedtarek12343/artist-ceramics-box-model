# Superior Iron Man at full quality. Every step goes on where it was, so after a stop the same line is run again:
#   bash scripts/iron_full.sh wait cards test      then look at the frames in out/superiorironman/full/fr, then      bash scripts/iron_full.sh film
export SHOTS=ishots; O=out/superiorironman
for step in "$@"; do case $step in
  wait) # one render at a time: until no Blender has worked in the background for five minutes (another film's render has short gaps between its sets)
    n=0; while [ $n -lt 10 ]; do
      [ "$(powershell -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \"Name='blender.exe'\" | Where-Object CommandLine -match ' -b ').Count" | tr -d '\r ')" = 0 ] && n=$((n+1)) || n=0; sleep 30; done;;
  cards) # (this fills 1.7 GB of the graphics card, so it counts as a render) cut540 are the preview's cards: they say where each person is, and how round
    python scripts/spider_cut_takes.py --w 1080 --tight $O/cut540 > $O/cards-full.log 2>&1; grep "^CARDS DONE\|cards,\|Traceback" $O/cards-full.log
    for d in $O/cut/*/; do [ "$(ls $d | grep -c '^flat-')" -lt "$(ls $d | grep -c '^norm-')" ] && echo "$d 0.8 $O/cut540/$(basename $d)"; done | xargs -r -P 4 -n 3 python scripts/card_relief.py | tail -1
    [ "$(ls $O/cut/*/range.json | wc -l)" = 61 ] || { echo "CARDS MISSING"; exit 1; };;
  test) bash scripts/iron_frames.sh $O/full 100 32 4 "0,30,52,100,130,160,205,240,262,300,345,375,400,435,485,555,580,599,625,675,720,760,800,822,865,895,925,945,990";;
  film) bash scripts/full_render.sh blender/spider/cut.py $O/full 997 noon gold field hotel works night;;
esac; echo "$step done $(date '+%d %H:%M')"; done
