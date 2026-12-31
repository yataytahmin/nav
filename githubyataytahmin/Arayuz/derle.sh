#!/usr/bin/env bash
# Uçuş yazılımını (../Nav, değiştirilmeden) WebAssembly'ye derler. emcc PATH'te olmalıdır.
set -e; cd "$(dirname "$0")"; N=../Nav
emcc -O3 -flto -I$N wasm/nav_wasm.c $N/nav.c $N/eskf.c $N/gnss_gate.c $N/wind.c $N/mathlib.c -o wasm/nav.mjs \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,node -sSINGLE_FILE=1 -sFILESYSTEM=0 -sINITIAL_MEMORY=67108864 -sEXPORTED_RUNTIME_METHODS=HEAPF32,HEAPF64 -sEXPORTED_FUNCTIONS=_malloc
