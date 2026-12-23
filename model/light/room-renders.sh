#!/usr/bin/env bash
# Run from the repository root with Blender 4.3 and oidn 0.2.1. Every season has
# its own light, so the empty garden is rendered for each date as well.
set -euo pipefail
images=()
for season in zomer mei herfst maart winter; do
  for weather in zon grijs; do
    for view in bank kamer; do
      for layout in beide pergola nu; do images+=("$view-$weather-$layout-$season"); done
    done
  done
done
if [[ ${1:-} == list ]]; then printf '%s\n' "${images[@]}"; exit 0; fi
blender -b -t 3 -noaudio --python-exit-code 1 -P model/build.py -- 1000 10 "${images[@]}" compact concept woonkamer
python3 model/finish.py "${images[@]}"
