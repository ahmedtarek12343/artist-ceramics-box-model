#!/bin/bash
# Render both Blender shots for the test, then composite.  bash blender/race_test/render_all.sh
set -e
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
O=out/blender/race_test
for s in storm city; do "$B" -b -P blender/race_test/build.py -- $s $O/capture.json $O/mattes $O preview 2>&1 | grep -E "Error|Traceback|Saved:" | tail -2; done
python blender/race_test/composite.py
