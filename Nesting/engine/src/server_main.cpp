// nest-server: local helper for the TamperScript nesting tool. Listens on 127.0.0.1 only.
//   GET  /health  -> {"ok":true,"engine":"native","version":1,"threads":N}
//   POST /nest    -> result JSON (same contract as the WASM build)
// Usage: nest-server [--port 47811] [--threads N]
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <thread>

#include "../third_party/httplib.h"
#include "nest_json.hpp"

namespace {

const char* kVersion = "1";

bool originAllowed(const std::string& origin) {
      return origin == "https://sar10686.corebridge.net" || origin.rfind("http://localhost", 0) == 0 ||
             origin.rfind("http://127.0.0.1", 0) == 0 || origin == "null";
}

void addCors(const httplib::Request& req, httplib::Response& res) {
      std::string origin = req.get_header_value("Origin");
      if(!origin.empty() && originAllowed(origin)) {
            res.set_header("Access-Control-Allow-Origin", origin);
            res.set_header("Vary", "Origin");
      }
      res.set_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.set_header("Access-Control-Allow-Headers", "Content-Type");
      res.set_header("Access-Control-Allow-Private-Network", "true");
      res.set_header("Access-Control-Max-Age", "600");
}

}  // namespace

int main(int argc, char** argv) {
      int port = 47811;
      int threads = (int)std::thread::hardware_concurrency();
      for(int i = 1; i < argc; i++) {
            if(!std::strcmp(argv[i], "--port") && i + 1 < argc) port = std::atoi(argv[++i]);
            else if(!std::strcmp(argv[i], "--threads") && i + 1 < argc) threads = std::atoi(argv[++i]);
            else if(!std::strcmp(argv[i], "--help") || !std::strcmp(argv[i], "-h")) {
                  std::printf("nest-server [--port 47811] [--threads N]\n");
                  return 0;
            }
      }
      if(threads < 1) threads = 1;

      httplib::Server svr;
      svr.new_task_queue = [] { return new httplib::ThreadPool(4); };
      svr.set_payload_max_length(64 * 1024 * 1024);

      svr.Options(R"(.*)", [](const httplib::Request& req, httplib::Response& res) {
            addCors(req, res);
            res.status = 204;
      });
      svr.Get("/health", [threads](const httplib::Request& req, httplib::Response& res) {
            addCors(req, res);
            std::string body = std::string("{\"ok\":true,\"engine\":\"native\",\"version\":") + kVersion +
                               ",\"threads\":" + std::to_string(threads) + "}";
            res.set_content(body, "application/json");
      });
      svr.Post("/nest", [threads](const httplib::Request& req, httplib::Response& res) {
            addCors(req, res);
            std::string out = nest::nestJson(req.body, "native", nullptr, threads);
            res.set_content(out, "application/json");
      });

      std::printf("TamperScript nest-server v%s listening on http://127.0.0.1:%d (%d threads). Close this window to stop.\n",
                  kVersion, port, threads);
      std::fflush(stdout);
      if(!svr.listen("127.0.0.1", port)) {
            std::fprintf(stderr, "Could not listen on 127.0.0.1:%d (already running?)\n", port);
            return 1;
      }
      return 0;
}
