#include "nest_json.hpp"

#include <cmath>

#define JSON_NOEXCEPTION
#include "../third_party/json.hpp"

namespace nest {

using json = nlohmann::json;

namespace {

double num(const json& j, const char* key, double fallback) {
      auto it = j.find(key);
      if(it == j.end() || !it->is_number()) return fallback;
      double v = it->get<double>();
      return std::isfinite(v) ? v : fallback;
}

std::string str(const json& j, const char* key, const std::string& fallback) {
      auto it = j.find(key);
      if(it == j.end()) return fallback;
      if(it->is_string()) return it->get<std::string>();
      if(it->is_number()) return it->dump();
      return fallback;
}

// accepts a flat [x,y,x,y,...] array or [[x,y],...] / [{x,y},...]
bool readRing(const json& j, Ring& out) {
      out.clear();
      if(!j.is_array()) return false;
      if(!j.empty() && j[0].is_number()) {
            for(size_t i = 0; i + 1 < j.size(); i += 2) {
                  if(!j[i].is_number() || !j[i + 1].is_number()) return false;
                  out.push_back({j[i].get<double>(), j[i + 1].get<double>()});
            }
      } else {
            for(const json& p : j) {
                  if(p.is_array() && p.size() >= 2 && p[0].is_number() && p[1].is_number()) out.push_back({p[0].get<double>(), p[1].get<double>()});
                  else if(p.is_object()) out.push_back({num(p, "x", 0), num(p, "y", 0)});
                  else return false;
            }
      }
      for(const Pt& p : out)
            if(!std::isfinite(p.x) || !std::isfinite(p.y)) return false;
      return true;
}

double round3(double v) { return std::round(v * 1000.0) / 1000.0; }

}  // namespace

bool parseRequest(const std::string& text, Request& out, std::string& error) {
      json j = json::parse(text, nullptr, false);
      if(j.is_discarded() || !j.is_object()) { error = "request is not valid JSON"; return false; }

      out = Request{};
      out.spacing = num(j, "spacing", out.spacing);
      out.resolution = num(j, "resolution", out.resolution);
      out.timeMs = num(j, "timeMs", out.timeMs);
      out.iterations = (int)num(j, "iterations", 0);
      out.seed = (uint32_t)num(j, "seed", 1);
      out.threads = (int)num(j, "threads", 0);

      if(j.contains("rotation") && j["rotation"].is_object()) {
            const json& r = j["rotation"];
            out.rotation.mode = str(r, "mode", "step");
            out.rotation.step = num(r, "step", 90);
      }

      if(!j.contains("sheets") || !j["sheets"].is_array()) { error = "sheets[] missing"; return false; }
      for(const json& s : j["sheets"]) {
            if(!s.is_object()) continue;
            SheetInput si;
            si.w = num(s, "w", si.w);
            si.h = num(s, "h", si.h);
            si.qty = (int)num(s, "qty", -1);
            si.margin = num(s, "margin", si.margin);
            si.id = str(s, "id", std::to_string((long)si.w) + "x" + std::to_string((long)si.h));
            if(si.w > 0 && si.h > 0) out.sheets.push_back(si);
      }

      if(!j.contains("parts") || !j["parts"].is_array()) { error = "parts[] missing"; return false; }
      int idx = 0;
      for(const json& p : j["parts"]) {
            if(!p.is_object()) continue;
            PartInput pi;
            pi.id = str(p, "id", "p" + std::to_string(idx));
            pi.qty = (int)num(p, "qty", 1);
            if(p.contains("allowRotate") && p["allowRotate"].is_boolean()) pi.allowRotate = p["allowRotate"].get<bool>();
            if(!p.contains("outer") || !readRing(p["outer"], pi.outer)) { error = "part " + pi.id + ": bad outer"; return false; }
            if(p.contains("holes") && p["holes"].is_array()) {
                  for(const json& h : p["holes"]) {
                        Ring ring;
                        if(!readRing(h, ring)) { error = "part " + pi.id + ": bad hole"; return false; }
                        if(ring.size() >= 3) pi.holes.push_back(std::move(ring));
                  }
            }
            out.parts.push_back(std::move(pi));
            idx++;
      }
      return true;
}

std::string resultToJson(const Result& r, const std::string& engine) {
      json j;
      j["ok"] = r.ok;
      if(!r.ok) {
            j["error"] = r.error;
            j["engine"] = engine;
            return j.dump();
      }
      json sheets = json::array();
      for(const SheetResult& s : r.sheets) {
            json js;
            js["sheetId"] = s.sheetId;
            js["w"] = s.w;
            js["h"] = s.h;
            js["usedW"] = round3(s.usedW);
            js["usedH"] = round3(s.usedH);
            js["partArea"] = round3(s.partArea);
            json pl = json::array();
            for(const Placement& p : s.placements)
                  pl.push_back({{"partId", p.partId}, {"n", p.n}, {"x", round3(p.x)}, {"y", round3(p.y)}, {"rot", round3(p.rot)}});
            js["placements"] = std::move(pl);
            sheets.push_back(std::move(js));
      }
      json unplaced = json::array();
      for(const Unplaced& u : r.unplaced) unplaced.push_back({{"partId", u.partId}, {"count", u.count}, {"reason", u.reason}});
      j["sheets"] = std::move(sheets);
      j["unplaced"] = std::move(unplaced);
      j["sheetCount"] = r.sheetCount;
      j["yield"] = std::round(r.yield * 10000.0) / 10000.0;
      j["lastSheetUsedW"] = round3(r.lastSheetUsedW);
      j["iterations"] = r.iterations;
      j["resolution"] = r.resolution;
      j["ms"] = std::round(r.ms * 10.0) / 10.0;
      j["engine"] = engine;
      return j.dump();
}

std::string nestJson(const std::string& requestText, const std::string& engine, std::atomic<bool>* cancel, int defaultThreads) {
      Request req;
      std::string error;
      if(!parseRequest(requestText, req, error)) {
            Result r;
            r.ok = false;
            r.error = error;
            return resultToJson(r, engine);
      }
      if(req.threads <= 0) req.threads = defaultThreads;
      return resultToJson(run(req, cancel), engine);
}

}  // namespace nest
