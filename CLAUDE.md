# CLAUDE.md

This repository contains Tampermonkey userscripts ("tamperscripts") that run in Chrome via the Tampermonkey extension and add quoting functionality to the **Corebridge.net POS** system (`https://sar10686.corebridge.net`). Corebridge is a third-party system we don't control, so most of this code works by reading and adjusting Corebridge's rendered DOM and Knockout view-models after the page loads.

---

## Repository goals
- Keep scripts **reliable across Chrome/Chromium** and common sites.
- Avoid breaking changes to existing scripts unless explicitly requested.
- Prefer **clear, maintainable vanilla JS** over heavy dependencies.
- Minimize site impact: avoid unnecessary DOM thrash, timers, and global pollution.
- **No rewrites.** Keep the current file/folder structure. Make targeted, incremental improvements.

## Coding standards (important)

### General JavaScript
- Prefer `let`; no `var` unless required.
- Avoid polluting `window`.
- If functions have optional parameters, pass the optional parameters as an object.
- camelCase is preferred for naming.
- Use classes and inheritance rather than the JavaScript prototype structure.
- Don't change existing top-level `var` globals to `let` in bulk. All files share one scope (see below), so a redeclared `let` is a SyntaxError that kills the **entire** script. New code uses `let`/`const`. Only convert old globals after grepping every file for redeclarations.
- `Common.js` monkey-patches `Array.prototype.remove`. This is legacy; don't use it in new code.

### Versioning
Increment `@version` by **0.001** for any functional change, in **both** `LocalIncludes.txt` and `TamperStart.js`. The two must always show the same version. Bump it in `LocalIncludes.txt`, then run `node ReplaceLocalWithGithub.js work`, which writes `TamperStart.js` and `LocalIncludesHome.txt`.

---

## Build / load model
- **`LocalIncludes.txt`** is the dev userscript header. It `@require`s every file from local disk (`file:\\C:\Users\Tristan PC\...` = work PC, or `C:\Users\monsh\...` = home PC).
- **`TamperStart.js`** is the published header. It is **generated**, not hand-edited: `node ReplaceLocalWithGithub.js work|home` rewrites the local paths into GitHub raw URLs (`https://github.com/Monshi10x/TamperScript/raw/main/...`). `ReplaceGithubwithLocal.js` does the reverse.
  - `@resource Local_*` lines (`Local_GitHead` = `.git/HEAD`, `Local_GitLog` = `.git/logs/HEAD`, `Local_Includes` = the includes file itself) feed the version badge (`UI/VersionBadge.js`). They only exist locally, so the generator leaves them out of `TamperStart.js`. Tampermonkey can't `GM_xmlhttpRequest` `file://` URLs, but it can load `file://` resources.
  - `node ReplaceLocalWithGithub.js work` also regenerates **`LocalIncludesHome.txt`**, the home PC copy with `file://C:\Users\monsh\Documents\TamperScript\...` paths (backslashes). Never hand-edit it: change `LocalIncludes.txt` and rerun the script so the two stay identical apart from paths.
  - The mode must match the paths currently in `LocalIncludes.txt`: `Tristan PC` paths mean `work`, `monsh` paths mean `home`. The script accepts both the `file:\\` and `file://` prefixes. It refuses to write `TamperStart.js` if nothing was replaced or any `file://` path is left (wrong mode). After regenerating, check that the `@version` lines match.
- Tampermonkey concatenates all `@require` files **in order into one shared scope**. Load order matters: base classes before subclasses (`SubscriptionManager` → `SubMenu`/`Material` → Part_Components, `Modal` → `Modal*`, `LHSMenuWindow` → LHS menus), and `Main.js` last.
- A new file must be added to `LocalIncludes.txt` (in the right order) and then `TamperStart.js` regenerated.
- **`TamperStartDesign_Work.js`** and **`TamperStartProduction_Work.js`** (the boards, loading from the work PC's disk) are generated from `TamperStartDesign.js` / `TamperStartProduction.js` with **`node ReplaceGithubwithLocal.js work`** (Tristan PC paths; one run writes both). Bump `@version` in the GitHub header, then rerun it. Don't run it with `home`: the work headers must use the Tristan PC paths.
- Other entry points with their own include lists: `TamperStartDesign*.js` / `LocalIncludesDesignBoard.txt` (design board), `TamperStartProduction.js` / `LocalIncludesProductionBoard.txt` (production board), and `TamperStartQuote*.js` (in use by another Corebridge page; keep them).
- `OrderHome/OrderHome.js` runs on `Orders/Order.aspx` (orders and estimates) via the **`TamperStartQuote_Work.js`** header at work, which `@require`s it from GitHub `main`, so an edit only reaches the work PC after it's on `main` (and Tampermonkey refreshes its cached copy). `TamperStartQuote.js` is the home PC variant that loads it from local disk (`file://C:\Users\monsh\...`). On an estimate, after the email is sent it moves pre-send quote items to **"QUOTE : Awaiting Customer Approval"** (value 35, which starts Corebridge's follow-up emails). Send (`#btnClientEmailFormOne`) is never blocked: a capture-phase click listener only records the intent. The page's `OnSendClientEmailFormEmailComplete` is wrapped, and on `result.IsSuccess` it waits for the modal to close and `request_in_process` to empty. Then it changes each `select.selectDdOrderProductStatus` through its own `onchange` (`UpdateOrderProductStatus`). Changing statuses **before** sending closed the email modal, so the email never went. Opening Email Estimate (`#hfClientEmailCbEmailReason` = `CUST_ORDER_ESTIMATE`) automatically applies the "Quote Wording" template once, because Corebridge's own copy loses the green ticks; it is skipped if the salesperson or deposit amount is missing. Test on the "Testing" customer's quote QT-22190 (OrderId 19414, recipient `testing@example.com`).
- Before deleting or renaming any file, grep **every** include list (`LocalIncludes*.txt`, `TamperStart*.js`), not just the quote bundle. `Polygon/Polygon.js` and `SVG_Common/SVGPathFunctions.js` are no longer in the quote bundle but are kept for the other entry points.
- **Icon resources (`@resource Icon_*`) use GitHub raw URLs even in `LocalIncludes.txt`** (`https://github.com/Monshi10x/TamperScript/raw/main/Images/...`), at the user's request. A new or changed icon only shows up locally after it's pushed to GitHub `main`. Every other resource stays local.
- Resources (`@resource`): SVG icons, `Styles/Styles_Sales.css`, the JSON files in `External Files/`, images, `SVG_Common/SVG_WebWorker.js` and `GoogleMap/GoogleMap.js`, all read with `GM_getResourceText` / `GM_getResourceURL`.
- `createjs`, `gsap` and `Plotly` are **not** `@require`d (nothing used them, and Plotly alone is ~3.5 MB). `Plotly` is only needed by the Charts menu (`Menus/LHS_Menu/ChartMenu.js`, `Charts/Chart.js`), which has no LHS button. `Chart.js` shows a message instead of crashing if Plotly is missing. If Charts gets an LHS button, re-add `// @require https://cdn.plot.ly/plotly-3.0.1.min.js` to `LocalIncludes.txt`.

## Runtime environment
- The script runs in the Tampermonkey sandbox (`@grant`s are present). The script's **`$` is jQuery 3.4.1** (from `@require`), **not** the page's jQuery 1.7.2. Handing the script's jQuery objects to page functions works for most things, but `.click()` through the script's jQuery doesn't fire page handlers on `<a>` elements.
- Page globals used directly: `ko` (Knockout **3.0.0**), `OrderStep2`, `OrderInitialize`, `pdp_search`. Use `getCorebridgePageWindow()` (Async_Functions.js) / `unsafeWindow` for anything else on the page window, e.g. `unsafeWindow.jQuery.active`.

## Architecture map
- `Main.js`: startup (`init()`, the startup data loaders, LHS menu init) and the **800 ms `tick()`** loop (`partInfoTick`, `costAnalysisSummaryTick`, `summaryHelperTick`, `installSummary.update`, `consoleTick`).
- `Async_Functions/Async_Functions.js`: the **Corebridge integration layer**.
  - Products: `AddQuickProduct`, `AddBlankProduct`, `DeleteProduct`, `MoveProduct`.
  - Parts: `AddPart`, `DeletePart`, `copyPart`, `openPart`, `savePart`.
  - Field setters: `setPartQty`/`Width`/`Height`/`Description`/`Notes`/…, all writing Knockout observables.
  - `Field.*` selector builders, the `isLoading()` / `isSaveInProgress()` idle checks, the `q_AddPart_*` composite helpers, and the startup loaders (`loadPredefinedParts` etc.).
  - A retry wrapper around the `set*` functions.
- `Estimate_Supplementals/`: per-tick quote decorations.
  - `ProductComponents.js` → `partInfoTick`: buttons, part price labels, SQM info, product totals rows, and the serialized-state "RELOAD MENU"/"SVG" buttons.
  - `CostAnalysisSummary.js`, `InstallSummary.js`, `SummaryHelper.js`, `TogglePartsMenu.js`.
  - `QuoteLoadAccelerator.js` (preloads collapsed parts) and `SaveReminder.js`.
- `Menus/LHS_Menu/`: `LHSMenu.js` (`LHSMenuWindow` base, the menu bar, `initLHSMenu`, `openMenu`) plus the builder menus (PanelSigns, Menu3D, Billboard, LightboxBuilder, Windows, CapralMenu, MenuPOS, …).
- `Menus/Part_Components/`: the building blocks the menus compose.
- `Modal/`: `Modal` base (`show`/`hide`/`callback`/`borrowFields`) plus subclasses. `ModalWidthHeight` is the base of SheetJoins/VinylJoins/StandoffHelper2. `ModalSVG3DViewer` does **not** extend `Modal`.
- `UI/`: `UI.js` (the `create*` DOM helpers), `UIContainerType3`, `TDropdown`, `TNode` (subscription sockets), `Toast`.
- `Subscription/SubscriptionManager.js`: the publisher/subscriber base used by components.
- `Serialization/MenuStateSerializer.js`: menu-state envelopes (chunked, checksummed, base64) stored in part notes, see `SerializationStrategy.md`.
- `Common/`: general helpers (`roundNumber`, `zeroIfNaN`, `setTextIfChanged`, …). `Styles/`: `COLOUR`, CSS, images.
- `SVG_Common/`, `Polygon/`, `Tables/`, `Charts/`, `GoogleMap/`, `OrderHome/`, `DesignBoard/`, `ProductionBoard/`: feature-specific code. Some of it is only used by the other entry points.

### Component families
1. **SubMenu "form" style** (`SubMenu extends SubscriptionManager`): Install, Artwork, Production, Laser, Router, Supplier, VehicleTemplate. Constructor `(parentContainer, canvasCtx, updateFunction, headerText, options)`. Gets its data through the `updateFunction` callback.
2. **Material "card" style** (`Material extends SubscriptionManager`): Sheet, Vinyl, Coil, Laminate, AppTaping, HandTrimming, PrintMounting, Finishing, Painting, LED, Transformer, plus `FrameSubscribable`, `InstallSubscribable`, `ArtworkSubscribable` and `ProductionSubscribable`, which wrap the SubMenu versions. Used by PanelSigns and Menu3D. Constructor `(parentContainer, lhsMenuWindow, options)`. `Size`, `SVGCutfile` and `ProductDetails` copy the card UI by hand.
3. **Billboard-only** (no base class): Frame, Sign, Leg, Footing, Baseplate, TotalQuantity, Powdercoat, QWHD.

- **Shared contract:** `async Create(productNo, partIndex) → partIndex` and `Description() → string`.
- **Data flow:** set `DATA_FOR_SUBSCRIBERS = {parent, data:[{QWHD,...}]}` → `PushToSubscribers()` → subscriber's `ReceiveSubscriptionData` → `UpdateFromFields()`, which usually pushes on down the chain. `UPDATES_PAUSED` suppresses the cascade.
- **Menu "Create Product" path:** `AddBlankProduct()` → `createSerializedStatePart()` → each `item.Create()` → `q_AddPart_*` → `AddPart` + `set*` + `savePart` → `setProductSummary`.
- **UI helpers** (`UI.js`) take positional args. The `*_Infield` helpers return arrays: `[0]` is the container and `[1]` is the input, hence `[1].value` everywhere. Newer classes (`TDropdown`, `TNode`, `Toast`) take options objects. Prefer options objects in new code.
- `Modal.hide()` only hides by default. For a modal created fresh on each click, set **`modal.removeOnHide = true;` right after constructing it**, and `hide()` will also remove it from the page. Don't pass it to the constructor, because some modals call `hide()` while constructing. Never set it on modals that are stored and shown again (pop-outs, visualisers, `ModalSVG3DViewer`'s modal).
- `createWindowDragZones` (the modal resize grips) only attaches `window` listeners while a drag is in progress, and `Modal` creates the grips once. Follow the same pattern for any new drag handling. `Modal` uses **corner grips only** (`{edges: false}`, 20 px): edge grips sat over the body's scroll bar.
- **Dark modal look:** `ModalJoinHelper` (in `Modal/ModalWidthHeight.js`, so every bundle has it) is the base of every visualiser: `ModalSheetJoins`, `ModalVinylJoins`, `ModalStandoffHelper2` (Finishing stand-offs/eyelets), `ModalSVG` (SVG Cut File visualiser, part SVG preview, View Pounce), `ModalNest` / `ModalNestCut` (Nesting/) and the 3D viewer (`ModalSVG3DViewer` builds a `ModalJoinHelper` and puts its three.js canvas in the stage): a top bar, the drawing (`stageElement`, holding the DragZoomSVG, with zoom −/+/Fit and an `updateSummary()` headline) and a resizable settings panel (`addInspectorSection`, `createNumberField`, `createCheckField`). Its CSS is `.tsDarkModal` in `Styles_Sales.css`, all scoped to the modal: borrowed card fields are restyled there with `!important` over their inline styles and look normal again back on the card, and the drawing's dark colours are CSS only, so the Join Helper SVG stored in part notes is unchanged. Options: `applyText` (null = Close only), `onApply`, `closeText`; `updateSummary(count, {width, height})` sets the headline. `ModalSVG` adds `cd-lightstage` (light plot, because cut-file artwork is usually black, and the measures keep their normal colours) with its tools floating over the drawing (`.cd-tools`); it only shows "Save changes" when opened from an SVG Cut File card. Its `borrowFields` tags each borrowed field with `data-cd-role` (select / search / check / input / box / group), which lays the panel out as a two-column grid; Sheet borrows its four filter dropdowns individually (not their Filters box). The panel scrolls, the modal body never does. Options `eyebrow` (the headline caption) and `hint` (bottom bar); `markFieldRoles(container)` lays out a box of `*_Infield` fields as the two-column grid (role `wide` spans the row). A viewer that isn't a DragZoomSVG (`ModalNestCut`'s own viewBox zoom, the 3D camera) calls `setViewControls({zoomBy, fit, zoomPercent})` so the bottom bar's −/+/Fit/% drive it, and `refreshZoomLabel()` after it zooms. The 3D Fit/Reset fits the model's bounding sphere with no distance cap and moves the camera clipping planes to suit (big signs used to be clamped at ~5 m). **ModalSVG tools:** the Selection marquee selects every shape it touches (bounds, then sampled outer/hole outlines vs the box, else the box centre inside the fill and not in a hole), highlights them live (`.SVGSelectPreview`) with a count bubble, and leaves clicks (< 4 px) to the path toggle. The **+ Add** tool opens a spiral of Circle / Rectangle / Square / Rounded rectangle after a 0.5 s hold (a tap stops drawing or picks the last shape again). Rounded rectangles keep `data-rr-x/y/w/h/r` (viewer only: stripped on export and cleared by a scale change) and show a corner handle (`#roundRectWidget`, an export overlay id) that sets the radius with an "R n mm" label. "Apply calculated scale" only shows when there is a calculated scale. **Editing tools (only when opened from an SVG Cut File card):** a Combine and cut section (Merge / Minus front (back shape less the rest) / Exclude / Intersect on the selected shapes) and a Knife tool (a dragged line cuts every shape it crosses right through, selected or not; a line that stops inside a shape leaves it alone). A click (no drag) on empty drawing or inside a hole deselects everything, with no tool or the Select / Move / Knife / Delete tool (`#trackBackgroundClick`). Both run on polygons via polygon-clipping (curves flattened to 0.05 pt, so results are straight segments) and rebuild each result as a `#newPathGroup` (outer + `#fffffe` holes, like the split compound paths). The Text tool types live `<text class="tsvg-livetext">` in `#liveTextGroup` (amber, not a shape; `refreshElementStyles` leaves its size alone) and urges **Convert to outlines** (a banner when typing finishes). Conversion uses opentype.js (`@require`): the installed Windows font via Chrome's Local Font Access (`queryLocalFonts`, needs a click and asks permission once), else the same-width open font from jsdelivr fontsource (Arimo / Tinos / Cousine). Save converts any text left and refuses to save if it can't. Folded sheets are drawn with `TSVGRectangle`'s `notch`/`notchSides` (square corner cut-outs, a polygon) where two folds meet, and the fold depth is read live from Sheet's Return Depth input.

---

## Corebridge QuickPrice page notes
- Older server-rendered/Knockout-style page with legacy libraries: `jquery-1.7.2`, Bootstrap, jGrowl, jQuery UI autocomplete, knockout-3.0.0, knockout-sortable.
- Product rows: `div[class^="ord-prod-model-item"]` (ids `ord_prod_model_item_<Index>`).
- Part rows: `div[id^="ord_prod_part_"]` (ids `ord_prod_part_<productIndex>_<partIndex>`).
- Part headers use `.ord-prod-part-header`; product headers use `.ord-prod-header`.
- Part description inputs: `.txtPartDescription`. Part expand/collapse controls: `.partExpander`.
- Product footer actions are attached under `.ord-prod-footer`.
- The page contains many hidden help/detail blocks and icon-driven controls, so DOM customizations should use scoped selectors and avoid broad global changes.
- The code gets Knockout context from rendered DOM nodes via `ko.contextFor(...)`. Keep that pattern when integrating with quote rows.

### Knockout cheat-sheet (verified on the live page)
- **Product VM:** `ko.contextFor(productEl).$data`
  - Observables / computeds: `Parts()`, `Qty()`, `TotalPrice()`, `PartTotals()`, `Description()`, `LineItemOrder()`, `ProductSummary()`.
  - `Index` is a plain number (the internal id).
- **Order VM:** `ko.contextFor(productEl).$parent` (not `$root`)
  - Collections and totals: `OrderProducts()`, `SubTotalPrice()`, `TotalPrice()`.
  - **`OrderSummaryPriceNewSubtotal()`** is the computed behind `#newSubtotalValue` and returns a formatted string like `"$0.00"`.
  - Also holds `AvalaraDocCode`, which is reused to store quote time.
- **Part VM:** `ko.contextFor(partEl).$data`
  - Observables: `Quantity()`, `Width()` / `Height()` (**inches**), `WidthNumeric` / `HeightNumeric`, `PartDescription()`, `PartText()`, `PartNotes()`, `ModeId()`, `GetPartHeader()`.
  - Plain values: `Part.DetailedName`, `Index`.
  - Methods: `SavePartEvent`, `CloneEvent`, `RemovePartEvent`.
  - `ProductPartModifiers` is a **plain array**, not observable.
  - Most `Calculated*` totals (`CalculatedPartTotalRetailTotal`, `CalculatedBasePartCostEach`, …) are **plain numbers, not observables**, so you can't subscribe to them. Re-read them on each tick.
- **Part cost labels:** `span[id^="viewModeLblPartTotalCostTotal_"]` only bind `attr:id`. Their text is written by page JS, so reading the DOM there is correct (use `textContent`).
- **Ids use the internal `Index`, not display order.** Convert with `getRealProductNo` / `getRealPartNo`.
- **Idle/save state:** `isLoading()` (a visible `body > div.upForLinks` or per-product `div.loading`), `OrderInitialize.OrderInformationAjaxInProcess`, and `unsafeWindow.jQuery.active`.

---

## Performance rules for the hot path
Anything called from `tick()` (every 800 ms, scaling with the number of parts):
- **Must not add event listeners.** Register them once, outside the tick, and use delegation where possible.
- **Must not re-parse unchanged data.** Cache by the source string (e.g. serialized envelopes in part notes).
- **Must skip DOM writes when nothing changed.** Use `setTextIfChanged` / `setStyleIfChanged` / `setHtmlIfChanged` (Common.js). Don't rebuild rows with `.html()` / `innerHTML` every tick.
- Use `textContent`, not `innerText`, for reads. `innerText` forces layout.
- In loops, read everything before writing anything, to avoid layout thrash.
- Use one marker (class / `data-*`) to tell whether an element is already decorated, instead of many `querySelectorAll(...).length == 0` checks.

## Waiting on Corebridge
- Don't add new inline `setInterval` polls or fixed `sleep()`s to wait for Corebridge.
- Use the shared wait helpers in Async_Functions.js: `waitUntil(conditionFn, {interval, initialDelay, timeout, label})`, `waitForCorebridgeIdle()` and `waitForConfirmDialog()`. They time out (60 s by default) with a Toast, so a failed AJAX call can't hang a menu forever.
- **Straight after triggering a Corebridge action** (`OrderStep2.*`, `SavePartEvent`, …), keep the default `initialDelay` (= `sleepMS`). Corebridge may show its loading state asynchronously, so an immediate check can see "idle" before the request starts. Use `initialDelay: 0` only when the wait follows another wait.
- **Before saving a part**, use `waitForCorebridgeRequestsIdle()`: the idle checks above plus the page's `jQuery.active === 0`. Setting qty/size fires Corebridge repricing requests that `isLoading()` / `isSaveInProgress()` don't see, and while they run Corebridge refuses the save ("waiting for a process to finish to save part"). `savePart` does this, and logs a `[TamperScript savePart]` warning if nothing changed after the save.
- Look up predefined part/product ids with `getPredefinedIdByName(list, name, kindLabel)`. It shows a clear "not found" Toast instead of throwing a TypeError.
- The remaining fixed sleeps (trailing `sleep(sleepMS)` after waits, `setPartDescription`'s pre-sleep, and `openPart`'s 100/100/200/200 ms with a double `ModeId(1)`) look like workarounds for Corebridge render races. Only remove them after testing live.
- Startup data: `loadStartupData()` (Main.js) starts the three requests in parallel but processes them, and fires their `loaded…` events, in the original order. The `loadedPredefinedParts` handler needs the quick products first.
- Prefer acting on Knockout view-models / `OrderStep2.*` page functions over simulating clicks.

## SVG cut files
- **Units:** 1 SVG user unit = 1 pt (`svg_DPI = 72`; `svg_pixelToMM` / `svg_mmToPixel`).
- **Import:** `SVGCutfile` keeps the file as loaded (`#svgFileOriginal`, which is what the menu state saves) and runs it through **`svg_normalizeImportedSvg(text, {scale})`** (SVG_Common.js) into `#f_svgFile`. The calculations, the visualiser, the 3D viewer and the created part all use `#f_svgFile`.
  - The normaliser keeps geometry only, inlines `<style>` rules, makes paints solid, bakes transforms (ignoring `#mainGcreatedByT`, which holds view state), and moves the artwork to 0,0 with a fitted `viewBox`. Illustrator Save As and Export As then come out identical.
  - It marks the result `data-tamper-normalized="1"` and `data-tamper-scale`, so normalising again with `scale: "auto"` is a no-op.
- **Scale:** the real size comes from `width`/`height` vs `viewBox`. Illustrator **Large Canvas** files (artboard > 227 in / 5.77 m) are written at 1/10, with `width`/`height` 10× the `viewBox`, so Auto applies ×10.
  - This is only detectable when the SVG has `width`/`height`. Illustrator's "Responsive" option strips them, and then a Large Canvas file is byte-for-byte indistinguishable from a normal one. The normaliser returns `scaleIsAmbiguous: true` with `widthMm`/`heightMm`, and SVG Cutfile asks once per file ("4.07 m × 1.73 m (x1)" or "40.7 m × 17.3 m (x10)"). The answer is stored as the card's explicit Import Scale. Never auto-guess this: a 10× error goes straight into the quote.
  - `onFileChange` numbers each run (`#fileChangeRun`) so a slower, older area calculation (web worker) can't overwrite a newer one.
  - mm/cm/in widths (e.g. Inkscape) are also converted correctly.
- **Compound paths:** `svg_formatCompoundPaths` splits paths with `svg_splitPathIntoSubpaths`, which works on absolute data, so it handles relative `m` after `z`. `svg_classifySubpaths` makes a subpath a **hole only if it sits inside an odd number of the others**, so separate pieces such as the dot and stem of an "i" are outer shapes.
- **Holes are see-through only in the viewer:** a split compound path stores each hole as an `.innerPath` filled `#fffffe` (that is what's saved, nested and calculated on). `DragZoomSVG.refreshHoleMasks()` gives each outer shape a mask cutting its holes out (rebuilt by a MutationObserver when shapes change) and CSS on `svg.tsvg-holemasks` draws the holes unfilled, so they show whatever is behind. Anything that reads the viewer's SVG back must go through `DragZoomSVG.stripViewOnly()` (`svgFile`, `unscaledSVGString` and `ModalSVG.buildExportSvgMarkup` do).
- **Measures need `#pathGroup`:** ModalSVG's overall/individual measures, areas and stats are drawn around the `#pathGroup` that `splitCompoundPaths` builds. Any viewer of a part's SVG (e.g. the part preview in ProductComponents) must open it with `convertShapesToPaths: true, splitCompoundPaths: true`. That is safe for already-processed SVGs.
- **Stored Join Helper drawings** (Sheet/Vinyl via `createDimensionParts(..., {svgString: visualiser.unscaledSVGString})`) contain baked `TSVGMeasurement` groups (`data-tsvg-measurement="1"`; older parts are unmarked) and keep their geometry in **mm**, with an mm→pt scale on `#mainGcreatedByT` that the viewer's pan/zoom discards. Open any stored part SVG through **`svg_prepareStoredSvgForViewer`**, which **keeps** those per-sheet / per-drop measures (marking unmarked older ones) and bakes the unit scale. Label positions are moved and the label text isn't scaled, because the viewer sizes text for the current zoom. The stored notes stay unchanged.
  - **Only split pieces keep stored measures:** `svg_removeRedundantStoredMeasures` (called by `svg_prepareStoredSvgForViewer`) drops any stored measure that spans a whole piece group (pieces within 500 mm of each other; the Join Helpers draw separate sizes 1000 mm apart). A single unsplit panel then shows only the viewer's scalable overall measure, and a split panel keeps its per-sheet / per-drop measures.
  - **Annotations are never shapes:** `svg_isMeasurementAnnotation(el)` (anything inside `SVG_ANNOTATION_SELECTOR` = `[data-tsvg-measurement]` or `[data-tsvg-reference]`) is skipped by `svg_convertShapesToPaths`, `svg_formatCompoundPaths` (which also must not delete those groups) and `DragZoomSVG.initPathElement`. So they're kept and drawn, but don't count in stats or overall bounds.
  - **Vinyl Join Helper drawings:** the panel is a dashed `data-tsvg-reference` outline under the vinyl, and the vinyl drops are `data-tsvg-translucent` (`svg_formatCompoundPaths` keeps their opacity instead of forcing 1). `svg_prepareStoredSvgForViewer` marks older parts the same way: an unfilled `TSVGRectangle` (it writes a `use-pattern` attribute) becomes the reference, and one with opacity < 1 becomes translucent. Stats therefore count the vinyl only.
  - `ModalSVG.addOverallMeasures` pushes the overall measures out past any stored annotations (`getStoredAnnotationClearance`). The measured value still comes from `#pathGroup` only.
- **ModalSVG scale:** it always opens at 1×, because the geometry is already final. "Save Changes" bakes the scale into the paths and removes `data-base-d` / `data-original-*-mm`. Never reintroduce a session-wide "last used scale".
- To test SVG changes without the browser extension, run headless Edge through the `puppeteer` package in `../SignScheduler/node_modules`, loading the same CDN libraries as the `@require`s plus the repo files concatenated.

## SVG nesting (Nesting/)
- **Engine:** `Nesting/engine/` is a C++17 raster nester, built two ways (see `Nesting/engine/README.md`).
  - `./build.sh wasm` generates **`Nesting/NestWorker.js`** (`@resource NestWorker`, a Web Worker with the wasm embedded). It's committed; never edit it by hand.
  - `nest-server.exe` is an optional local helper on `127.0.0.1:47811`. It isn't committed.
- **Browser side** (in the quote bundle after `ModalSVG3DViewer.js`):
  - `NestGeometry`: SVG → mm polygons (outer + holes), with identical shapes grouped.
  - `NestEngineClient`: local helper via `GM_xmlhttpRequest` (needs `@connect 127.0.0.1`), otherwise 2–4 WASM workers. Results are cached by request.
  - `ModalNest`: settings, preview, per-sheet cut-file download, plus `summarise()` / `layoutSvg()`.
- **Integration:**
  - `SVGCutfile` Material Usage **Method 3** publishes `nest: {parts, copies, settings}` in its subscriber data.
  - `Sheet.UpdateFromInheritedData` nests those parts asynchronously at its own sheet size (0/180 only when Has Grain), then replaces that entry's inherited size with whole sheets. Until the result arrives it falls back to the equal-area QWHD.
    - **Except `useOverallSVGSize` sheets** (Menu3D's CORFLUTE POUNCE install templates): they always take the whole overall SVG size, never a nest.
- **Install-template pounce** (`Sheet.pounce = true`; Menu3D's seven CORFLUTE POUNCE cards set it):
  - Size: the SVG card's overall size + `Sheet.pounceBorderMm` (20) on every side, one panel per SVG card, never nested; split into sheets by the join method as usual.
  - Cut-outs: `NestGeometry.outerMostShapes(svgText)` (cached) = each shape's outside edge, without holes and without shapes inside another shape's outline. SVGCutfile publishes it lazily as `getOuterMostShapes()` in its subscriber data, so only pounces pay for it.
  - Laser: the pounce defaults to Laser (`preferredCuttingMachine ?? "laser"`). `UpdateOutputTable` replaces the SVG card's path length/count with the outer-most outlines: `cutPathLength` = panel perimeters (if `sheetPerimeterIsCut`) + outline lengths, `numberOfCutPaths` = outlines + panels.
  - Drawing: `Sheet.pounceSvg()` (panel with the outlines as holes, sheet joins as red `data-tsvg-reference` lines, an annotation label) goes in the created part's notes instead of the Join Helper drawing, wrapped like the stored drawings. The panel is `data-tsvg-translucent` because the viewer draws shapes over annotations, which hid the join lines. **View Pounce** (appended after the Auto-pick tick) opens it the way the part's SVG button will.
  - The card's Join Helper (`ModalSheetJoins`, the Visualiser button) draws the same cut-outs: `Sheet.UpdateVisualizer` passes `setCutOuts([...per inherited size])` (rings in pounce coordinates from `Sheet.#pounceCutOutRings`, shared with `pounceSvg`). Each sheet piece draws the part of each cut-out on it, split at the joins with polygon-clipping, so it follows Flip and the view gaps; the split paths are cached because `draw()` runs on every pan/zoom.
  - `isPounce` falls back to the card label "CORFLUTE POUNCE" for menus saved before v10.691. Sheet now saves `{pounce, useOverallSVGSize, sheetPerimeterIsCut, preferredCuttingMachine}` with the menu state (`getSerializedState`), because a restored card is built without the menu's `propertiesToAssign`.
  - `Sheet.Create` waits for running nests and stores the nested layout in the part notes.
    - It's built with `ModalNest.layoutSvg(result, parts, {forViewer: true, storedPart: true})` so the part's **SVG** button viewer (via `svg_prepareStoredSvgForViewer`) shows it right: the sheet outlines and used-length lines are `data-tsvg-reference`, each "Sheet N of M - W x Hmm - ..." label is in a `data-tsvg-measurement` group, and the parts have no `vector-effect` (the viewer sizes strokes for the zoom itself). So only the nested shapes count in the viewer's stats and overall measures. Without `storedPart` (the Nest window preview) the sheets stay grey-filled.
    - Layouts stored before v10.689 (unmarked `<g data-sheet>` groups) are marked the same way by `svg_prepareStoredSvgForViewer` (step 1d), and the quote-review hover preview (`ProductComponents`) runs nested layouts through it too.
    - It only replaces the Join Helper drawing when one nest feeds that sheet line (`#currentNests.length === 1`, or one larger-sheet nest); with two or more SVG cut files feeding one Sheet, the part keeps the Join Helper drawing.
- **Sheet choice and oversize shapes** (`Nesting/NestSheetPicker.js`, over `predefinedParts_obj`):
  - Sheet's **Auto-pick sheet** tick (on by default; a trusted click on the material dropdown or filters turns it off) runs `NestSheetPicker.baseSheet`. With a Vinyl card under the Sheet, that picks the cheapest stocked sheet of the same material/thickness/size, any finish (ACM 3 mm → Primer 2440×1220). Otherwise it only swaps unstocked → stocked, same finish.
  - Parts the engine reports as `"larger than every sheet"` go on `NestSheetPicker.largerSheetFor` (same material/thickness; any finish if Vinyl/Painting covers it or the sheet is Primer, else the same colour family). That's a second nest job, and its QWHD rows carry `sheetOverride {name, width, height}`. `UpdateOutput` cuts those rows against that sheet, `#outputSizeTableData[i][7]` holds its part name, and `Create` makes one material line per sheet.
  - Ranking: stocked, then $/m² (`NestSheetPicker.PRICE_KEYS`; the real PartGridEntries price key isn't confirmed yet), then Primer < white < black < others, then the smaller sheet.
  - **Cut into pieces:** `ModalNestCut` draws straight cut lines (each extended across the part).
    - **Job sheet sizes:** the window lists the card's sheet (always used) plus the other sizes of its material (`Sheet.getJobSheetSizes()`) as tick boxes. Ticked sizes are saved for the whole SVG card in SVGCutfile's hidden `#f_nestJobSheets` (JSON `[[w,h],...]`, appended last, saved with the menu state) and published as `nest.jobSheets`. `Sheet.#nestedSizesFor` nests each shape too big for the card's sheet on the **smallest ticked size that fits it** (`#jobSheetEntries` resolves sizes to this material's best sheet part), even with Auto-pick off; anything left falls back to Auto-pick's larger sheet. A nest can therefore have several larger sheets: `entry.extras[]` (`entry.extra` = the first, for ModalNest). `pickLargerSheet(parts, settings, {jobSheets, tickedOnly})` prefers a ticked size too, so the Nest window previews the same sheet.
    - Pieces are green on the card's sheet, blue on a larger ticked sheet ("on 3050x1500" in the label), red when no ticked sheet fits.
    - **Suggest Cuts** (`NestGeometry.suggestCuts(part, w, h, rotation, {sheets, method})`): a grid of cuts over the ticked sheets' usable sizes, each piece may go on any of them; fewest pieces, then least sheet area, then fewest cuts. Method dropdown (remembered with `GM_setValue`): **Even joins** (equal pieces) or **Full sheet + offcut** (full-sheet pieces, the remainder last).
    - **Sheet margin defaults to 0** (`NestEngineClient.defaultSettings`) so joins can use the full sheet (2440, not 2420); the engine places a part that exactly fills a sheet. A remembered 10 (the old default) is reset to 0 once in `loadSettings` (`marginV2` flag; `saveSettings` always sets it, so a margin chosen later sticks). `suggestCuts` has no extra safety allowance: pieces go right up to the usable size (rounded to 0.01 mm).
    - Overall width (below the part and any sheet outline) and height (left) measures, sized in screen pixels like the labels.
    - Its viewer zooms (wheel, +/-/Fit) and pans (right- or middle-drag) by changing the `viewBox`; `#toLocal` uses the screen CTM, so cutting works at any zoom. Text and handles are sized in **screen pixels** by `#applyViewScale` (on zoom, pan, resize via ResizeObserver, and every redraw). Piece labels also shrink to fit their own piece (turning upright for tall thin pieces) and hide below 7 px, so they never overlap; zoom in to read them. While a cut is dragged, the line moves at once and the pieces/labels redraw once a frame (`#scheduleRedraw`). `NestGeometry.splitPart` splits with **polygon-clipping** (`@require` from jsdelivr). Lines are stored per shape signature in SVGCutfile's hidden `#f_nestCuts` (JSON, saved with the menu state), and `getNestParts()` returns the pieces (ids `p3c0`, `p3c1`...).
  - The last sheet is charged as a strip by default (`lastSheet: "used"`).
- **Nest window controls:** the Nest button row sits straight inside the settings panel (`.cd-inspector > .cd-runrow`, sticky, so it stays at the top while the panel scrolls). Any change to a setting or a shape quantity (not Charge Last Sheet As, which only re-prices) turns it into a pulsing **Re-nest** until the next run. Search Time has a **Custom...** option with a seconds field (0.2-120 s); a saved time that isn't a preset reopens as custom. The engine stops early after 60 layouts in a row without improvement, so `NestEngineClient.#useFullTime` runs fresh rounds (new seeds, best kept) until the time is used whenever it is over the Normal 1.5 s (Thorough, Custom); Quick/Normal still end early on small jobs.
- **SVG Cut File card File box** (`SVGCutfile.#styleFileBox`): dark style scoped to `.ts-svgfile` (its own `--ts-*` variables, since the card sits on the light page): the file input is restyled with `::file-selector-button`, the SVG text area and Import Scale in place (they keep their DOM paths), and Visualiser / 3D Viewer sit side by side in `.ts-viewrow`, appended after every saved field. Their icons are inline SVG (`#ICON_VISUALISER`, glasses with a glint that sweeps across the lenses on hover only, and `#ICON_3D`, a cube that turns on hover). `ModalSVG3DViewer.button` exposes its button; `setButtonVisible` clears `display` rather than setting `block`.
- **Nest window Apply** (`SVGCutfile.applyNestSettings`, also from the Sheet's Nest Layout) saves everything the window used: the visible settings, copies (`#f_qty`), plus the hidden `#f_nestExtra` JSON `{qty: {"partId|shapeSignature": n}, resolution, timeMs}`. `getNestParts()` applies those quantities. The Sheet then builds the identical request, so `NestEngineClient`'s cache returns the window's own result instead of re-nesting. Anything the window changes must go through here, or the card will nest something different from what the window showed.
- **UI:** the Nesting (Method 3) settings box (`#f_nestContainer`) only shows while Method 3 is ticked (`#updateNestVisibility`, run from `UpdateFromFields`). The Method 3 tick shows `Images/Icon-Nested.svg` (`@resource Icon_Nested`, the A/B/C letters of Icon-BoundingArea laid out by the engine; the used length is hatched red (what is charged, like the other method icons) and the offcut after the dashed line is left empty; it only loads once it's on GitHub `main`, like every icon). While a nest runs, the Sheet's status and the Nest window show the `Loader` spinner, and the window's Apply is disabled. The Sheet's spinner is a `<span>` inside the status `<p>`, so it doesn't shift the saved DOM paths of the fields after it.
- The new fields sit **after** the existing ones in their containers, so saved menu states still restore by DOM path. Keep it that way.

## Travel and fuel (Menus/LHS_Menu/MenuMap.js, the "Travel" menu)
- **Travel:** `Create()` adds or updates an `Install - IH` part described **`TRAVEL [Automatic]`** on each included product, splitting (km × 2 × mobilisations + packing time) by Split Equally or by $ share. Products excluded by the product list, EWP/artwork, or $0 have it removed.
- **Fuel** rides on the same per-product share: a **`Fuel - Diesel 1L`** part (id 2475) described **`FUEL [Automatic]`**, plus a calculation note in the part notes. It's added, updated or removed wherever travel is, and removed when "Add Fuel" is off.
  - The part uses a custom pricing template (103): **`[Part Rate] × [Total Quantity] × [Litres]`**. So qty stays **1**, and the litres (trip km × L/100km ÷ 100 × share) go into the template's Litres variable (VariableId 112) with `setFuelLitres`. Like the other template fields, the price only recalculates on `savePart`.
  - Template inputs are `#data_id_<Id>`, and `Id` is the template VariableId (112) only on a **newly added** part. On a saved and reloaded part it's the saved value's own id (e.g. `data_id_611269`). So look the input up with `getPartTemplateVariableInput(productNo, partNo, variableId)`, which also matches `ko.dataFor(input).VariableId`. The fixed `#data_id_N` selectors in `Field` (paint, router, …) only work on parts added in the same session.
  - The $/L is the part's own **Part Rate**, set in Corebridge. The menu has no price box. L/100km (default 11, Ford Ranger 3.2L real-world loaded) and the Add Fuel tick are remembered with `GM_setValue` (`travelFuel_*` keys).
- "Price excluding travel" (for the $ split and the $0 check) excludes **both** the travel and fuel part prices.
- `ProductComponents.partInfoTick` renders both `TRAVEL [Automatic]` and `FUEL [Automatic]` descriptions locked and blue.
- **Coverage warning:** `MenuMap.coverageTick()` (a `tick()` step) shows a pulsing yellow triangle (`.lhsMenuTravelWarning`, CSS in `Styles_Sales.css`) on the LHS "Travel" item when the quote's travel is short of the trip by `TRAVEL_SHORTFALL_ALLOWANCE_MINS` (10) or more. Needed = (stored one-way mins × 2 × mobilisations) + packing, from the KO storage the menu writes on Set As Install Address / Create; no stored travel time = no warning. Quote travel = every part's "Travel IH" modifier (+ "Travel IH (ea)" × part qty), read from the part VMs' `ProductPartModifiers[].Variables()` (Minutes/Hours/Days (8h)), not the DOM, so collapsed parts count. Too much travel doesn't warn. The tooltip gives the figures.
- **Dump Remaining Travel Into Item(s)** (footer, with an item-number field: `6,7` or `6-8`): for items added after the customer agreed the travel. Remaining = (menu's one-way mins × 2 × mobilisations + packing) − `getQuoteTravelMins()`. A modal lists each item (value excl. travel+fuel, travel already on it, both splits) and applies **Split Evenly** or **Split By $ Percentage** (`MenuMap.splitMinutes`, 0.01 min, rounding on the last item; all-$0 splits evenly) to those items only: the minutes are added on top of an existing `TRAVEL [Automatic]` part's "Travel IH" total (its rate kept), or a new one is added. Every other item is left alone. Fuel isn't touched. Stores the travel figures (not the address) in KO storage so the coverage warning clears. `Create` still re-splits the whole quote.

## Investigating the live page
- QuickPrice: `https://sar10686.corebridge.net/SalesModule/Estimates/QuickPrice.aspx` (the bare `/QuickPrice` URL without `.aspx` errors).
- Browser inspection is **read-only by default**: read the DOM, `ko.contextFor(...)` view-models, network and console. **Never** save, add/delete parts or products, or click confirm dialogs unless the user explicitly asks.
- Handy check for tick churn: attach a `MutationObserver` to `document.body` for ~8 s on an idle quote. It should be close to zero.

## Secrets
- Don't add API keys or tokens to the repo. Some are already committed and should be rotated: the Google Maps key in `GoogleMap/GoogleMap.js`, `API Key for Convertio.txt`, and the bearer token in `spandexcharts.html`.

## Definition of done
- The change is scoped, follows the standards above, and doesn't break existing menus/flows.
- `@version` has been bumped by 0.001 in `LocalIncludes.txt`, and `TamperStart.js` has been regenerated to the same version.
- Tested on the live QuickPrice page when possible, or the user has been told exactly what to test.
