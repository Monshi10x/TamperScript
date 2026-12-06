// WebAssembly entry point: nest(requestJson) -> resultJson. Single-threaded; the browser runs several workers with
// different seeds instead.
#include <emscripten/emscripten.h>

#include <cstdlib>
#include <cstring>
#include <string>

#include "nest_json.hpp"

extern "C" {

// Returns a malloc'd UTF-8 string; free it with nest_free.
EMSCRIPTEN_KEEPALIVE char* nest_run(const char* requestJson) {
      std::string out = nest::nestJson(requestJson ? requestJson : "", "wasm", nullptr, 1);
      char* buf = (char*)std::malloc(out.size() + 1);
      if(!buf) return nullptr;
      std::memcpy(buf, out.c_str(), out.size() + 1);
      return buf;
}

EMSCRIPTEN_KEEPALIVE void nest_free(char* p) { std::free(p); }

EMSCRIPTEN_KEEPALIVE int nest_version() { return 1; }
}
