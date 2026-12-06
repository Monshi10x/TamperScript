# TamperScript nesting engine

This is a fast, approximate true-shape nester for packing SVG parts onto sheets. One C++17 engine is built for two targets:

| Target | File | Used by |
|---|---|---|
| WebAssembly (Web Worker) | `Nesting/NestWorker.js` (generated, committed, `@resource NestWorker`) | the userscript, always available |
| Native Windows helper | `nest-server.exe` (built, **not** committed) | the userscript, when it's running on the PC: faster, multi-threaded |

`Nesting/NestEngineClient.js` checks `http://127.0.0.1:47811/health` once, using `GM_xmlhttpRequest` with `@connect 127.0.0.1`. If the helper answers, the client posts jobs to it. Otherwise it runs 2–4 WebAssembly workers with different seeds and keeps the best result.

## Algorithm
The engine uses raster bottom-left fill with randomised restarts (`src/nest_core.cpp`).
- **Rasterising:** each part is rasterised at every allowed rotation on a grid (default 2 mm). A cell is filled when the part, grown by half the gap, could touch it. This is conservative, so the real shapes never overlap and gaps are always at least the requested size. Holes stay empty, so small parts can drop into counters.
- **Placement:** parts are placed largest first, at the left-most and then top-most free position, using run-length tables (`freeRun` / `occRun`) to skip blocked cells quickly. A sheet remembers parts that didn't fit, because a sheet only ever gets fuller.
- **Restarts:** the engine repeats with perturbed orders and rotation preferences until the time budget runs out. It also stops early after 60 iterations without improvement. Layouts are ranked by:
  1. fewest unplaced parts
  2. fewest sheets
  3. shortest used length on the last sheet
  4. highest yield
- **Exact fit:** geometry is aligned to cells at its minimum corner, so a part that exactly fills the sheet inside the margins still fits.

## Request / response (WASM, HTTP and CLI share the same contract)
```jsonc
// request (all lengths in mm)
{ "sheets": [{"id": "2440x1220", "w": 2440, "h": 1220, "qty": -1, "margin": 10}],   // qty -1 = unlimited
  "spacing": 6, "resolution": 2,
  "rotation": {"mode": "step", "step": 90},       // "none" | "flip" (0/180) | "step"
  "timeMs": 1500, "iterations": 0, "seed": 1, "threads": 0,   // iterations > 0 = fixed, deterministic
  "parts": [{"id": "p0", "qty": 2, "outer": [x,y, x,y, ...], "holes": [[x,y, ...]], "allowRotate": true}] }
// response
{ "ok": true, "sheetCount": 2, "yield": 0.71, "lastSheetUsedW": 812.5, "iterations": 80, "ms": 420, "engine": "native",
  "sheets": [{"sheetId": "2440x1220", "w": 2440, "h": 1220, "usedW": 2410, "usedH": 1205, "partArea": 1234567,
              "placements": [{"partId": "p0", "n": 0, "x": 15.2, "y": 10, "rot": 90}]}],
  "unplaced": [{"partId": "p9", "count": 1, "reason": "larger than every sheet"}] }
```
A placement maps a part point `p` to `R(rot)·p + (x, y)`. This is the same as the SVG transform `translate(x y) rotate(rot)`. The engine fills along x, so pass sheets landscape; `buildRequest` does this for you.

## Building
```bash
./build.sh native     # out/native/nest-cli, nest-server (Linux/macOS, g++)
./build.sh windows    # out/windows/nest-server.exe, nest-cli.exe (mingw-w64 cross-compile, static)
./build.sh wasm       # Nesting/NestWorker.js (needs emscripten: source emsdk_env.sh)
```
On Windows with Visual Studio, run `cmake -B build && cmake --build build --config Release`, which builds nest-server.exe and nest-cli.exe.

After changing anything in `src/`, rebuild **wasm** and commit `Nesting/NestWorker.js`. Then bump `@version` as usual so Tampermonkey re-fetches the resource.

## Running the local helper (optional)
1. Copy `nest-server.exe` anywhere, e.g. `C:\Users\<you>\Documents\TamperScript-Nest\`.
2. Double-click it. A console window shows `listening on http://127.0.0.1:47811`. Closing the window stops it.
3. **To start it with Windows:** press Win+R, type `shell:startup`, and put a shortcut to `nest-server.exe` in that folder.

Options: `--port 47811` and `--threads N`.

The helper listens on 127.0.0.1 only, so other machines can't reach it. It only answers `/health` and `/nest`, and it reads no files.

## Testing
`tests/` holds the dev tools. They need `pip install fonttools shapely`.
- `make_fixtures.py OUT_DIR` writes test jobs: rectangles, stars, letters with counters, a ring with parts inside it, a 216-letter job, 15° rotation, and stock limits.
- `validate.py request.json result.json` checks with exact geometry that:
  - nothing overlaps
  - every gap is at least `spacing`
  - every part is inside the margins
  - every part is either placed or reported as unplaced
- `render.py request.json result.json out.svg` draws a result.
- `make_test_svg.py TEXT HEIGHT_MM out.svg` writes a letters SVG in pt, like an Illustrator export, for trying the UI.
