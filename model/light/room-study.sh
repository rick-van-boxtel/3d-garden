#!/usr/bin/env bash
# Run from the repository root. Needs Node, g++ with OpenMP, NumPy and Pillow.
# The main run, an early and a late spring, and wisteria instead of a grape.
set -euo pipefail
root="$PWD"
cd "$(mktemp -d)"
g++ -O3 -std=c++17 -fopenmp "$root/model/light/rays.cpp" -o rays
mkdir gemiddeld vroeg laat blauweregen
run(){ (cd "$1"; node "$root/model/light/scene.mjs" --room "${@:2}"; ../rays "${rays:-12000}"); }
run gemiddeld
run vroeg --spring=vroeg
run laat --spring=laat
run blauweregen --plant=blauweregen
cd gemiddeld
python3 "$root/model/light/room-summary.py" ../vroeg ../laat ../blauweregen
