#!/bin/sh
# usage: ./mux.sh <silent video> <output>   - adds public/mix.wav; the silent track Remotion writes is dropped on purpose
ffmpeg -y -loglevel error -i "$1" -i public/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest "$2"
ffmpeg -hide_banner -i "$2" -af volumedetect -vn -f null - 2>&1 | grep -E "mean_volume|max_volume"
