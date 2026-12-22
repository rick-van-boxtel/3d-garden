#!/usr/bin/env bash
# Run from the repository root with Blender 4.3 and oidn 0.2.1.
set -euo pipefail
views=(salon-{grijs,zon}-{nu,beide}-{zomer,herfst,september,november,winter})
blender -b -t 3 -noaudio --python-exit-code 1 -P model/build.py -- 1040 12 "${views[@]}" compact concept woonkamer interieur
python3 model/finish.py "${views[@]}"
