#!/bin/sh
set -e; cd "$(dirname "$0")"; F=$(mktemp -d)
node render.js 1920 1080 "$F"
python3 mix.py
ffmpeg -y -loglevel error -framerate 24 -i "$F/%04d.png" -i mix.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart film.mp4
ffmpeg -y -loglevel error -i "$F/0060.png" -q:v 3 poster.jpg
rm -rf "$F" mix.wav
