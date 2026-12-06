#!/usr/bin/env bash
# Builds the nesting engine.
#   ./build.sh wasm      -> ../NestWorker.js (needs emscripten: source emsdk_env.sh first)
#   ./build.sh native    -> out/native/nest-cli, out/native/nest-server (Linux/macOS)
#   ./build.sh windows   -> out/windows/nest-server.exe, nest-cli.exe (cross-compile with mingw-w64)
set -euo pipefail
cd "$(dirname "$0")"
SRC="src/nest_core.cpp src/nest_json.cpp"
target="${1:-all}"

build_wasm() {
      mkdir -p out/wasm
      em++ -std=c++17 -O3 src/wasm_main.cpp $SRC -o out/wasm/nest_wasm.js \
            -sMODULARIZE=1 -sEXPORT_NAME=createNestModule -sSINGLE_FILE=1 -sENVIRONMENT=web,worker,node \
            -sALLOW_MEMORY_GROWTH=1 -sFILESYSTEM=0 \
            -sEXPORTED_FUNCTIONS=_nest_run,_nest_free,_nest_version,_malloc,_free \
            -sEXPORTED_RUNTIME_METHODS=UTF8ToString,stringToNewUTF8
      node ../build/buildWorker.js out/wasm/nest_wasm.js
}

build_native() {
      mkdir -p out/native
      g++ -std=c++17 -O2 -o out/native/nest-cli src/cli_main.cpp $SRC -pthread
      g++ -std=c++17 -O2 -o out/native/nest-server src/server_main.cpp $SRC -pthread
}

build_windows() {
      mkdir -p out/windows
      local CXX=x86_64-w64-mingw32-g++-posix
      local FLAGS="-std=c++17 -O2 -static -D_WIN32_WINNT=0x0A00 -DNOMINMAX -DWIN32_LEAN_AND_MEAN"
      $CXX $FLAGS -o out/windows/nest-cli.exe src/cli_main.cpp $SRC
      $CXX $FLAGS -o out/windows/nest-server.exe src/server_main.cpp $SRC -lws2_32
      x86_64-w64-mingw32-strip out/windows/*.exe || true
}

case "$target" in
      wasm) build_wasm ;;
      native) build_native ;;
      windows) build_windows ;;
      all) build_native; build_wasm; build_windows ;;
      *) echo "unknown target $target"; exit 1 ;;
esac
