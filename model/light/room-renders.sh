#!/usr/bin/env bash
# Run from the repository root. Existing winter images are also the bare,
# overcast March views. A sky with no direct sun is identical without plants.
set -euo pipefail
images=()
for season in zomer mei herfst maart; do
  for weather in zon grijs; do
    for view in bank kamer; do
      for layout in beide pergola nu; do
        if [[ $weather == grijs && ($season == maart || $layout == nu) ]]; then continue; fi
        images+=("$view-$weather-$layout-$season")
      done
    done
  done
done
if [[ ${1:-} == list ]]; then printf '%s\n' "${images[@]}"; exit 0; fi
blender -b -t 3 -noaudio --python-exit-code 1 -P model/build.py -- 1000 6 "${images[@]}" compact concept woonkamer
python3 model/finish.py "${images[@]}"
