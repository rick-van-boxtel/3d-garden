#!/usr/bin/env bash
# Run from the repository root with Blender 4.3 and oidn 0.2.1.
set -euo pipefail
# All reference views of a CIE sky are identical. In June and on September 1
# the leaf mask and colour are the same, so the overcast design is also shared.
views=(salon-grijs-nu-herfst salon-grijs-beide-{herfst,zomer,november,winter}
       salon-zon-{nu,beide}-{zomer,herfst,september,november,winter})
blender -b -t 3 -noaudio --python-exit-code 1 -P model/build.py -- 1040 12 "${views[@]}" compact concept woonkamer interieur
python3 model/finish.py "${views[@]}"
