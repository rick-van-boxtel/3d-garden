#!/usr/bin/env bash
# Run from the repository root. Needs Node, g++ with OpenMP and NumPy.
set -euo pipefail
root="$PWD"
cd "$(mktemp -d)"
g++ -O3 -std=c++17 -fopenmp -DVARIANTS=14 "$root/model/light/rays.cpp" -o rays
node "$root/model/light/shade-scene.mjs"
./rays "${rays:-12000}"
python3 "$root/model/light/shade-summary.py"
