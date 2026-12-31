# Films what is still missing of a film as soon as the graphics card is free, and steps aside when somebody else's Blender starts
# (the card has 4 GB: two renders side by side killed ours and made the other one four times slower):
#   SHOTS=vshots bash scripts/film_when_free.sh <out root> <scale> <samples> <blur steps> <frames the film has> "<sets>" [seconds of quiet first, 180]
# "Somebody else's Blender" is every blender.exe whose command line does not name our cut.py. Ours is the only one this script ever stops.
R=$1; N=$5; Q=${7:-180}; tries=0
ps1() { powershell -NoProfile -Command "$1" 2>/dev/null | tr -d '\r'; }
others() { ps1 "@(Get-CimInstance Win32_Process -Filter \"Name='blender.exe'\" | Where-Object { \$_.CommandLine -notmatch 'spider/cut.py' }).Count"; }
mine() { ps1 "Get-CimInstance Win32_Process -Filter \"Name='blender.exe'\" | Where-Object { \$_.CommandLine -match 'spider/cut.py' } | ForEach-Object { \$_.ProcessId }"; }
have() { ls "$R/fr" 2>/dev/null | wc -l; }
whole() { python - "$R/fr" <<'EOF'
import os, sys
from PIL import Image
d = sys.argv[1]
for n in sorted(os.listdir(d), key=lambda n: os.path.getmtime(os.path.join(d, n)))[-4:]:   # a frame that was being written when we stepped aside
    try:
        Image.open(os.path.join(d, n)).load()
    except Exception:
        os.remove(os.path.join(d, n)); print("broken, filmed again:", n)
EOF
}
bash scripts/relief_all.sh "$(dirname "$R")/cut"   # (a card drawn again is flat until this)
while [ "$(have)" -lt "$N" ]; do
  q=0; while [ $q -lt $Q ]; do [ "$(others)" = 0 ] && q=$((q + 15)) || q=0; sleep 15; done   # (no answer from PowerShell counts as busy)
  b=$(have); echo "card free $(date +%H:%M:%S), $b frames there"
  bash scripts/doom_frames.sh "$R" "$2" "$3" "$4" all "$6" & J=$!
  aside=0
  while kill -0 $J 2>/dev/null; do
    o=$(others)
    if [ -n "$o" ] && [ "$o" != 0 ]; then
      kill $J 2>/dev/null; for p in $(mine); do taskkill //F //PID $p > /dev/null 2>&1; done
      aside=1; sleep 4; whole; echo "stepped aside $(date +%H:%M:%S), $(have) frames there"; break
    fi
    sleep 8
  done
  wait $J 2>/dev/null
  if [ $aside = 0 ] && [ "$(have)" -lt "$N" ]; then   # it ended by itself with frames missing: a card drawn for another framing, or a crash
    whole; [ "$(have)" -le "$b" ] && tries=$((tries + 1)) || tries=0
    [ $tries -ge 2 ] && { echo "STOPPED $(date +%H:%M:%S): $(have) of $N frames, see $R/*.log"; exit 1; }
  fi
done
echo "FILMED $(have) of $N $(date +%H:%M:%S)"
