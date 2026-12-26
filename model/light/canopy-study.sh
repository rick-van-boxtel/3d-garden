#!/usr/bin/env bash
# Run from the repository root. No browser or user data needed.
set -euo pipefail
root="$PWD/model/light"
cd "$(mktemp -d)"
g++ -O3 -std=c++17 -fopenmp -DVARIANTS=14 "$root/rays.cpp" -o rays
for plant in druif blauweregen; do
  node "$root/shade-scene.mjs" "$plant"
  ./rays "${rays:-6000}" --walk
  mv sky.csv "$plant-sky.csv"
  mv sun.csv "$plant-sun.csv"
done
node "$root/canopy-summary.mjs"
