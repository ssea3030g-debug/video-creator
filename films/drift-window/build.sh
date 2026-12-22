#!/bin/sh
cd "$(dirname "$0")" && python3 render.py && rm mix.wav
