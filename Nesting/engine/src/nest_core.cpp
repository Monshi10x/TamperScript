// TamperScript fast nesting engine - core implementation. See nest_core.hpp for the overview.
#include "nest_core.hpp"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <limits>
#include <mutex>
#include <random>
#include <thread>

namespace nest {

namespace {

constexpr double kPi = 3.14159265358979323846;

using Clock = std::chrono::steady_clock;

double ringArea(const Ring& r) {
      double a = 0;
      for(size_t i = 0, j = r.size() - 1; i < r.size(); j = i++) a += (r[j].x + r[i].x) * (r[j].y - r[i].y);
      return std::fabs(a) * 0.5;
}

Ring rotateRing(const Ring& r, double deg) {
      double rad = deg * kPi / 180.0, c = std::cos(rad), s = std::sin(rad);
      // snap the common angles so 90/180/270 stay exact
      if(std::fabs(c) < 1e-12) c = 0;
      if(std::fabs(s) < 1e-12) s = 0;
      Ring out;
      out.reserve(r.size());
      for(const Pt& p : r) out.push_back({p.x * c - p.y * s, p.x * s + p.y * c});
      return out;
}

double segDist2(double px, double py, const Pt& a, const Pt& b) {
      double dx = b.x - a.x, dy = b.y - a.y;
      double len2 = dx * dx + dy * dy;
      double t = len2 > 0 ? ((px - a.x) * dx + (py - a.y) * dy) / len2 : 0;
      t = std::max(0.0, std::min(1.0, t));
      double ex = a.x + t * dx - px, ey = a.y + t * dy - py;
      return ex * ex + ey * ey;
}

// One horizontal run of filled cells in a mask row.
struct Span {
      int row;
      int a;    // first column
      int len;  // number of cells
};

// A part rasterised at one rotation.
struct Mask {
      double rot = 0;
      int w = 0, h = 0;            // cells
      double offX = 0, offY = 0;   // rotated-part coordinate of the mask's cell (0,0) corner
      double minX = 0, minY = 0;   // rotated-part bbox (real geometry: sheet-edge checks and used extents)
      double maxX = 0, maxY = 0;
      std::vector<Span> spans;
      long cells = 0;
};

struct PartPrep {
      int index = 0;
      double area = 0;
      double bboxMax = 0;  // longest side of the unrotated bbox
      std::vector<Mask> masks;
      bool fitsSomewhere = false;
};

// Conservative raster: a cell is filled when its centre is inside the shape (even-odd over outer + holes) or within
// halfSpacing + half a cell diagonal of any edge. So the real shape, grown by halfSpacing, never leaves its cells.
Mask buildMask(const PartInput& part, double deg, double r, double halfSpacing) {
      Mask m;
      m.rot = deg;
      std::vector<Ring> rings;
      rings.push_back(rotateRing(part.outer, deg));
      for(const Ring& hole : part.holes)
            if(hole.size() >= 3) rings.push_back(rotateRing(hole, deg));

      double minX = 1e300, minY = 1e300, maxX = -1e300, maxY = -1e300;
      for(const Pt& p : rings[0]) {
            minX = std::min(minX, p.x); minY = std::min(minY, p.y);
            maxX = std::max(maxX, p.x); maxY = std::max(maxY, p.y);
      }
      // a whole number of cells, so the geometry's min corner sits exactly on a cell boundary: parts that exactly fill
      // the sheet (e.g. 1200 high on a 1220 sheet with 10 mm margins) can still be placed flush with the margin
      double pad = std::ceil((halfSpacing + r) / r) * r;
      double ox = minX - pad, oy = minY - pad;
      int w = (int)std::ceil((maxX - minX + 2 * pad) / r) + 1;
      int h = (int)std::ceil((maxY - minY + 2 * pad) / r) + 1;
      std::vector<uint8_t> g((size_t)w * h, 0);

      // interior: scanline at each row centre
      std::vector<double> xs;
      for(int j = 0; j < h; j++) {
            double yc = oy + (j + 0.5) * r;
            xs.clear();
            for(const Ring& ring : rings) {
                  for(size_t i = 0, k = ring.size() - 1; i < ring.size(); k = i++) {
                        const Pt& a = ring[k];
                        const Pt& b = ring[i];
                        if((a.y > yc) != (b.y > yc)) xs.push_back(a.x + (yc - a.y) * (b.x - a.x) / (b.y - a.y));
                  }
            }
            std::sort(xs.begin(), xs.end());
            for(size_t q = 0; q + 1 < xs.size(); q += 2) {
                  int c0 = (int)std::ceil((xs[q] - ox) / r - 0.5);
                  int c1 = (int)std::floor((xs[q + 1] - ox) / r - 0.5);
                  c0 = std::max(c0, 0);
                  c1 = std::min(c1, w - 1);
                  for(int c = c0; c <= c1; c++) g[(size_t)j * w + c] = 1;
            }
      }

      // boundary band
      double delta = halfSpacing + r * 0.70711 + 1e-6;
      double delta2 = delta * delta;
      for(const Ring& ring : rings) {
            for(size_t i = 0, k = ring.size() - 1; i < ring.size(); k = i++) {
                  const Pt& a = ring[k];
                  const Pt& b = ring[i];
                  int i0 = std::max(0, (int)std::floor((std::min(a.x, b.x) - delta - ox) / r - 0.5));
                  int i1 = std::min(w - 1, (int)std::ceil((std::max(a.x, b.x) + delta - ox) / r - 0.5));
                  int j0 = std::max(0, (int)std::floor((std::min(a.y, b.y) - delta - oy) / r - 0.5));
                  int j1 = std::min(h - 1, (int)std::ceil((std::max(a.y, b.y) + delta - oy) / r - 0.5));
                  for(int j = j0; j <= j1; j++) {
                        double yc = oy + (j + 0.5) * r;
                        uint8_t* row = &g[(size_t)j * w];
                        for(int c = i0; c <= i1; c++) {
                              if(row[c]) continue;
                              double xc = ox + (c + 0.5) * r;
                              if(segDist2(xc, yc, a, b) <= delta2) row[c] = 1;
                        }
                  }
            }
      }

      // crop to the filled cells
      int minC = w, maxC = -1, minR = h, maxR = -1;
      for(int j = 0; j < h; j++)
            for(int c = 0; c < w; c++)
                  if(g[(size_t)j * w + c]) {
                        minC = std::min(minC, c); maxC = std::max(maxC, c);
                        minR = std::min(minR, j); maxR = std::max(maxR, j);
                  }
      if(maxC < 0) return m;  // empty
      m.w = maxC - minC + 1;
      m.h = maxR - minR + 1;
      m.offX = ox + minC * r;
      m.offY = oy + minR * r;
      m.minX = minX;
      m.minY = minY;
      m.maxX = maxX;
      m.maxY = maxY;
      for(int j = minR; j <= maxR; j++) {
            const uint8_t* row = &g[(size_t)j * w];
            int c = minC;
            while(c <= maxC) {
                  if(!row[c]) { c++; continue; }
                  int s = c;
                  while(c <= maxC && row[c]) c++;
                  m.spans.push_back({j - minR, s - minC, c - s});
                  m.cells += c - s;
            }
      }
      // check the widest spans first: they fail most often
      std::stable_sort(m.spans.begin(), m.spans.end(), [](const Span& x, const Span& y) { return x.len > y.len; });
      return m;
}

std::vector<double> rotationsFor(const RotationSpec& spec, bool allowRotate) {
      std::vector<double> rots{0};
      if(!allowRotate || spec.mode == "none") return rots;
      if(spec.mode == "flip") return {0, 180};
      double step = spec.step;
      if(!(step > 0) || step >= 360) return rots;
      rots.clear();
      for(double a = 0; a < 360 - 1e-9; a += step) rots.push_back(a);
      return rots;
}

// Occupancy grid of one sheet. free[c] = free cells from c to the right; occ[c] = occupied cells from c to the right.
struct Grid {
      int sheetType = 0;
      int gw = 0, gh = 0;
      std::vector<uint16_t> freeRun;
      std::vector<uint16_t> occRun;
      double usedW = 0, usedH = 0, partArea = 0;
      std::vector<Placement> placements;

      void init(int type, int w, int h) {
            sheetType = type;
            gw = w;
            gh = h;
            freeRun.assign((size_t)gw * gh, 0);
            occRun.assign((size_t)gw * gh, 0);
            for(int j = 0; j < gh; j++) recomputeRow(j, nullptr);
      }
      // rebuild run lengths of row j; `occupied` marks (null = all free)
      void recomputeRow(int j, const std::vector<uint8_t>* occupied) {
            uint16_t* fr = &freeRun[(size_t)j * gw];
            uint16_t* oc = &occRun[(size_t)j * gw];
            uint16_t f = 0, o = 0;
            for(int c = gw - 1; c >= 0; c--) {
                  bool isOcc = occupied && (*occupied)[(size_t)j * gw + c];
                  if(isOcc) { o = (uint16_t)std::min<int>(o + 1, 65535); f = 0; }
                  else { f = (uint16_t)std::min<int>(f + 1, 65535); o = 0; }
                  fr[c] = f;
                  oc[c] = o;
            }
      }
};

struct SheetState {
      Grid grid;
      std::vector<uint8_t> occ;
      // parts that already failed to fit here: a sheet only gets fuller, so they can't fit later either
      std::vector<uint8_t> failed;
};

// Allowed cell range for a mask's origin on a sheet, so the real geometry stays inside the margins.
struct Range {
      int xLo, xHi, yLo, yHi;
      bool valid() const { return xLo <= xHi && yLo <= yHi; }
};

// Leftmost (then topmost) position of mask m on grid inside range rg, with the mask's right edge < limitRight.
bool findPosition(const Grid& g, const Mask& m, const Range& rg, int limitRight, int& outX, int& outY) {
      if(m.spans.empty() || !rg.valid()) return false;
      int maxX = std::min(rg.xHi, limitRight - m.w - 1);
      if(maxX < rg.xLo) return false;
      int bestX = std::numeric_limits<int>::max(), bestY = -1;
      size_t lastFail = 0;
      const size_t nSpans = m.spans.size();
      const int gw = g.gw;
      for(int y = rg.yLo; y <= rg.yHi; y++) {
            int xLimit = std::min(maxX, bestX - 1);
            int x = rg.xLo;
            while(x <= xLimit) {
                  // test spans, starting with the one that failed last time
                  bool ok = true;
                  int jump = 1;
                  for(size_t t = 0; t < nSpans; t++) {
                        size_t si = t == 0 ? lastFail : (t <= lastFail ? t - 1 : t);
                        const Span& s = m.spans[si];
                        size_t idx = (size_t)(y + s.row) * gw + (x + s.a);
                        int fr = g.freeRun[idx];
                        if(fr >= s.len) continue;
                        ok = false;
                        lastFail = si;
                        int blocker = x + s.a + fr;
                        if(blocker >= gw) { jump = gw; break; }  // row ends: nothing further right fits
                        jump = fr + g.occRun[(size_t)(y + s.row) * gw + blocker];
                        if(jump < 1) jump = 1;
                        break;
                  }
                  if(ok) {
                        bestX = x;
                        bestY = y;
                        break;
                  }
                  x += jump;
            }
            if(bestX == rg.xLo) break;
      }
      if(bestY < 0) return false;
      outX = bestX;
      outY = bestY;
      return true;
}

struct Ctx {
      const Request* req = nullptr;
      double r = 2, halfSpacing = 3;
      std::vector<PartPrep> preps;
      struct SheetGeom {
            int gw, gh;
            double ox, oy;          // sheet coordinate of grid cell (0,0)
            double x0, y0, x1, y1;  // usable area (inside the margins)
      };
      std::vector<SheetGeom> sheetGeom;

      Range rangeFor(const Mask& m, int sheetType) const {
            const SheetGeom& sg = sheetGeom[sheetType];
            Range rg;
            const double eps = 1e-6;
            rg.xLo = std::max(0, (int)std::ceil((sg.x0 - sg.ox + m.offX - m.minX) / r - eps));
            rg.xHi = std::min(sg.gw - m.w, (int)std::floor((sg.x1 - sg.ox + m.offX - m.maxX) / r + eps));
            rg.yLo = std::max(0, (int)std::ceil((sg.y0 - sg.oy + m.offY - m.minY) / r - eps));
            rg.yHi = std::min(sg.gh - m.h, (int)std::floor((sg.y1 - sg.oy + m.offY - m.maxY) / r + eps));
            return rg;
      }
};

struct Instance {
      int prep;
      int n;
};

Result evaluate(const Ctx& ctx, const std::vector<Instance>& order, std::mt19937& rng, bool randomRot) {
      const Request& req = *ctx.req;
      Result res;
      std::vector<SheetState> sheets;
      std::vector<int> usedOfType(req.sheets.size(), 0);
      std::vector<int> rotOrder;
      std::vector<int> unplacedCount(ctx.preps.size(), 0);

      auto tryPlace = [&](SheetState& st, const PartPrep& pp, const Instance& inst) -> bool {
            int bestScore = std::numeric_limits<int>::max(), bestY = 0, bestX = 0, bestM = -1;
            rotOrder.resize(pp.masks.size());
            for(size_t i = 0; i < rotOrder.size(); i++) rotOrder[i] = (int)i;
            if(randomRot) std::shuffle(rotOrder.begin(), rotOrder.end(), rng);
            for(int mi : rotOrder) {
                  const Mask& m = pp.masks[mi];
                  int x, y;
                  // limit: right edge must beat the best so far
                  if(!findPosition(st.grid, m, ctx.rangeFor(m, st.grid.sheetType), bestScore == std::numeric_limits<int>::max() ? st.grid.gw + 1 : bestScore + 1, x, y)) continue;
                  int score = x + m.w;
                  if(score < bestScore || (score == bestScore && y < bestY)) {
                        bestScore = score; bestX = x; bestY = y; bestM = mi;
                  }
            }
            if(bestM < 0) return false;
            const Mask& m = pp.masks[bestM];
            Grid& g = st.grid;
            for(const Span& s : m.spans) {
                  uint8_t* row = &st.occ[(size_t)(bestY + s.row) * g.gw + bestX];
                  std::fill(row + s.a, row + s.a + s.len, (uint8_t)1);
            }
            for(int j = 0; j < m.h; j++) g.recomputeRow(bestY + j, &st.occ);
            const auto& sg = ctx.sheetGeom[g.sheetType];
            Placement p;
            p.partId = req.parts[pp.index].id;
            p.n = inst.n;
            p.rot = m.rot;
            p.x = sg.ox + bestX * ctx.r - m.offX;
            p.y = sg.oy + bestY * ctx.r - m.offY;
            g.usedW = std::max(g.usedW, p.x + m.maxX);
            g.usedH = std::max(g.usedH, p.y + m.maxY);
            g.partArea += pp.area;
            g.placements.push_back(std::move(p));
            return true;
      };

      for(const Instance& inst : order) {
            const PartPrep& pp = ctx.preps[inst.prep];
            if(!pp.fitsSomewhere) { unplacedCount[inst.prep]++; continue; }
            bool placed = false;
            for(SheetState& st : sheets) {
                  if(st.failed[inst.prep]) continue;
                  if(tryPlace(st, pp, inst)) { placed = true; break; }
                  st.failed[inst.prep] = 1;
            }
            if(!placed) {
                  // open a new sheet: first type with stock left that the part fits on
                  for(size_t t = 0; t < req.sheets.size() && !placed; t++) {
                        if(req.sheets[t].qty >= 0 && usedOfType[t] >= req.sheets[t].qty) continue;
                        const auto& sg = ctx.sheetGeom[t];
                        if(sg.gw <= 0 || sg.gh <= 0) continue;
                        SheetState st;
                        st.grid.init((int)t, sg.gw, sg.gh);
                        st.occ.assign((size_t)sg.gw * sg.gh, 0);
                        st.failed.assign(ctx.preps.size(), 0);
                        if(tryPlace(st, pp, inst)) {
                              usedOfType[t]++;
                              sheets.push_back(std::move(st));
                              placed = true;
                        }
                  }
            }
            if(!placed) unplacedCount[inst.prep]++;
      }

      double sheetArea = 0, partArea = 0;
      for(SheetState& st : sheets) {
            const SheetInput& si = req.sheets[st.grid.sheetType];
            SheetResult sr;
            sr.sheetId = si.id;
            sr.w = si.w;
            sr.h = si.h;
            sr.usedW = st.grid.usedW;
            sr.usedH = st.grid.usedH;
            sr.partArea = st.grid.partArea;
            sr.placements = std::move(st.grid.placements);
            sheetArea += si.w * si.h;
            partArea += sr.partArea;
            res.sheets.push_back(std::move(sr));
      }
      for(size_t i = 0; i < unplacedCount.size(); i++) {
            if(!unplacedCount[i]) continue;
            Unplaced u;
            u.partId = req.parts[ctx.preps[i].index].id;
            u.count = unplacedCount[i];
            u.reason = ctx.preps[i].fitsSomewhere ? "out of sheets" : "larger than every sheet";
            res.unplaced.push_back(u);
      }
      res.sheetCount = (int)res.sheets.size();
      res.yield = sheetArea > 0 ? partArea / sheetArea : 0;
      res.lastSheetUsedW = res.sheets.empty() ? 0 : res.sheets.back().usedW;
      return res;
}

int unplacedTotal(const Result& r) {
      int n = 0;
      for(const auto& u : r.unplaced) n += u.count;
      return n;
}

}  // namespace

bool better(const Result& a, const Result& b) {
      int ua = unplacedTotal(a), ub = unplacedTotal(b);
      if(ua != ub) return ua < ub;
      if(a.sheetCount != b.sheetCount) return a.sheetCount < b.sheetCount;
      // compare the last sheet's used length (on a 0.5 mm scale so float noise doesn't decide)
      double la = std::round(a.lastSheetUsedW * 2), lb = std::round(b.lastSheetUsedW * 2);
      if(la != lb) return la < lb;
      return a.yield > b.yield + 1e-12;
}

Result run(const Request& reqIn, std::atomic<bool>* cancel) {
      auto t0 = Clock::now();
      Request req = reqIn;
      Result fail;
      fail.ok = false;
      if(req.sheets.empty()) { fail.error = "no sheets"; return fail; }
      if(req.parts.empty()) { fail.error = "no parts"; return fail; }
      if(!(req.resolution > 0)) req.resolution = 2;
      req.resolution = std::max(0.25, std::min(req.resolution, 50.0));
      if(!(req.spacing >= 0)) req.spacing = 0;

      Ctx ctx;
      ctx.req = &req;
      ctx.r = req.resolution;
      ctx.halfSpacing = req.spacing / 2;

      for(const SheetInput& s : req.sheets) {
            // the grid reaches past the margins by a whole number of cells (room for the masks' spacing band);
            // the real geometry is kept inside the margins by rangeFor()
            double ext = std::ceil((ctx.halfSpacing + 2 * ctx.r) / ctx.r) * ctx.r;
            Ctx::SheetGeom sg;
            sg.x0 = s.margin;
            sg.y0 = s.margin;
            sg.x1 = s.w - s.margin;
            sg.y1 = s.h - s.margin;
            sg.ox = s.margin - ext;
            sg.oy = s.margin - ext;
            double gridW = s.w - 2 * s.margin + 2 * ext, gridH = s.h - 2 * s.margin + 2 * ext;
            bool usable = sg.x1 > sg.x0 && sg.y1 > sg.y0;
            sg.gw = usable ? std::min(65000, (int)std::ceil(gridW / ctx.r - 1e-9)) : 0;
            sg.gh = usable ? std::min(65000, (int)std::ceil(gridH / ctx.r - 1e-9)) : 0;
            ctx.sheetGeom.push_back(sg);
      }

      // rasterise every part at every rotation (shared by all iterations / threads)
      for(size_t i = 0; i < req.parts.size(); i++) {
            const PartInput& p = req.parts[i];
            PartPrep pp;
            pp.index = (int)i;
            if(p.outer.size() >= 3 && p.qty > 0) {
                  pp.area = ringArea(p.outer);
                  for(const Ring& h : p.holes)
                        if(h.size() >= 3) pp.area -= ringArea(h);
                  pp.area = std::max(0.0, pp.area);
                  double minX = 1e300, minY = 1e300, maxX = -1e300, maxY = -1e300;
                  for(const Pt& q : p.outer) {
                        minX = std::min(minX, q.x); minY = std::min(minY, q.y);
                        maxX = std::max(maxX, q.x); maxY = std::max(maxY, q.y);
                  }
                  pp.bboxMax = std::max(maxX - minX, maxY - minY);
                  for(double deg : rotationsFor(req.rotation, p.allowRotate)) {
                        Mask m = buildMask(p, deg, ctx.r, ctx.halfSpacing);
                        if(m.spans.empty()) continue;
                        for(size_t t = 0; t < ctx.sheetGeom.size(); t++)
                              if(ctx.sheetGeom[t].gw > 0 && ctx.rangeFor(m, (int)t).valid()) pp.fitsSomewhere = true;
                        pp.masks.push_back(std::move(m));
                  }
            }
            ctx.preps.push_back(std::move(pp));
      }

      std::vector<Instance> base;
      for(size_t i = 0; i < ctx.preps.size(); i++)
            for(int n = 0; n < std::max(0, req.parts[i].qty); n++) base.push_back({(int)i, n});

      auto deadline = t0 + std::chrono::microseconds((long long)(std::max(0.0, req.timeMs) * 1000));
      bool fixedIterations = req.iterations > 0;
      int threads = fixedIterations ? 1 : std::max(1, std::min(req.threads, 64));

      std::mutex mtx;
      Result best;
      bool haveBest = false;
      std::atomic<int> totalIterations{0};
      int lastImprovement = 0;  // global iteration index of the last improvement (under mtx)
      std::atomic<bool> stalled{false};
      // stop early once this many iterations in a row found nothing better (keeps small jobs instant)
      const int stallLimit = 60;

      auto worker = [&](int tid) {
            std::mt19937 rng(req.seed * 2654435761u + (uint32_t)tid * 7919u + 1u);
            std::vector<Instance> order;
            std::vector<double> keys(ctx.preps.size());
            for(int it = 0;; it++) {
                  int globalIt = totalIterations.fetch_add(1);
                  if(fixedIterations && globalIt >= req.iterations) break;
                  if(!fixedIterations && it > 0 && Clock::now() >= deadline) break;
                  if(cancel && cancel->load()) break;
                  if(!fixedIterations && stalled.load()) break;
                  // iteration 0 of thread 0: plain largest-area-first; others: perturbed keys
                  bool plain = (tid == 0 && it == 0);
                  int variant = plain ? 0 : (int)(rng() % 4);
                  std::uniform_real_distribution<double> noise(-1, 1);
                  double amp = 0.15 + 0.35 * ((rng() % 1000) / 1000.0);
                  for(size_t i = 0; i < ctx.preps.size(); i++) {
                        const PartPrep& pp = ctx.preps[i];
                        double k = variant == 1 ? pp.bboxMax : pp.area;
                        if(!plain) k *= 1 + amp * noise(rng);
                        keys[i] = k;
                  }
                  order = base;
                  std::stable_sort(order.begin(), order.end(), [&](const Instance& a, const Instance& b) {
                        if(keys[a.prep] != keys[b.prep]) return keys[a.prep] > keys[b.prep];
                        return a.n < b.n;
                  });
                  if(variant == 3) {
                        // a few random swaps of neighbours
                        for(size_t s = 0; s < order.size() / 4 + 1 && order.size() > 1; s++) {
                              size_t i = rng() % (order.size() - 1);
                              std::swap(order[i], order[i + 1]);
                        }
                  }
                  Result r = evaluate(ctx, order, rng, !plain);
                  r.bestSeed = req.seed + (uint32_t)tid;
                  std::lock_guard<std::mutex> lock(mtx);
                  if(!haveBest || better(r, best)) {
                        best = std::move(r);
                        haveBest = true;
                        lastImprovement = globalIt;
                  } else if(globalIt - lastImprovement >= stallLimit) {
                        stalled = true;
                  }
            }
      };

      if(threads == 1) worker(0);
      else {
            std::vector<std::thread> pool;
            for(int t = 0; t < threads; t++) pool.emplace_back(worker, t);
            for(auto& th : pool) th.join();
      }

      best.ok = true;
      best.iterations = fixedIterations ? std::min(req.iterations, totalIterations.load()) : totalIterations.load() - threads;
      if(best.iterations < 1) best.iterations = 1;
      best.resolution = ctx.r;
      best.ms = std::chrono::duration<double, std::milli>(Clock::now() - t0).count();
      return best;
}

}  // namespace nest
