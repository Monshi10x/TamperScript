// JSON request/response for the nesting engine (same contract for WASM, the local server and the CLI).
#pragma once

#include <string>

#include "nest_core.hpp"

namespace nest {

// Parses a request. Returns false and sets `error` on bad input.
bool parseRequest(const std::string& text, Request& out, std::string& error);

// Serialises a result. `engine` is "wasm" or "native".
std::string resultToJson(const Result& r, const std::string& engine);

// Parse + run + serialise in one call; errors come back as {"ok":false,"error":"..."}.
std::string nestJson(const std::string& requestText, const std::string& engine, std::atomic<bool>* cancel = nullptr,
                     int defaultThreads = 1);

}  // namespace nest
