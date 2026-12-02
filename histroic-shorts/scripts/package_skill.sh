#!/usr/bin/env bash
# Build the shareable skill file: the instructions in skill/histroic-comic-short plus this project as its template.
#   bash scripts/package_skill.sh /path/to/skill-creator     -> out/histroic-comic-short.skill
set -e
CREATOR="$1"; [ -d "$CREATOR/scripts" ] || { echo "usage: bash scripts/package_skill.sh <skill-creator folder>"; exit 1; }
HERE="$(pwd)"; STAGE="$(mktemp -d)/histroic-comic-short"; mkdir -p "$STAGE/assets/template" out
cp -r skill/histroic-comic-short/. "$STAGE/"
tar --exclude=node_modules --exclude=out --exclude=skill --exclude=__pycache__ --exclude='*.wav' --exclude='voiceover.*' --exclude='*.skill' --exclude=.git -cf - . | tar -xf - -C "$STAGE/assets/template"
(cd "$CREATOR" && python3 -m scripts.package_skill "$STAGE" "$HERE/out")
ls -la "$HERE/out/histroic-comic-short.skill"
