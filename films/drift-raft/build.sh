#!/bin/sh
# 필요: pip install bpy==5.3.1 pillow (Python 3.13), ffmpeg.  PY로 파이썬 지정 가능
set -e; cd "$(dirname "$0")"; PY=${PY:-python3}; F=$(mktemp -d)
$PY fetch.py; $PY scene.py "$F/" 1280 32 0 119
for f in "$F"/*.png; do n=$(basename "$f" .png); $PY post.py "$f" "$f" "$n"; done
$PY mix.py
ffmpeg -y -loglevel error -framerate 24 -i "$F/%04d.png" -i mix.wav -vf scale=1920:1080:flags=lanczos -c:v libx264 -crf 17 -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart film.mp4
rm -rf "$F" mix.wav
