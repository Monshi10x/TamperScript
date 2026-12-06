// TamperScript fast nesting engine - core.
// Raster (grid) true-shape nesting: every part is rasterised conservatively (any cell the part, grown by half the
// spacing, could touch is filled), then parts are dropped left-most / top-most onto sheet occupancy grids.
// Results are approximate (bounded by the grid resolution) but never overlap.
#pragma once

#include <atomic>
#include <cstdint>
#include <string>
#include <vector>

namespace nest {

struct Pt {
      double x = 0, y = 0;
};
using Ring = std::vector<Pt>;

struct PartInput {
      std::string id;
      int qty = 1;
      Ring outer;
      std::vector<Ring> holes;
      bool allowRotate = true;
};

struct SheetInput {
      std::string id;
      double w = 2440, h = 1220;
      int qty = -1;        // -1 = unlimited
      double margin = 10;  // clear border on every side (mm)
};

struct RotationSpec {
      std::string mode = "step";  // "none" | "flip" (0/180) | "step" (every `step` degrees)
      double step = 90;
};

struct Request {
      std::vector<SheetInput> sheets;
      std::vector<PartInput> parts;
      double spacing = 6;     // minimum gap between parts (mm)
      double resolution = 2;  // grid cell size (mm)
      RotationSpec rotation;
      double timeMs = 1500;   // improvement time budget
      int iterations = 0;     // >0: fixed number of restarts (deterministic, ignores timeMs)
      uint32_t seed = 1;
      int threads = 1;        // native only
};

struct Placement {
      std::string partId;
      int n = 0;       // instance number of that part (0..qty-1)
      double x = 0;    // translate (mm), applied after rotation: final = R(rot) * p + (x, y)
      double y = 0;
      double rot = 0;  // degrees
};

struct SheetResult {
      std::string sheetId;
      double w = 0, h = 0;
      double usedW = 0, usedH = 0;  // extent of placed geometry from the sheet origin (mm)
      double partArea = 0;
      std::vector<Placement> placements;
};

struct Unplaced {
      std::string partId;
      int count = 0;
      std::string reason;
};

struct Result {
      bool ok = true;
      std::string error;
      std::vector<SheetResult> sheets;
      std::vector<Unplaced> unplaced;
      int sheetCount = 0;
      double yield = 0;           // placed part area / total area of the sheets used
      double lastSheetUsedW = 0;  // used length of the last sheet (along x)
      double ms = 0;
      int iterations = 0;
      double resolution = 0;
      uint32_t bestSeed = 0;
};

// Runs the nest. `cancel` (optional) stops the improvement loop early.
Result run(const Request& req, std::atomic<bool>* cancel = nullptr);

// Ranks two results: true when a is better than b.
bool better(const Result& a, const Result& b);

}  // namespace nest
