#!/usr/bin/env bash
# Run from the repository root with Blender 4.3 and oidn 0.2.1.
set -euo pipefail
for style in zwart hout zand; do
  views=("tafel-$style" "lounge-$style")
  if [[ $style == zwart ]]; then views+=(tafel-detail lounge-detail); fi
  blender -b -t 3 -noaudio --python-exit-code 1 -P model/build.py -- 1408 7 "${views[@]}" "$style" inrichting compact concept render
  python3 model/finish.py "${views[@]}"
done
