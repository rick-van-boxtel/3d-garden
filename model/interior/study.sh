#!/usr/bin/env bash
# Run from the repository root with Radiance binaries in PATH and .:lib in RAYPATH.
set -euo pipefail
root="$PWD"
cd "$(mktemp -d)"
node "$root/model/light/scene.mjs" --room
node "$root/model/interior/beam.mjs"
g++ -O3 -std=c++17 -fopenmp "$root/model/light/rays.cpp" -o simulate
OMP_NUM_THREADS=2 ./simulate 800 --beam
python3 "$root/model/interior/beam.py"
python3 "$root/model/interior/daylight.py"
