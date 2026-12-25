/**
 * 3D view of a lightbox, built from the real extrusion profiles. Opened by the "3D viewer" button under the Box preview
 * (LEDBoxPreview), from the same box that drawing shows.
 *
 * A profile is an outline in mm: [depth from the back of the extrusion, distance in from the outside of the box]. Sides are the
 * profile run along each edge with mitred corners. One side is built facing the front; the rear of a double-sided box is its mirror image.
 */
class ModalLightbox3D extends ModalJoinHelper {
      /** traced from "Signarama Springwood SS Lightbox Extrusion v2", "SS Flexface V6" and "Gussets.ai" (1:1) */
      static #PROFILES = {
            acrylicBox: "M5 2L31 2L31 23L31 25L33 25L84.91 25L86.91 25L139.9 25L141.9 25L141.9 23L141.9 3.6L141.9 1.6L125 1.6L125 0L0 0L0 2L3 2L3 44L5 44L5 2ZM139.9 3.6L139.9 22L86.91 22L86.91 2L123 2L123 3.6L139.9 3.6ZM33 22L33 2L84.91 2L84.91 22Z",
            //70x40x1.6 aluminium angle: the 40 leg outside the wall, the 70 leg across the front over the banner's edge
            bannerCap: "M150 0L110 0L110 1.6L148.4 1.6L148.4 70L150 70Z",
            acrylicCap: "M150 0L148.4 0L125 0L125 1.6L148.4 1.6L148.4 25L150 25L150 0Z",
            flexBox: "M146.24 4.98C111.9 40.36 93.94 40 93.94 40L81.46 40L81.16 39.74C80.93 39.55 80.58 39.56 80.36 39.77L80.12 40L68.32 40L68.02 39.74C67.78 39.55 67.44 39.56 67.22 39.77L66.98 40L59.79 40L57.79 40L57.17 40L56.87 39.74C56.64 39.55 56.29 39.56 56.07 39.77L55.83 40L40.92 40L40.62 39.74C40.39 39.55 40.04 39.56 39.82 39.77L39.58 40L34 40L32 40L32 38L32 12.5L6.5 12.5L6.5 48.5L6.25 48.8C6.05 49.03 6.06 49.38 6.27 49.6L6.5 49.84L6.5 60L4.5 60L4.5 4L0 4L0 2L29 2L31 2L36 2C36 2 37.45 2 37.45 2L39.26 2L39.58 2L39.88 2.25C40.11 2.45 40.46 2.44 40.68 2.23L40.92 2L46.5 2L48.5 2L48.5 2.35L48.5 2.72L48.5 2.86L48.5 3.02L49.88 4.4C50.04 4.56 50.04 4.81 49.88 4.97L48.5 6.35L48.5 20.5L62.5 20.5L62.5 20.01C62.09 20.01 61.75 19.68 61.75 19.26C61.75 18.85 62.09 18.51 62.5 18.51L62.5 18.02C62.09 18.02 61.75 17.68 61.75 17.27C61.75 16.85 62.09 16.52 62.5 16.52L62.5 16.02C62.09 16.02 61.75 15.68 61.75 15.27C61.75 14.86 62.09 14.52 62.5 14.52L62.5 14.03C62.09 14.03 61.75 13.69 61.75 13.28C61.75 13.28 61.75 13.28 61.75 13.28C61.75 13.28 61.75 13.27 61.75 13.27C61.75 12.86 62.09 12.52 62.5 12.52L62.5 12.04C62.09 12.04 61.75 11.71 61.75 11.29C61.75 10.88 62.09 10.54 62.5 10.54L62.5 10.06C62.09 10.06 61.75 9.72 61.75 9.31C61.75 8.89 62.09 8.56 62.5 8.56L62.5 8.07C62.09 8.07 61.75 7.73 61.75 7.32C61.75 6.91 62.09 6.57 62.5 6.57L62.5 6.35L61.12 4.97C60.96 4.81 60.96 4.56 61.12 4.4L62.5 3.02L62.5 2.89L62.5 2.71L62.5 2L64.5 2L66.98 2L67.28 2.25C67.51 2.45 67.86 2.44 68.08 2.23L68.32 2L70.79 2L72.79 2L72.79 4L72.79 4.5L72.79 20.5L122.52 20.5C123.65 20.5 124.74 20.12 125.62 19.41C131.03 15.11 136.06 11.65 143.11 3.95C143.66 3.36 144.38 3 145.19 3C145.79 3.05 146.29 3.5 146.38 4.09C146.44 4.45 146.41 4.81 146.24 4.98ZM120.69 22.5L71.79 22.5L70.85 22.5L70.79 22.5L70.79 4L64.5 4L64.5 22.5L63.8 22.5L62.5 22.5L48.5 22.5L48.5 38L90.79 38C93.29 38 95.88 37.8 98.21 36.92C103.23 35.02 112.83 30.13 121.18 23.99C121.82 23.52 121.49 22.5 120.69 22.5ZM46.5 4C46.5 4 34 4 34 4L34 5.26L34 38L46.5 38L46.5 4ZM32 4L6.5 4L6.5 10.5L32 10.5Z",
            flexCover: "M148 7L148 2L60.7 2L60.7 5.25L60.87 5.43C61.04 5.61 61.04 5.9 60.87 6.07L60.7 6.25L60.7 11C60.7 11 60.73 12.53 59.02 13.83C58.99 13.86 58.95 13.89 58.91 13.91C58.82 13.96 58.72 14 58.6 14C58.27 14 58 13.73 58 13.4C58 13.18 58.11 13 58.28 12.89C58.31 12.87 58.36 12.85 58.39 12.84C58.66 12.69 59.34 12.21 59.5 11L59.5 2L51.5 2L51.5 11C51.66 12.21 52.34 12.69 52.61 12.84C52.65 12.85 52.69 12.87 52.72 12.89C52.89 13 53 13.18 53 13.4C53 13.73 52.73 14 52.4 14C52.29 14 52.18 13.96 52.09 13.91C52.05 13.89 52.01 13.86 51.98 13.83C50.27 12.53 50.3 11 50.3 11L50.3 6.25L50.13 6.07C49.96 5.9 49.96 5.61 50.13 5.43L50.3 5.25L50.3 2L48.5 2L0 2L0 0L39.71 0L39.95 0.14C40.13 0.25 40.35 0.25 40.52 0.15L40.79 0L67.11 0L67.35 0.14C67.52 0.25 67.74 0.25 67.92 0.15L68.19 0L150 0L150 1.6L150 7L148 7Z",
            flexSailtrack: "M75.21 4.18C75.62 4.18 75.95 4.52 75.95 4.93C75.95 5.34 75.62 5.68 75.21 5.68L75.21 6.15C75.62 6.15 75.95 6.48 75.95 6.89C75.95 7.31 75.62 7.64 75.21 7.64L75.21 8.11C75.62 8.11 75.95 8.45 75.95 8.86C75.95 9.27 75.62 9.61 75.21 9.61L75.21 10.07C75.62 10.08 75.95 10.41 75.95 10.82C75.95 11.24 75.62 11.57 75.21 11.57L75.21 12.04C75.62 12.04 75.95 12.37 75.95 12.79C75.95 13.2 75.62 13.53 75.21 13.54L75.21 14C75.62 14 75.95 14.34 75.95 14.75C75.95 15.16 75.62 15.5 75.21 15.5L75.21 16.55C75.21 17.38 75.88 18.06 76.71 18.06L82.07 18.06L82.43 18.43C82.62 18.61 82.92 18.61 83.11 18.43L83.48 18.06L88.08 18.06C88.9 18.06 89.57 17.39 89.57 16.57L89.58 13.56C89.58 13.56 89.58 13.56 89.58 13.56C89.58 13.56 89.58 13.56 89.58 13.56L89.58 13.51L89.58 13.5C89.61 9.94 92.5 7.06 96.07 7.06C98.5 7.06 100.61 8.39 101.72 10.36C102.09 11.01 101.62 11.81 100.88 11.81L100.84 11.81C100.47 11.81 100.14 11.6 99.96 11.29C99.07 9.78 97.33 8.83 95.4 9.11C93.41 9.4 91.83 11.04 91.6 13.04C91.3 15.76 93.42 18.06 96.07 18.06C97.73 18.06 99.18 17.16 99.96 15.83C100.15 15.5 100.52 15.31 100.9 15.31C101.63 15.31 102.1 16.1 101.74 16.74C100.62 18.72 98.51 20.06 96.07 20.06L75.21 20.06L74.72 20.06C73.88 20.06 73.21 19.38 73.21 18.55L73.21 18.06L73.21 4.06L75.21 4.06L75.21 4.18Z",
            gusset: "M30 3L5 3L5 40.65C5 41 5.12 41.34 5.31 41.64C5.64 42.14 5.83 42.74 5.83 43.39C5.83 44.66 5.1 45.77 4.03 46.3C3.39 46.62 3 47.3 3 48.02L3 75C59.89 75 106 52.62 106 25L35.79 25C35.06 25 34.37 25.29 33.82 25.77C33.11 26.38 32.14 26.7 31.09 26.51C29.78 26.28 28.72 25.22 28.49 23.91C28.3 22.86 28.62 21.89 29.23 21.19C29.72 20.63 30 19.94 30 19.21L30 3Z"
      };

      /**
       * How each extrusion goes together, mm. lip = how far the wall runs past the flange at the back; frameOverlap = how much of it covers
       * the reinforcing frame; wall = outside to the inner face of the outer wall; support = where the 25 mm supports sit in a single-sided
       * box; leg = double-sided: the LED panel lies on the front of the back flange (depth), held in by the inner wall, or on the supports
       * when there is no frame; seam = where the capping's side ends (depth) and how wide its front is, for the join lines; screwDepth = the middle of the capping's side, where it's screwed to the wall (flexface capping clips on); inset = the capping's thickness where it sits outside the wall (the box size is outside the capping);
       * inner = outside to the innermost wall; joiners = the RHS blocks across a join, in the extrusion's two hollows: size, wall, their middle in from the outside, their middles' depths (flexface: at its screw grooves); rivet = the line of rivets through the LED panel into the back flange, in from the outside (single- / double-sided).
       */
      static #BUILDS = {
            acrylic: {name: "SS 150D acrylic", box: "acrylicBox", capping: "acrylicCap", seam: {side: 125, front: 25}, screwDepth: 137.5, inner: 25, joiners: {size: 20, wall: 3, inset: 12, depths: [58.95, 105]}, rivet: [24, 37], depth: 150, lip: 3, frameOverlap: 3, wall: 2, faceAt: 141.9, support: {depth: 5.5, inset: 2}, leg: {depth: 5, panelInset: 26}},
            //a double-sided "flexface" box: its sides can't be reached to take flexface capping off, so it's the acrylic extrusion with a banner
            banner: {name: "SS 150D acrylic", box: "acrylicBox", capping: "bannerCap", seam: {side: 110, front: 70}, screwDepth: 130, inner: 25, joiners: {size: 20, wall: 3, inset: 12, depths: [58.95, 105]}, rivet: [24, 37], sailtrack: "bannerSailtrack", inset: 1.6, depth: 150, lip: 3, frameOverlap: 3, wall: 2, faceAt: 147, support: {depth: 5.5, inset: 2}, leg: {depth: 5, panelInset: 26}},
            flexface: {name: "Flexface 150", box: "flexBox", capping: "flexCover", seam: {side: 0, front: 7}, inner: 40, joiners: {size: 12, wall: 1.6, inset: 32, depths: [40.25, 56.5]}, rivet: [33, 33], sailtrack: "flexSailtrack", depth: 150, lip: 4.5, frameOverlap: 4.5, wall: 4, faceAt: 146.6, support: {depth: 6.75, inset: 12.5}}
      };

      /** the powdercoating page's colour for each coated part */
      static #COATED = {box: "#2f6fd0", capping: "#e8821e", frame: "#2f9e5b"};

      /** how much of a reinforcing frame's depth the two sides' lips cover, mm: overall depth = both sides + frame - this */
      static frameCover(extrusion) {return 2 * (ModalLightbox3D.#BUILDS[extrusion]?.frameOverlap ?? 0);}

      /** Lucide "file-down" (ISC), with PDF under it */
      static #ICON_PDF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11V4a2 2 0 0 1 2-2h7l5 5v4"/><path d="M14 2v5h5"/><text x="12" y="21.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" stroke="none" font-family="Arial,sans-serif">PDF</text></svg>';

      static #SUPPORT = {size: 25, wall: 3};
      static #PANEL_MM = 2;
      static #GUSSET_MM = 3;
      /** capping screws: how far in from each end, and the most they are apart */
      static #SCREW = {fromEnd: 25, spacing: 600, head: 4.5, headHeight: 2.2, shank: 2, length: 13};
      /** the face is this much smaller than the outside of the box on every side */
      static #FACE_SMALLER = 5;
      /** rivets through the LED panel: how far the first is from the box's edge, the most they are apart, the hole drilled for one, the least to the panel's edge, and to the middle of a pair of wires (the second only where there's no room for the first) */
      static #RIVET = {fromEnd: 50, spacing: 400, head: 5, headHeight: 1.6, shank: 1.6, length: 6, hole: 3.3, edge: 9, clear: [16, 12]};
      /** the LED panel is this much short of its opening at every edge (2 mm smaller overall), to allow for the welds moving */
      static #PANEL_GAP = 1;
      /** the bead of silicone along the top of every LED, in case its tape lets go */
      static #BEAD = {diameter: 5, waste: 1.1, cartridgeMl: 300};
      /** the slot in a double-sided banner box's LED panel round each gusset: its width, and how far in from the extrusion's outside it goes */
      static #SLOT = {width: 6, reach: 77};
      /** scrolling: how much a notch (100) zooms, the same as the SVG viewers, and the least distance it works from, so it never slows to a stop at a surface */
      /** least = the shortest distance a step of the wheel counts from, as a share of the whole box's, so zooming in never slows to a stop */
      static #ZOOM = {perDelta: 0.0017, least: 0.09};
      /** each transformer's groups are tinted in its colour */
      static #TRANSFORMER_COLOURS = ["#3b82f6", "#f59e0b", "#10b981", "#ec4899", "#8b5cf6", "#ef4444", "#14b8a6", "#a3a31a"];
      static #LED = {width: 66, height: 15, depth: 8};
      static #EXPLODE_MM = 320;
      /** how far apart a split box's pieces go */
      static #SEPARATE_MM = 300;
      /** how far mitred lengths come out from their corners, as a share of that; more on a box over #MITRE_BOX_MM, so the gaps still show */
      static #MITRE_APART = 0.15;
      static #MITRE_BOX_MM = 1500;
      /** a Wago's base above the panel: they're glued to it */
      static #WAGO_BASE = 0;
      /** where the supports go, once worked out */
      #supportPlaces = null;

      #spec;
      #build;
      #THREE;
      #renderer;
      #scene;
      #camera;
      #controls;
      #canvas;
      #message;
      #model;
      #measures;
      #resizeObserver;
      #reflections;
      /** the lights that cast shadows when they're on; the second is for the back of a double-sided box */
      #shadowLights = [];
      /** the graphics card is preparing the materials: nothing may be rebuilt or freed until it's done */
      #isPreparing = false;
      #panel;
      #frame = 0;
      #rebuildFrame = 0;
      #fitDistance = 0;
      /** a sphere round everything drawn */
      #bounds = null;
      #closed = false;
      /** draw on the next frame; nothing is drawn while the view is still */
      #needsDraw = true;
      #profileCache = {};
      #view = {explode: 0, cut: 0, separate: 0, peel: true, lit: true, measures: true, faceOpacity: 0.5, shadows: true, hidden: new Set(["groups"])};
      #inputs = {};
      /** part -> its tick box */
      #checks = {};
      /** the ticks the Wiring button changed, to put back after it */
      #ticksBeforeWiring = null;
      /** null when the box isn't lit */
      #wiring = null;
      /** each side's rivets, once worked out */
      #rivets = [];
      #gussetSpots = null;
      #fps;
      /** what the wheel is zooming towards: {x, y, time, distance} */
      #zoomPick = null;
      #exportButton;
      #isExporting = false;

      /** @param {object} spec the box given to LEDBoxPreview.setBox */
      constructor(spec) {
            super("Lightbox 3D viewer", 1, () => { }, {
                  path: "Quick Price / Lightbox", context: "3D viewer", eyebrow: "Overall size", pieceNoun: "side",
                  hint: "Drag to orbit \u00b7 Right-drag to pan \u00b7 Scroll to zoom", applyText: null
            });
            this.removeOnHide = true;
            this.shouldHideOnEnterKeyPress = false;//Enter in a field would close it
            this.modalOpaqueBackground.style.zIndex = "1004";
            this.#spec = {extrusion: "plain", frameDepth: 0, frameWidth: 0, bodyColour: null, hasFace: true, faceThickness: 4.5, isFaceACM: false, isLit: true, rows: 0, columns: 0, supports: null, frameMembers: null, gussets: null, bodyFinish: "Gloss", wiring: null, split: null, ...spec};
            //an unlit lightbox still has its ACM back
            this.#spec.hasPanel ??= this.#spec.isLit;
            //on the inner wall behind the 70 mm leg, its track towards the front; drawn with the flexface sailtrack's profile
            this.#profileCache.bannerSailtrack = this.#profile("flexSailtrack").map(outline => outline.map(([d, u]) => [d + 36, 45.1 - u]));
            this.#build = ModalLightbox3D.#BUILDS[this.#spec.extrusion] ?? this.#plainBuild();

            if(this.#spec.isLit && this.#spec.rows * this.#spec.columns > 0) this.#wiring = this.#planWiring();

            const holder = document.createElement("div");
            holder.style = "position:absolute;inset:0;background-color:#17181b;";
            this.#canvas = document.createElement("canvas");
            this.#canvas.style = "width:100%;height:100%;display:block;touch-action:none;";
            this.#message = document.createElement("div");
            this.#message.style = "position:absolute;inset:0;display:grid;place-items:center;color:#d0d0d3;font-size:13px;pointer-events:none;";
            this.#message.textContent = "Loading 3D viewer...";
            this.#fps = document.createElement("div");
            this.#fps.style = "position:absolute;top:8px;left:10px;color:#8f949c;font-size:11px;font-variant-numeric:tabular-nums;pointer-events:none;";
            this.#fps.title = "Frames drawn per second while the view moves";
            this.#exportButton = document.createElement("button");
            this.#exportButton.type = "button";
            this.#exportButton.className = "cd-button cd-iconbtn";
            this.#exportButton.style = "position:absolute;top:10px;right:10px;";
            this.#exportButton.title = "Export PDF: workshop drawings, cut list, router files and wiring";
            this.#exportButton.setAttribute("aria-label", "Export PDF");
            this.#exportButton.innerHTML = ModalLightbox3D.#ICON_PDF;
            this.#exportButton.disabled = true;
            this.#exportButton.addEventListener("click", () => this.#exportPdf());
            holder.append(this.#canvas, this.#message, this.#fps, this.#exportButton);
            this.stageElement.appendChild(holder);

            this.#buildPanel();
            this.#panel = this.stageElement.closest(".tsDarkModal").querySelector(".cd-inspector");
            this.#panel.inert = true;//until the box is there to change
            this.setViewControls({zoomBy: (factor) => this.#zoomBy(factor), fit: () => this.#fit(), zoomPercent: () => this.#zoomPercent()});
            this.updateSummary(this.#spec.sides, {width: this.#spec.width, height: this.#spec.height});
            this.#start();
      }

      /** a box whose extrusion isn't known: 2 mm walls, a return at the back and a 25 mm angle at the front */
      #plainBuild() {
            const depth = this.#spec.depth;
            this.#profileCache.plainBox = [[[0, 0], [depth - 1.6, 0], [depth - 1.6, 2], [5, 2], [5, 25], [3, 25], [3, 2], [0, 2]]];
            this.#profileCache.plainCap = [[[depth - 1.6, 0], [depth, 0], [depth, 25], [depth - 1.6, 25]]];
            return {name: "Plain 2 mm box", box: "plainBox", capping: "plainCap", seam: {side: depth - 1.6, front: 25}, inner: 2, rivet: [14, 14], depth, lip: 3, frameOverlap: 3, wall: 2, faceAt: depth - 1.6 - this.#spec.faceThickness, support: {depth: 5.5, inset: 2}, leg: {depth: 5, panelInset: 3}};
      }

      /** the z of a side's back edge: half the frame, less what the extrusion's lip covers of it */
      get #sideOffset() {return this.#spec.frameDepth > 0 ? this.#spec.frameDepth / 2 - this.#build.frameOverlap : 0;}

      get #totalDepth() {return (this.#build.depth + this.#sideOffset) * this.#spec.sides;}

      hide() {
            super.hide();
            this.#closed = true;
            cancelAnimationFrame(this.#frame);
            cancelAnimationFrame(this.#rebuildFrame);
            this.#resizeObserver?.disconnect();
            this.#controls?.dispose();
            if(!this.#isPreparing) this.#free();
      }

      #free() {
            if(this.#isExporting) return;//it's freed when that's finished
            if(this.#model) this.#clear(this.#model);
            if(this.#measures) this.#clear(this.#measures);
            //the browser only allows a few live WebGL views
            this.#reflections?.dispose();
            this.#renderer?.dispose();
            this.#renderer?.forceContextLoss();
            this.#renderer = null;
      }

      async #start() {
            let OrbitControls;
            try {
                  await injectSvg3DViewerImportMap();
                  this.#THREE = await import("three");
                  ({OrbitControls} = await import("three/examples/jsm/controls/OrbitControls.js"));
            } catch(error) {
                  console.error("[TamperScript] 3D viewer could not load three.js", error);
                  this.#message.textContent = "The 3D viewer couldn't load. Check the internet connection and open it again.";
                  return;
            }
            if(this.#closed) return;
            const THREE = this.#THREE;
            try {
                  this.#renderer = new THREE.WebGLRenderer({canvas: this.#canvas, antialias: true});
            } catch(error) {
                  console.error("[TamperScript] 3D viewer could not start WebGL", error);
                  this.#message.textContent = "This browser couldn't start 3D graphics (WebGL).";
                  return;
            }
            this.#renderer.debug.checkShaderErrors = false;//checking waits for the graphics card, with the page frozen
            this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            this.#scene = new THREE.Scene();
            this.#scene.background = new THREE.Color("#17181b");
            this.#camera = new THREE.PerspectiveCamera(40, 1, 1, 100000);
            this.#scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9099, 1.2), this.#camera);
            const key = new THREE.DirectionalLight(0xffffff, 1.3);
            key.position.set(0.5, 1, 0.8);
            const back = new THREE.DirectionalLight(0xffffff, 1.3);
            back.position.set(-0.7, 0.3, -1);
            const head = new THREE.DirectionalLight(0xffffff, 0.8);//moves with the camera, so insides are never black
            head.position.set(0, 0, 1);
            this.#camera.add(head);
            this.#scene.add(key, back, key.target, back.target);
            this.#shadowLights = this.#spec.sides === 2 ? [key, back] : [key];
            this.#shadowLights.forEach(light => {light.castShadow = this.#view.shadows;});
            this.#renderer.shadowMap.enabled = this.#view.shadows;
            this.#renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.#renderer.shadowMap.autoUpdate = false;//they only change when the box does, not as the view turns
            this.#reflections = this.#makeReflections();
            this.#scene.environment = this.#reflections.texture;
            this.#model = new THREE.Group();
            this.#measures = new THREE.Group();
            this.#scene.add(this.#model, this.#measures);

            this.#controls = new OrbitControls(this.#camera, this.#canvas);
            this.#controls.enableDamping = false;//it stops when the mouse does
            this.#controls.enableZoom = false;//its zoom slows to a stop at the point it turns round
            this.#controls.addEventListener("change", () => this.#onCameraMove());
            this.#canvas.addEventListener("wheel", (e) => this.#onWheel(e), {passive: false});

            this.#resize();
            this.#resizeObserver = new ResizeObserver(() => {if(!this.#isExporting) this.#resize();});
            this.#resizeObserver.observe(this.#canvas.parentElement);
            this.#rebuild();
            this.#lookFrom("front");
            if(!await this.#prepareMaterials()) return;
            this.#message.style.display = "none";
            this.#panel.inert = false;
            this.#exportButton.disabled = false;
            //nothing is drawn while the view is still, so a pause doesn't count (the mouse can miss the odd frame while it moves)
            let lastDrawn = 0, drawn = 0, spent = 0, wasDrawn = false;
            const loop = (now) => {
                  if(this.#needsDraw && !this.#isPreparing && !this.#isExporting) {
                        this.#needsDraw = false;
                        this.#renderer.render(this.#scene, this.#camera);
                        if(wasDrawn || now - lastDrawn < 100) {
                              drawn++;
                              spent += now - lastDrawn;
                        }
                        lastDrawn = now;
                        wasDrawn = true;
                        if(spent >= 300) {
                              setTextIfChanged(this.#fps, Math.round(1000 * drawn / spent) + " fps");
                              drawn = spent = 0;
                        }
                  } else wasDrawn = false;
                  this.#frame = requestAnimationFrame(loop);
            };
            this.#fps.textContent = "- fps";
            this.#frame = requestAnimationFrame(loop);
      }

      /** gets the graphics card ready in the background, or the next picture would freeze the page while it's done. @returns {boolean} false if the viewer was closed meanwhile */
      async #prepareMaterials() {
            this.#isPreparing = true;
            this.#panel.inert = true;
            try {
                  await this.#renderer.compileAsync(this.#scene, this.#camera);
            } catch(error) {
                  console.warn("[TamperScript] 3D viewer materials will be prepared as they're drawn", error);
            }
            this.#isPreparing = false;
            if(this.#closed) {
                  this.#free();
                  return false;
            }
            this.#panel.inert = false;
            this.#needsDraw = true;
            return true;
      }

      async #setShadows(isOn) {
            cancelAnimationFrame(this.#rebuildFrame);
            this.#view.shadows = isOn;
            if(!this.#renderer) return;
            this.#renderer.shadowMap.enabled = isOn;
            this.#shadowLights.forEach(light => {light.castShadow = isOn;});
            this.#rebuild();
            await this.#prepareMaterials();
      }

      /** fits the shadows to the box, and says what casts them. The face doesn't: light comes through it */
      #castShadows() {
            const {center, radius} = this.#bounds, size = this.#shadowLights.length > 1 ? 3072 : 4096;
            this.#shadowLights.forEach(light => {
                  const {shadow} = light, {camera} = shadow;
                  light.userData.from ??= light.position.clone().normalize();
                  light.target.position.copy(center);
                  light.position.copy(center).addScaledVector(light.userData.from, radius * 2);
                  Object.assign(camera, {left: -radius, right: radius, top: radius, bottom: -radius, near: radius * 0.9, far: radius * 3.1});
                  camera.updateProjectionMatrix();
                  shadow.mapSize.set(size, size);
                  shadow.normalBias = 3 * radius / size;
                  shadow.bias = -0.0003;
            });
            this.#model.traverse(child => {
                  if(!child.isMesh || child.material.transparent) return;
                  child.castShadow = !child.material.emissiveMap && !(child.material.emissive?.getHex() > 0);
                  child.receiveShadow = true;
            });
            this.#renderer.shadowMap.needsUpdate = true;
      }

      /**
       * What the glossy parts reflect, as a cubemap: a sign shop's office, with job boards on TVs, computer screens, a few people and a
       * polished floor that mirrors it all, so there's something to reflect looking down as well as up. It's never seen itself. Drawn as if
       * from the middle of the room; #reflective() corrects it for where on the box you're looking. The room is about 4 m high for a 1 m box.
       */
      #makeReflections() {
            const THREE = this.#THREE, scene = new THREE.Scene(), room = new THREE.Group();
            const place = (geometry, material, position) => {
                  const mesh = new THREE.Mesh(geometry, material);
                  mesh.position.set(...position);
                  room.add(mesh);
            };
            const paint = (colour, brightness = 1) => new THREE.MeshBasicMaterial({color: new THREE.Color(colour).multiplyScalar(brightness)});
            const add = (size, colour, brightness, position) => place(new THREE.BoxGeometry(...size), paint(colour, brightness), position);
            add([20, 0.2, 20], "#a5abb2", 0.55, [0, 10, 0]);//ceiling
            [-10, 10].forEach(at => {
                  add([20, 20, 0.2], "#a9b0b8", 0.75, [0, 0, at]);
                  add([0.2, 20, 20], "#9ea5ad", 0.7, [at, 0, 0]);
            });
            //soft ceiling lights
            [-5, 5].forEach(x => [-6, 0, 6].forEach(z => add([3.2, 0.15, 3.2], "#ffffff", 5, [x, 9.6, z])));
            add([0.15, 13, 5], "#f4f8ff", 2.4, [-9.7, -3, -5.5]);//an open roller door

            const screens = [this.#drawScreen(true), this.#drawScreen(false)].map(map => new THREE.MeshBasicMaterial({map, color: new THREE.Color("#ffffff").multiplyScalar(3.2)}));
            /** something on a wall: wall = its axis and side; along = how far along it, out = how far off it */
            const onWall = ([axis, side], along, y, out, size, material) => {
                  const at = side * (9.8 - out), [w, h, d] = size;
                  place(new THREE.BoxGeometry(...(axis === "z" ? [w, h, d] : [d, h, w])), material, axis === "z" ? [along, y, at] : [at, y, along]);
            };
            const black = paint("#15171a"), wood = paint("#b08a5e", 0.9), skins = ["#d9a884", "#8d5b3f", "#eec3a2"].map(colour => paint(colour, 1.4)), trousers = paint("#232a3a", 0.8), hair = paint("#2b1d14");
            const screen = (wall, along, y, out, width, isJobBoard) => {
                  onWall(wall, along, y, out, [width + 0.3, width * 0.5625 + 0.3, 0.2], black);
                  onWall(wall, along, y, out + 0.15, [width, width * 0.5625, 0.1], screens[isJobBoard ? 0 : 1]);
            };
            const desk = (wall, along, count) => {
                  onWall(wall, along, -6.2, 1.2, [count * 3.6 + 0.6, 0.25, 2.4], wood);
                  Array.from({length: count}, (_, i) => along + (i - (count - 1) / 2) * 3.6).forEach(at => screen(wall, at, -4.6, 1, 3.1, false));
            };
            //heads and arms are round, so they read as people even in a blurred reflection
            const person = ([axis, side], along, out, shirt, look, height = 8.6) => {
                  const at = side * (9.8 - out), foot = -9.9, scale = height / 8.6;
                  const put = (geometry, material, across, y) => place(geometry.scale(scale, scale, scale), material, axis === "z" ? [along + across * scale, foot + y * scale, at] : [at, foot + y * scale, along + across * scale]);
                  const cloth = paint(shirt, 1.6), skin = skins[look % skins.length];
                  [-0.45, 0.45].forEach(across => put(new THREE.CapsuleGeometry(0.4, 3.2, 3, 8), trousers, across, 2));
                  put(new THREE.CapsuleGeometry(0.95, 1.9, 4, 10), cloth, 0, 5.4);
                  [-1.2, 1.2].forEach(across => put(new THREE.CapsuleGeometry(0.28, 2.3, 3, 8), cloth, across, 5.2));
                  put(new THREE.SphereGeometry(0.66, 12, 10), skin, 0, 7.8);
                  put(new THREE.SphereGeometry(0.7, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.2), hair, 0, 7.95);
            };
            const front = ["z", 1], rear = ["z", -1], right = ["x", 1], left = ["x", -1];
            screen(front, -4.6, 4.2, 0.2, 8.4, true);
            screen(front, 5.2, 4.6, 0.2, 6, false);
            desk(front, -4.4, 2);
            person(front, 1.6, 2.2, "#c8322b", 0);
            person(front, 5, 1.6, "#2f6db5", 1, 9.2);
            person(front, 8, 2, "#e0a526", 2, 8.2);
            screen(rear, 4.4, 4.2, 0.2, 8.4, true);
            screen(rear, -5, 4.6, 0.2, 6, false);
            desk(rear, 4.6, 2);
            person(rear, -1.4, 2, "#2f8f5b", 2);
            person(rear, -5.6, 1.6, "#d9dde2", 1, 9);
            screen(right, 3.6, 3.6, 0.2, 7.4, true);
            desk(right, -4, 2);
            person(right, 4.4, 1.8, "#c8322b", 1);
            screen(left, 4, 3.6, 0.2, 7.4, true);
            person(left, 1, 1.8, "#2f6db5", 0);
            person(left, 6.4, 1.8, "#e0a526", 2, 8.4);

            //the polished floor: the room again, upside down under it, seen through the floor's own grey
            const mirrored = room.clone();
            mirrored.scale.y = -1;
            mirrored.position.y = -20;
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: "#4b4d50", transparent: true, opacity: 0.55}));
            floor.position.y = -10;
            scene.add(room, mirrored, floor);
            const generator = new THREE.PMREMGenerator(this.#renderer);
            const cube = new THREE.WebGLCubeRenderTarget(512, {type: THREE.HalfFloatType});
            new THREE.CubeCamera(0.1, 100, cube).update(this.#renderer, scene);
            const target = generator.fromCubemap(cube.texture);
            generator.dispose();
            cube.dispose();
            this.#clear(scene);
            return target;
      }

      /** what's on a screen in the reflected room: a job board, or artwork open in a drawing program */
      #drawScreen(isJobBoard) {
            const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
            canvas.width = 512;
            canvas.height = 288;
            const block = (colour, x, y, w, h) => {
                  ctx.fillStyle = colour;
                  ctx.fillRect(x, y, w, h);
            };
            if(isJobBoard) {
                  block("#16202e", 0, 0, 512, 288);
                  block("#2563eb", 0, 0, 512, 34);
                  const colours = ["#f59e0b", "#3b82f6", "#22c55e", "#ef4444", "#a855f7"];
                  [5, 3, 4, 2].forEach((cards, column) => {
                        const x = 12 + column * 125;
                        block("#24324a", x, 44, 113, 234);
                        Array.from({length: cards}, (_, i) => 52 + i * 45).forEach((y, i) => {
                              block("#f3f5f8", x + 7, y, 99, 38);
                              block(colours[(column + i * 2) % 5], x + 7, y, 12, 38);
                              block("#64748b", x + 26, y + 9, 66, 6);
                              block("#a8b3c2", x + 26, y + 22, 44, 5);
                        });
                  });
            } else {
                  block("#2b2d31", 0, 0, 512, 288);
                  block("#4a4d54", 0, 0, 512, 22);
                  block("#3a3c42", 0, 22, 40, 266);
                  block("#3a3c42", 412, 22, 100, 266);
                  block("#ffffff", 70, 50, 312, 208);
                  block("#0ea5e9", 90, 75, 272, 74);
                  block("#f97316", 90, 165, 128, 70);
                  block("#16a34a", 234, 165, 128, 70);
            }
            const map = new this.#THREE.CanvasTexture(canvas);
            map.colorSpace = this.#THREE.SRGBColorSpace;
            return map;
      }

      /**
       * A reflection map is normally treated as infinitely far away, so a flat sheet reflects one flat tone. This finds where each
       * reflection really hits the workshop's walls, so its lights and screens run across the sheet and slide as the view turns.
       */
      #reflective(material) {
            const {width, height} = this.#spec, half = Math.max(width, height) * 0.75 + 1200;
            material.onBeforeCompile = (shader) => {
                  shader.uniforms.roomHalf = {value: half};
                  const chunk = this.#THREE.ShaderChunk.envmap_physical_pars_fragment, line = "reflectVec = inverseTransformDirection( reflectVec, viewMatrix );";
                  if(!chunk.includes(line)) return;//another version of three.js: the plain map still works
                  shader.fragmentShader = "uniform float roomHalf;\n" + shader.fragmentShader.replace("#include <envmap_physical_pars_fragment>", chunk.replace(line, line + `
                        vec3 spot = clamp( cameraPosition + inverseTransformDirection( - vViewPosition, viewMatrix ) * length( vViewPosition ), - roomHalf * 0.95, roomHalf * 0.95 );
                        vec3 ray = reflectVec + vec3( 0.00001 );
                        vec3 toWalls = ( sign( ray ) * roomHalf - spot ) / ray;
                        reflectVec = normalize( spot + ray * min( min( toWalls.x, toWalls.y ), toWalls.z ) );`));
            };
            return material;
      }

      // ----- settings panel -----

      #buildPanel() {
            const spec = this.#spec, build = this.#build;
            const button = (parent, text, onClick) => {
                  const element = document.createElement("button");
                  element.type = "button";
                  element.className = "cd-button";
                  element.textContent = text;
                  element.addEventListener("click", onClick);
                  parent.appendChild(element);
                  return element;
            };

            const show = this.addInspectorSection("Show");
            show.classList.add("cd-grid2");
            button(show, "Finished", () => {this.#leaveWiring(); this.#setView({explode: 0, cut: 0, separate: 0});});
            button(show, "Cutaway", () => {this.#leaveWiring(); this.#setView({explode: 0, cut: 25, separate: 0, peel: true});});
            button(show, "Exploded", () => {this.#leaveWiring(); this.#setView({explode: 100, cut: 0, separate: spec.split ? 100 : 0});});
            if(spec.split) button(show, "In pieces", () => {this.#leaveWiring(); this.#setView({explode: 0, cut: 0, separate: 100});});
            button(show, "Corner profile", () => {this.#leaveWiring(); this.#showCorner();});
            if(this.#wiring) button(show, "LED wiring", () => this.#showWiring());

            const camera = this.addInspectorSection("Look from");
            camera.classList.add("cd-grid2");
            button(camera, "Front", () => this.#lookFrom("front"));
            button(camera, "Rear", () => this.#lookFrom("rear"));
            button(camera, "Straight on", () => this.#lookFrom("straight"));
            button(camera, "Side", () => this.#lookFrom("side"));

            const sliders = this.addInspectorSection("Adjust");
            const slider = (label, key, max) => {
                  const row = document.createElement("label");
                  row.className = "cd-row";
                  row.innerHTML = '<span class="cd-rowlabel">' + label + '</span><input class="cd-range" type="range" min="0" max="' + max + '" step="1" value="0">';
                  this.#inputs[key] = row.querySelector("input");
                  this.#inputs[key].addEventListener("input", () => this.#setView({[key]: parseFloat(this.#inputs[key].value)}, {refit: false}));
                  sliders.appendChild(row);
            };
            slider("Cut away", "cut", 95);
            slider("Pull apart", "explode", 100);
            if(spec.split) slider("Separate pieces", "separate", 100);
            if(spec.hasFace) {
                  const row = document.createElement("label");
                  row.className = "cd-row";
                  row.innerHTML = '<span class="cd-rowlabel">Face opacity</span><input class="cd-range" type="range" min="0" max="1" step="0.05" value="' + this.#view.faceOpacity + '">';
                  row.querySelector("input").addEventListener("input", (e) => {this.#view.faceOpacity = parseFloat(e.target.value); this.#requestRebuild();});
                  sliders.appendChild(row);
            }

            const parts = this.addInspectorSection("Parts");
            parts.classList.add("cd-checks");
            const hasPart = {
                  face: spec.hasFace, capping: true, screws: !!build.screwDepth, sailtrack: !!build.sailtrack, box: true, leds: spec.isLit && spec.rows * spec.columns > 0, panel: spec.hasPanel, rivets: spec.hasPanel,
                  silicone: spec.isLit && spec.rows * spec.columns > 0, cables: !!this.#wiring, groups: !!this.#wiring, transformers: this.#wiring?.transformers.length > 0,
                  supports: this.#hasSupports, frame: spec.frameDepth > 0, gussets: this.#hasGussets, joiners: !!spec.split
            };
            const labels = {
                  face: spec.extrusion === "flexface" || spec.extrusion === "banner" ? "Banner" : "Face", capping: "Capping", screws: "Capping screws", sailtrack: "Sailtrack", box: "Extrusion", leds: "LEDs", silicone: "Silicone", panel: this.#panelName, rivets: "Panel rivets", cables: "LED cables", groups: "LED groups", transformers: "Transformers",
                  supports: "Supports", frame: "Reinforcing frame", gussets: "Gussets", joiners: "Joiners"
            };
            Object.keys(labels).filter(part => hasPart[part]).forEach(part => {
                  [, this.#checks[part]] = this.createCheckField(labels[part], !this.#view.hidden.has(part), (e) => {
                        if(e.target.checked) this.#view.hidden.delete(part);
                        else this.#view.hidden.add(part);
                        this.#requestRebuild();
                  }, parts);
            });
            if(spec.isLit) this.createCheckField("Lights on", true, (e) => {this.#view.lit = e.target.checked; this.#requestRebuild();}, parts);
            this.createCheckField("Measures", true, (e) => {this.#view.measures = e.target.checked; this.#requestRebuild();}, parts);

            this.createCheckField("Shadows", this.#view.shadows, (e) => this.#setShadows(e.target.checked), parts);

            this.#addLines("Construction", this.#constructionLines());
            if(this.#wiring) this.#addLines("LED wiring", this.#wiringLines());
      }

      #addLines(heading, lines) {
            const list = this.addInspectorSection(heading);
            lines.forEach(([name, text]) => {
                  const row = document.createElement("div");
                  row.className = "cd-row cd-subtle";
                  const label = document.createElement("span");
                  label.className = "cd-rowlabel";
                  label.textContent = name;
                  const value = document.createElement("span");
                  value.textContent = text;
                  row.append(label, value);
                  list.appendChild(row);
            });
      }

      /** a split box has some at its joins, even when no piece is long enough for any between */
      get #hasSupports() {return !!this.#spec.supports && (this.#spec.supports.count > 0 || !!this.#spec.split);}

      /** where a split box is joined along its width (or its height), from the middle */
      #joins(isAlongWidth) {return this.#spec.split?.isAlongWidth === isAlongWidth ? this.#spec.split.joins : [];}

      /** [from, to] of a member that runs along the width (or the height), cut at each join. outer / joined = how far it stops short of an outside end / a join */
      #runs(isAlongWidth, {outer = 0, joined = 0} = {}) {
            const half = (isAlongWidth ? this.#spec.width : this.#spec.height) / 2, stops = [-half, ...this.#joins(isAlongWidth), half], last = stops.length - 2;
            return stops.slice(1).map((to, i) => [stops[i] + (i ? joined : outer), to - (i < last ? joined : outer)]);
      }

      /** middles of the pair of members either side of each join, for members this wide */
      #besideJoins(size) {return (this.#spec.split?.joins ?? []).flatMap(at => [at - size / 2, at + size / 2]);}

      /** every 25 mm support: the ones at these centres, cut where a join crosses them, and the pair at each join. {vertical, at, from, to, isJoin} */
      #supportMembers(centres) {
            const {supports: {vertical}, split} = this.#spec, {size} = ModalLightbox3D.#SUPPORT, ends = {outer: this.#inset + this.#build.support.inset, joined: size};
            const members = centres.flatMap(at => this.#runs(!vertical, ends).map(([from, to]) => ({vertical, at, from, to, isJoin: false})));
            this.#besideJoins(size).forEach(at => {
                  const [[from, to]] = this.#runs(!split.isAlongWidth, ends);
                  members.push({vertical: split.isAlongWidth, at, from, to, isJoin: true});
            });
            return members;
      }

      get #hasGussets() {return this.#spec.gussets?.perBox > 0;}

      /** the thickness of capping outside the extrusion's wall */
      get #inset() {return this.#build.inset ?? 0;}

      get #panelName() {return this.#spec.isLit ? "LED panel" : "Back panel";}

      #constructionLines() {
            const spec = this.#spec, build = this.#build, f = (value) => roundNumber(value, 1), perSide = spec.sides === 2 ? " per side" : "";
            const lines = [["Extrusion", this.#build.name + (spec.sides === 2 ? " x 2 sides" : "")], ["Overall depth", f(this.#totalDepth) + " mm"]];
            lines.push(["Capping", (spec.extrusion === "banner" ? "70x40x1.6 angle, 70 on the front, " : "") + "4 mitred pieces" + perSide]);
            if(spec.finishText) lines.push(["Finish", spec.finishText]);
            if(spec.coating && !spec.coating.litresPerSqm && spec.coating.charged.hasBox) lines.push(["Powdercoat", roundNumber(spec.coating.charged.sqm, 2) + " m\u00b2, coat only: " + spec.coating.charged.items.map(({name, sqm}) => name.toLowerCase() + " " + roundNumber(sqm, 2)).join(" + ")]);
            else if(spec.coating) lines.push([spec.coating.litresPerSqm ? "2pac" : "Powdercoat", roundNumber(spec.coating.sqm, 2) + " m\u00b2, " + (spec.coating.litresPerSqm ? roundNumber(spec.coating.sqm * spec.coating.litresPerSqm, 2) + " L: " : "coat only: ") + spec.coating.areas.map(({name, side, front, count}) => name.toLowerCase() + " " + (front ? side + " + " + front : f(side)) + " mm" + (count > 1 ? " x " + count + " sides" : "")).join(", ")]);
            if(build.screwDepth) {
                  const across = this.#screwCentres(spec.width), down = this.#screwCentres(spec.height), gap = (centres) => centres.length > 1 ? f(centres[1] - centres[0]) : "-";
                  lines.push(["Capping screws", 2 * (across.length + down.length) + perSide + ", " + gap(across) + " mm apart across, " + gap(down) + " mm down"]);
            }
            if(spec.hasFace) lines.push(build.sailtrack ? ["Face", "Banner in sailtrack"] : ["Face", f(spec.width - 10) + " x " + f(spec.height - 10) + " x " + spec.faceThickness + " mm"]);
            if(spec.isLit) lines.push(["LEDs", spec.columns + " x " + spec.rows + " = " + spec.columns * spec.rows + perSide]);
            if(spec.hasPanel) {
                  const sizes = LightboxSplit.tally(this.#panelRects().map(({x1, x2, y1, y2}) => (spec.split && !spec.split.isAlongWidth ? y2 - y1 : x2 - x1))), [{x1, x2, y1, y2}] = this.#panelRects();
                  const text = sizes.map(({length, count}) => (count > 1 ? count + " x " : "") + (spec.split && !spec.split.isAlongWidth ? f(x2 - x1) + " x " + length : length + " x " + f(y2 - y1))).join(", ");
                  lines.push([this.#panelName, "2 mm ACM, gloss white in, matte white out, " + text + " mm" + perSide + " (2 mm under the opening)"]);
                  const rivets = this.#rivetPlaces(0), onSupports = rivets.filter(({isOnSupport}) => isOnSupport).length;
                  lines.push(["Rivets", rivets.length + perSide + (onSupports && onSupports < rivets.length ? ", " + onSupports + " of them into the supports" : onSupports ? ", into the supports" : "") + (spec.isLit ? ", clear of the LEDs and wires" : "")]);
            }
            if(spec.isLit && spec.rows * spec.columns > 0) lines.push(["Silicone", "A " + ModalLightbox3D.#BEAD.diameter + " mm bead along the top of every LED, about " + Math.ceil(this.#siliconeMl) + " ml a box"]);
            if(spec.split) {
                  const {split} = spec, ends = split.joins.length * 2 * spec.sides, {size} = build.joiners;
                  lines.push(["Pieces", split.sizes.map(f).join(" + ") + " mm " + (split.isAlongWidth ? "wide, left to right" : "high, bottom to top")]);
                  lines.push(["Joiners", ends * LightboxSplit.JOINERS_PER_END + " x RHS " + size + "x" + size + ", " + LightboxSplit.JOINER_MM + " mm long, half in the male end"]);
                  lines.push(["Joiner screws", split.screwCount(spec.sides) + ", " + LightboxSplit.SCREWS_PER_HALF + " through each half of every block, from inside"]);
            }
            if(this.#hasSupports) {
                  const centres = this.#spread(spec.supports), hasMoved = this.#supportCentres.some((at, i) => at !== centres[i]);
                  if(centres.length) lines.push(["Supports", centres.length + " x RHS 25x25x3" + perSide + ", " + (spec.split ? "600 mm centres at most" : f(this.#span(spec.supports.vertical).size / (centres.length + 1)) + " mm centres")
                        + (hasMoved ? ", moved clear of the LEDs and Wagos" : "") + (this.#joins(!spec.supports.vertical).length ? ", cut at the joins" : "")]);
                  if(spec.split) lines.push(["Join supports", this.#besideJoins(1).length + " x RHS 25x25x3" + perSide + ", one each side of a join, welded at both ends"]);
            }
            if(spec.frameDepth > 0) lines.push(["Frame", "RHS " + spec.frameMaterial + (spec.frameMembers?.count > 0 ? ", " + spec.frameMembers.count + " inner" : "") + (spec.split ? ", " + this.#besideJoins(1).length + " closing the pieces at the joins" : "")]);
            if(this.#hasGussets) lines.push(["Gussets", spec.gussets.perBox + " x 3 mm, about every 1 m"]);
            if(spec.extrusion === "flexface") lines.push(["Note", "Wall mount only: every side must be clear to take the capping off"]);
            if(spec.extrusion === "plain") lines.push(["Note", "Drawn as a plain box: only 150 mm per side matches your extrusion"]);
            return lines;
      }

      /** how far in from the outside the extrusion's leg reaches, the part the LED panel is fixed to */
      get #legReach() {
            const nearPanel = this.#profile(this.#build.box).flat().filter(([depth]) => depth <= 7);
            return Math.max(this.#build.inner, ...nearPanel.map(([, inwards]) => inwards));
      }

      /** the wiring round the supports, after the supports have been moved clear of the groups' own Wagos */
      #planWiring() {
            const {supports, sides} = this.#spec, isInTheWay = this.#hasSupports && sides === 1;
            if(isInTheWay) this.#supportPlaces = this.#placeSupports(this.#makeWiringPlan([]).joints);
            return this.#makeWiringPlan(isInTheWay && supports.vertical ? this.#supportPlaces : []);
      }

      /** avoidX = the upright supports in front of the panel; in a double-sided box they're behind it */
      #makeWiringPlan(avoidX) {
            const {width, height, sides, wiring, columnPieces, rowPieces} = this.#spec, inner = this.#inset + this.#build.inner, leg = this.#inset + this.#legReach;
            return new LEDWiringPlan({
                  ...this.#ledCentres, sides, edge: {x: width / 2 - inner, y: height / 2 - inner}, clear: {x: width / 2 - leg, y: height / 2 - leg}, ...wiring, avoidX, joins: {x: this.#joins(true), y: this.#joins(false)}, columnPieces, rowPieces
            });
      }

      #wiringLines() {
            const {groups, transformers, wagoCounts, cableMetres, longLinks} = this.#wiring, {wiring, light} = this.#spec;
            const rings = groups.filter(group => group.isRing).length, cut = groups.filter(group => group.isRing && group.cutAt !== null).length;
            const f = (value) => roundNumber(value, 1), sizes = groups.map(group => group.leds.length);
            const least = Math.min(...sizes), most = Math.max(...sizes);
            const lines = [["Groups", groups.length + " of " + (least === most ? most : least + " to " + most) + " LEDs (" + LEDWiringPlan.MAX_PER_GROUP + " at most)"]];
            if(transformers.length) {
                  lines.push(["Transformers", transformers.length + " x " + wiring.transformerName]);
                  transformers.forEach(({number, groups: own, leds, amps}) => lines.push([this.#transformerName(number),
                        "G" + own.map(group => group.number).join(", G") + ": " + leds + " LEDs, " + f(amps) + " A used"]));
            } else lines.push(["Transformers", "None matches, so the groups aren't fed"]);
            lines.push(["LED leads", LEDWiringPlan.LEAD_MM + " mm, red and white 20 AWG"], ["16 AWG", "About " + f(cableMetres) + " m of pair, for the feeds" + (cut || rings < groups.length ? " and links" : "")]);
            if(rings) lines.push(["Strings", "Start and end meet at the bottom centre" + (cut ? ", top cut and re-linked (odd rows)" : ", no cuts (even rows)")]);
            lines.push(["Wagos", [...wagoCounts].map(([ways, count]) => count + " x " + (ways === 1 ? "inline" : ways + "-way") + " (" + LEDWiringPlan.WAGO[ways].part + ")").join(", ")]);
            if(wiring.cheapest) lines.push(["Why these", wiring.cheapest.quantity + " x " + wiring.cheapest.name + " is the cheapest, but would split groups part way along a row"]);
            if(this.#wiring.joinLinks) lines.push(["Across joins", this.#wiring.joinLinks + (this.#wiring.joinLinks === 1 ? " feed" : " feeds") + " to connect on site, each with a Wago beside the join"]);
            if(!this.#wiring.hasNeatGroups) lines.push(["Note", "Some groups end part way along a row: the transformers are too close to full for whole blocks"]);
            if(longLinks.extended) lines.push(["Note", longLinks.extended + " links are too long for the LED's lead (up to " + f(longLinks.length) + " mm), so they're extended with inline Wagos"]);
            else if(longLinks.count) lines.push(["Note", longLinks.count + " row turns need up to " + f(longLinks.length) + " mm: turn the end LEDs slightly to reach"]);
            if(light.stops.length > 1) lines.push(["Note", "Drawn as a red and white pair: RGB modules have more wires, and a controller"]);
            return lines;
      }

      #transformerName(number) {return "T" + number + " \u00b7 " + roundNumber(this.#spec.wiring.transformerAmp, 2) + "A";}

      #setTick(part, isOn) {
            if(!this.#checks[part]) return;
            this.#checks[part].checked = isOn;
            if(isOn) this.#view.hidden.delete(part);
            else this.#view.hidden.add(part);
      }

      /** straight on with nothing in front of the LEDs, each group tinted and named */
      #showWiring() {
            const wanted = {face: false, capping: false, screws: false, sailtrack: false, supports: false, groups: true, cables: true, leds: true, transformers: true, panel: true};
            this.#ticksBeforeWiring ??= Object.fromEntries(Object.keys(wanted).map(part => [part, !this.#view.hidden.has(part)]));
            Object.entries(wanted).forEach(([part, isOn]) => this.#setTick(part, isOn));
            this.#setView({explode: 0, cut: 0, separate: 0});
            this.#lookFrom("straight");
      }

      #leaveWiring() {
            Object.entries(this.#ticksBeforeWiring ?? {}).forEach(([part, isOn]) => this.#setTick(part, isOn));
            this.#ticksBeforeWiring = null;
      }

      /** changes the cut / pull-apart sliders and redraws */
      #setView({cut = this.#view.cut, explode = this.#view.explode, separate = this.#view.separate, peel = this.#view.peel}, {refit = true} = {}) {
            this.#view.cut = cut;
            this.#view.explode = explode;
            this.#view.separate = separate;
            this.#view.peel = peel;
            this.#inputs.cut.value = cut;
            this.#inputs.explode.value = explode;
            if(this.#inputs.separate) this.#inputs.separate.value = separate;
            if(!this.#renderer) return;
            if(!refit) return this.#requestRebuild();
            this.#rebuild();
            //the cut face is on the right
            if(cut > 0) this.#lookAlong([0.8, 0.3, 1]);
            else if(explode > 0) this.#lookAlong([1.2, 0.4, 0.8]);//side on, so the layers separate
            else this.#lookFrom("front");
      }

      /** close up on the cut end of the top side, showing the profile */
      #showCorner() {
            if(!this.#renderer) return;
            this.#setView({explode: 0, cut: 35, separate: 0, peel: false});
            this.#aimAtCorner();
      }

      #aimAtCorner() {
            const depth = this.#totalDepth;
            const centreZ = this.#spec.sides === 2 ? 0 : depth / 2;
            this.#controls.target.set(this.#cutX, this.#spec.height / 2 - 45, centreZ);
            const distance = Math.max(depth, 130) * 1.9;
            this.#camera.position.copy(this.#controls.target).add(new this.#THREE.Vector3(1, 0.16, 0.3).normalize().multiplyScalar(distance));
            this.#onCameraMove();
      }

      // ----- camera -----

      #resize() {
            if(!this.#renderer) return;
            const width = this.#canvas.parentElement.clientWidth || 1, height = this.#canvas.parentElement.clientHeight || 1;
            this.#renderer.setSize(width, height, false);
            this.#camera.aspect = width / height;
            this.#camera.updateProjectionMatrix();
            this.#needsDraw = true;
      }

      #lookFrom(view) {
            const isDouble = this.#spec.sides === 2;
            this.#lookAlong({front: [0.6, 0.3, 1], rear: [-0.6, 0.3, -1], straight: [0, 0, 1], side: isDouble ? [1, 0.001, 0] : [1, 0.05, 0.15]}[view]);
      }

      #lookAlong(direction) {
            if(!this.#renderer) return;
            this.#camera.position.copy(this.#controls.target).add(new this.#THREE.Vector3(...direction));
            this.#fit();
      }

      /** fits the whole box (and its measures) from the current direction */
      #fit() {
            if(!this.#renderer) return;
            const THREE = this.#THREE;
            const bounds = new THREE.Box3().setFromObject(this.#model).expandByObject(this.#measures);
            if(bounds.isEmpty()) return;
            const centre = bounds.getCenter(new THREE.Vector3()), half = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5);
            const direction = this.#camera.position.clone().sub(this.#controls.target).normalize();
            const right = new THREE.Vector3(0, 1, 0).cross(direction).normalize(), up = direction.clone().cross(right);
            const tanY = Math.tan(this.#camera.fov * Math.PI / 360), tanX = tanY * this.#camera.aspect;
            //far enough back that every corner of the box is inside the view
            let distance = 0;
            for(let i = 0; i < 8; i++) {
                  const corner = new THREE.Vector3(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z);
                  distance = Math.max(distance, corner.dot(direction) + Math.max(Math.abs(corner.dot(right)) / tanX, Math.abs(corner.dot(up)) / tanY));
            }
            this.#fitDistance = distance * 1.04;
            this.#controls.target.copy(centre);
            this.#camera.position.copy(centre).addScaledVector(direction, this.#fitDistance);
            this.#onCameraMove();
      }

      #distance() {return this.#camera.position.distanceTo(this.#controls.target);}

      #onCameraMove() {
            this.#needsDraw = true;
            this.#camera.lookAt(this.#controls.target);
            const distance = this.#distance();
            //as tight round the box as it can be, so parts a millimetre apart don't show through each other
            const {center, radius} = this.#bounds, toCentre = this.#camera.position.distanceTo(center);
            this.#camera.near = Math.max(0.5, distance / 100, toCentre - radius);
            this.#camera.far = Math.max(this.#camera.near * 2, toCentre + radius);
            this.#camera.updateProjectionMatrix();
            this.refreshZoomLabel();
      }

      #zoomBy(factor) {
            if(!this.#renderer || !(factor > 0)) return;
            this.#zoomPick = null;
            this.#zoomAt(factor, 0, 0);
            this.#zoomPick = null;
      }

      /** the same as scrolling an SVG viewer: every notch zooms by the same share, towards the mouse, with no closest or furthest */
      #onWheel(event) {
            event.preventDefault();
            if(!this.#renderer || this.#isPreparing || this.#isExporting) return;
            const delta = event.deltaMode ? event.deltaY * 100 : event.deltaY, rect = this.#canvas.getBoundingClientRect();
            this.#zoomAt(Math.exp(-delta * ModalLightbox3D.#ZOOM.perDelta), (event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
      }

      /** moves the camera along the line under the mouse (x, y from -1 to 1), by a share of the distance to what's there, and never less than a share of the whole box's: it goes on through a surface at the same pace */
      #zoomAt(factor, x, y) {
            const THREE = this.#THREE, least = ModalLightbox3D.#ZOOM.least * (this.#fitDistance || 1000), camera = this.#camera, target = this.#controls.target, now = performance.now();
            const ray = new THREE.Raycaster();
            camera.updateMatrixWorld();
            ray.setFromCamera(new THREE.Vector2(x, y), camera);
            //looked up once for a run of notches in one place
            let pick = this.#zoomPick;
            if(!pick || now - pick.time > 250 || Math.hypot(pick.x - x, pick.y - y) > 0.01 || !(pick.distance > 0)) {
                  const hit = ray.intersectObject(this.#model, true).find(({object}) => !object.material.transparent);
                  const forward = camera.getWorldDirection(new THREE.Vector3());
                  pick = {x, y, distance: hit?.distance ?? this.#distance() / Math.max(0.1, ray.ray.direction.dot(forward))};
            }
            const move = Math.max(least, pick.distance) * (1 - 1 / factor), turning = Math.max(Math.min(least, 60), this.#distance() / factor);
            this.#zoomPick = {...pick, time: now, distance: pick.distance - move};
            const forward = target.clone().sub(camera.position).normalize();
            camera.position.addScaledVector(ray.ray.direction, move);
            target.copy(camera.position).addScaledVector(forward, turning);//it still turns round what's in front
            this.#onCameraMove();
      }

      #zoomPercent() {return this.#renderer && this.#fitDistance > 0 ? this.#fitDistance / this.#distance() * 100 : 100;}

      // ----- PDF -----

      /** the workshop drawings (see LightboxDrawings) */
      async #exportPdf() {
            if(!this.#renderer || this.#isPreparing || this.#isExporting) return;
            this.#isExporting = true;
            this.#exportButton.disabled = true;
            this.#panel.inert = true;
            Object.assign(this.#message.style, {display: "grid", backgroundColor: "#17181b"});
            this.#message.textContent = "Making the PDF...";
            const camera = this.#camera, target = this.#controls.target, before = {view: {...this.#view}, position: camera.position.clone(), target: target.clone(), fitDistance: this.#fitDistance, background: this.#scene.background, ratio: this.#renderer.getPixelRatio()};
            try {
                  //only fetched when it's wanted; pinned, like three.js
                  const [{jsPDF}] = await Promise.all([import("https://cdn.jsdelivr.net/npm/jspdf@2.5.1/+esm"), new Promise(resolve => setTimeout(resolve, 50))]);
                  if(this.#closed) return;
                  this.#scene.background = new this.#THREE.Color("#8a96a3");
                  this.#renderer.setPixelRatio(1);
                  const images = [];
                  for(const picture of this.#pictures()) {
                        images.push(await this.#takePicture(picture));
                        if(this.#closed) return;
                  }
                  const {width, height} = this.#spec;
                  new LightboxDrawings({jsPDF, data: this.#workshopData(images), images}).save("Lightbox " + width + "x" + height + "x" + roundNumber(this.#totalDepth, 1) + " workshop drawings.pdf");
            } catch(error) {
                  console.error("[TamperScript] lightbox PDF failed", error);
                  Toast.error("The PDF couldn't be made: " + (error?.message || error), 8000, {position: "top-right"});
            } finally {
                  this.#isExporting = false;
                  if(this.#closed) this.#free();
                  else {
                        this.#view = before.view;
                        this.#scene.background = before.background;
                        this.#renderer.setPixelRatio(before.ratio);
                        this.#resize();
                        this.#rebuild();
                        this.#fitDistance = before.fitDistance;
                        target.copy(before.target);
                        camera.position.copy(before.position);
                        camera.lookAt(target);
                        this.#onCameraMove();
                        this.#message.style.display = "none";
                        this.#panel.inert = false;
                        this.#exportButton.disabled = false;
                  }
            }
      }

      /** the 3D views in the PDF, the cover's first. hidden = parts left out; look = where from; corner = close up on the profile */
      #pictures() {
            const {split, sides, hasPanel} = this.#spec, view = {explode: 0, cut: 0, separate: 0, peel: true, lit: true, faceOpacity: 0.5, measures: true, coating: false, hidden: ["groups"]}, noFace = ["groups", "face"];
            return [
                  {title: "Finished, face not shown", note: "The finished box with its face left off.", view: {...view, hidden: noFace}, look: [0.6, 0.3, 1], width: 2100, height: 1600},
                  {title: "Exploded view", note: "Every part pulled apart in the order it goes together." + (sides === 2 ? " Both sides are the same." : "") + (split ? " The face and capping run across the joins, so they aren't split." : ""), view: {...view, explode: 100, separate: split ? 100 : 0, faceOpacity: 0.3}, look: [1.2, 0.4, 0.8]},
                  {title: "Corner profile", note: "The box cut through near its right-hand end. Orange is where it's cut." + (hasPanel ? " The " + this.#panelName.replace("Back", "back") + " sits " + (sides === 2 ? "in from the front, between the inner walls." : "in the lip at the back.") : ""), view: {...view, cut: 35, peel: false, measures: false}, corner: true},
                  ...(split ? [{title: "In pieces", note: "How the pieces go together on site. Each join has two blocks in every extrusion that meets there.", view: {...view, separate: 100, hidden: noFace}, look: [0.6, 0.3, 1]}] : []),
                  ...(this.#spec.coating ? [{title: this.#spec.coating.litresPerSqm ? "2pac painting" : "Powdercoating", isCoating: true, note: "", view: {...view, explode: 40, coating: true, measures: false, hidden: Object.keys(this.#checks).filter(part => !["box", "capping", "frame"].includes(part))}, look: [0.75, 0.45, 0.9], width: 2200, height: 1500}] : [])
            ];
      }

      async #takePicture({title, note, view, look, corner = false, isCoating = false, width = 2600, height = 1600}) {
            const camera = this.#camera;
            Object.assign(this.#view, view, {hidden: new Set(view.hidden)});
            this.#renderer.setSize(width, height, false);
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
            this.#rebuild();
            if(corner) this.#aimAtCorner();
            else this.#lookAlong(look);
            await this.#renderer.compileAsync(this.#scene, camera);
            if(this.#closed) return null;
            this.#renderer.render(this.#scene, camera);
            return {title, note, isCoating, width, height, url: this.#canvas.toDataURL("image/jpeg", 0.9)};
      }

      /** [{length, count, ends}] of one member that goes along the width (or the height) of the box, cut at the joins. short = how much shorter than the box at each end */
      #cutLengths(isAlongWidth, short, hasJoins) {
            const {split, width, height} = this.#spec, size = isAlongWidth ? width : height;
            if(!hasJoins || split?.isAlongWidth !== isAlongWidth) return [{length: size - 2 * short, count: 1, ends: "Mitred 45\u00b0 both ends"}];
            const last = split.sizes.length - 1, lengths = split.cutLengths(short, 0), counts = new Map();
            lengths.forEach((length, i) => {
                  const ends = i && i < last ? "Square both ends" : "1 mitred 45\u00b0, 1 square", key = roundNumber(length, 1) + "|" + ends, entry = counts.get(key) ?? {length, count: 0, ends};
                  entry.count++;
                  counts.set(key, entry);
            });
            return [...counts.values()];
      }

      /** every length of extrusion, angle and RHS in one box, as it's drawn */
      #cutList() {
            const spec = this.#spec, build = this.#build, {sides, extrusion, split} = spec, inset = this.#inset, cuts = [];
            const addRound = (item, material, short, {hasJoins = false, qty = sides, note = ""} = {}) => [true, false].forEach(isAlongWidth =>
                  this.#cutLengths(isAlongWidth, short, hasJoins).forEach(({length, count, ends}) => cuts.push({item: item + (isAlongWidth ? ", top and bottom" : ", left and right"), material, qty: 2 * qty * count, length, ends, note})));
            const addMembers = (item, material, members, qty, note) => LightboxSplit.tally(members.map(({from, to}) => to - from)).forEach(({length, count}) => cuts.push({item, material, qty: count * qty, length, ends: "Square both ends", note}));
            const nearest = (name) => Math.min(...this.#profile(name).flat().map(([, inwards]) => inwards));

            addRound("Box", build.name + " extrusion", inset + nearest(build.box), {hasJoins: true, note: inset ? "The angle capping goes outside it" : ""});
            addRound("Capping", {acrylic: "Angle 25x25x1.6 aluminium", banner: "Angle 70x40x1.6 aluminium", flexface: "Flexface 150 capping"}[extrusion], nearest(build.capping), {note: extrusion === "banner" ? "70 leg on the front" : ""});
            //flexface sailtrack is cut 20 mm under the box, as the quote has it
            if(build.sailtrack) addRound("Sailtrack", extrusion === "banner" ? "Sailtrack, mill" : "Flexface 150 sailtrack", extrusion === "banner" ? inset + nearest(build.sailtrack) : 10, {note: extrusion === "banner" ? "Goes round the inside of the inner walls" : ""});
            if(spec.frameDepth > 0) {
                  const material = "RHS " + spec.frameMaterial, tubes = this.#frameTubes();
                  addRound("Reinforcing frame", material, this.#frameInset, {hasJoins: true, qty: 1});
                  addMembers("Frame, inner", material, tubes.filter(({isJoin}) => !isJoin), 1, "");
                  addMembers("Frame, closing a piece", material, tubes.filter(({isJoin}) => isJoin), 1, "One each side of a join");
            }
            if(this.#hasSupports) {
                  const members = this.#supportMembers(this.#supportCentres);
                  addMembers("Support", "RHS 25x25x3", members.filter(({isJoin}) => !isJoin), sides, "Between the extrusion's walls");
                  addMembers("Join support", "RHS 25x25x3", members.filter(({isJoin}) => isJoin), sides, "One each side of a join, flush with the end of the piece");
            }
            if(split) {
                  const {size, wall} = build.joiners;
                  cuts.push({item: "Joiner block", material: "RHS " + size + "x" + size + "x" + wall, qty: split.joinerCount(sides), length: LightboxSplit.JOINER_MM, ends: "Square both ends", note: "Fixed half way into one extrusion end, the other slides on"});
            }
            return cuts;
      }

      /** the welder's view of the box (or of each side, or the frame), piece by piece */
      #weldPieces() {
            const spec = this.#spec, {split, width, height, sides} = spec, build = this.#build, pieces = [];
            const add = ({name, count, outer, inner, members, size, note, section, gussets = [], hasJoiners = false}) => {
                  const runs = split ? split.pieces : [{from: -Infinity, to: Infinity}];
                  runs.forEach(({from, to}, i) => {
                        const isWide = split?.isAlongWidth, clip = (inset, [x, y]) => ({
                              x1: Math.max(inset - x, isWide ? from : -Infinity), x2: Math.min(x - inset, isWide ? to : Infinity), y1: Math.max(inset - y, split && !isWide ? from : -Infinity), y2: Math.min(y - inset, split && !isWide ? to : Infinity)
                        });
                        const box = [width / 2, height / 2], inside = clip(inner, box), hold = 0.5;
                        const own = members.filter(member => {
                              if(!split) return true;
                              const at = member.vertical === isWide ? member.at : (member.from + member.to) / 2;
                              return at > from - hold && at < to + hold;
                        }).sort((a, b) => a.at - b.at).map(member => ({...member, size, name: member.isJoin ? member.joinName : member.name, weld: member.isJoin ? "Both ends, flush with the open end of the piece" : "Both ends"}));
                        const across = (list) => list.filter(({isAlongWidth, at, end}) => !split || (isAlongWidth === isWide ? at > from && at < to : isWide ? (end < 0 ? i === 0 : i === runs.length - 1) : (end < 0 ? i === 0 : i === runs.length - 1)));
                        const joiners = !hasJoiners || !split ? [] : split.joins.flatMap((join, k) => k !== i ? [] : [1, -1].map(end => {
                              const {size: block, inset} = build.joiners, middle = end * ((isWide ? height : width) / 2 - this.#inset - inset), half = LightboxSplit.JOINER_MM / 2;
                              return isWide ? {x1: join - half, x2: join + half, y1: middle - block / 2, y2: middle + block / 2} : {x1: middle - block / 2, x2: middle + block / 2, y1: join - half, y2: join + half};
                        }));
                        const isOpen = split && i, text = note + (split ? " Middles are from the inside of the box" + (isOpen ? ", or from the open end of this piece where it has no wall there" : "") + "." : " Middles are from the inside of the box.")
                              + (joiners.length ? " Blue: " + 2 * LightboxSplit.JOINERS_PER_END + " joiner blocks at this end, half in, with " + LightboxSplit.SCREWS_PER_HALF + " screws through each half." : "");
                        pieces.push({
                              title: name + (split ? ", piece " + (i + 1) + " of " + runs.length : ""), count, note: text, outside: clip(outer, box), inside, members: own, joiners, section,
                              walls: {left: !isWide || !i, right: !isWide || i === runs.length - 1, bottom: !split || isWide || !i, top: !split || isWide || i === runs.length - 1},
                              gussets: across(gussets).map(({isAlongWidth, at, end}) => ({isAlongWidth, end, x: isAlongWidth ? at : end * (width / 2 - outer - 25), y: isAlongWidth ? end * (height / 2 - outer - 25) : at}))
                        });
                  });
            };
            if(this.#hasSupports || this.#hasGussets) add({
                  name: "Box", count: sides === 2 ? "2 the same, one each side; for the rear one measure from the right" : "", outer: this.#inset, inner: this.#inset + build.support.inset, size: ModalLightbox3D.#SUPPORT.size, hasJoiners: true,
                  section: {outlines: this.#profile(build.box).map(outline => outline.map(([d, u]) => [u, d])), name: build.name + " extrusion", depth: build.depth, insideAt: build.support.inset, support: {...ModalLightbox3D.#SUPPORT, depth: build.support.depth}}, gussets: this.#gussetPlaces(),
                  members: this.#hasSupports ? this.#supportMembers(this.#supportCentres).map(member => ({...member, name: "Support, RHS 25x25x3", joinName: "Join support, RHS 25x25x3"})) : [],
                  note: (this.#hasSupports ? "RHS supports sit between the extrusion's outer walls, on the LED side of its back leg." : "") + " The outer wall is drawn thicker than it is." + (this.#inset ? " The capping adds the last " + this.#inset + " mm to the box size at each side." : "")
                        + (this.#hasGussets && this.#wiring ? " The LED cables run along the inside of the bottom wall, so the gussets there need a hole for them." : "")
            });
            if(spec.frameDepth > 0) add({
                  name: "Reinforcing frame", count: "", outer: this.#frameInset, inner: this.#frameInset + spec.frameWidth, size: spec.frameWidth,
                  members: this.#frameTubes().map(member => ({...member, name: "Inner member, RHS " + spec.frameMaterial, joinName: "Closes the piece, RHS " + spec.frameMaterial})), note: "Goes between the two sides, inside their lips."
            });
            return pieces;
      }

      /** the powdercoating page: the areas and prices, and the wall cut through with its capping on, [in from the outside, depth from the back] */
      #coatingData() {
            const {coating, boxQty, finishText} = this.#spec, build = this.#build;
            if(!coating) return null;
            const flip = (name, inset) => this.#profile(name).map(outline => outline.map(([depth, inwards]) => [inwards + inset, depth]));
            return {...coating, finishText, boxQty: boxQty > 1 ? boxQty : 1, colours: ModalLightbox3D.#COATED, section: {box: flip(build.box, this.#inset), capping: flip(build.capping, 0), inset: this.#inset, depth: build.depth}};
      }

      /** the picture for the powdercoating page: a coloured skin over each face that's coated */
      #addCoat(group, part, {from = 0, at = 0, ...place}) {
            const area = this.#spec.coating?.areas.find(item => item.part === part), skin = 2;
            if(!area) return;
            const to = from + area.side, outline = area.front ? [[from, at - skin], [to + skin, at - skin], [to + skin, area.front], [to, area.front], [to, at], [from, at]] : [[from, at - skin], [to, at - skin], [to, at], [from, at]];
            this.#addSweep(group, [outline], {material: new this.#THREE.MeshStandardMaterial({color: ModalLightbox3D.#COATED[part], roughness: 0.7, side: this.#THREE.DoubleSide}), ...place});
      }

      /** everything LightboxDrawings needs, in mm from the middle of the box */
      #workshopData(images) {
            const spec = this.#spec, build = this.#build, {sides, split, width, height, wiring, light, isLit, hasPanel, isPanelOnly} = spec, plan = this.#wiring;
            const f = (value, places = 1) => roundNumber(value, places), {columns, rows} = this.#ledCentres, led = ModalLightbox3D.#LED, bead = ModalLightbox3D.#BEAD, rivet = ModalLightbox3D.#RIVET;
            const count = isLit ? spec.columns * spec.rows * sides : 0, hasBox = !isPanelOnly && spec.extrusion !== "plain", parts = [], sheets = [];
            //an ACM face has its lettering cut out too, so its outline alone would be no use to the router
            const smaller = ModalLightbox3D.#FACE_SMALLER, face = hasBox && spec.hasFace && !build.sailtrack && !spec.isFaceACM ? {width: width - 2 * smaller, height: height - 2 * smaller, qty: sides, thickness: spec.faceThickness, smaller, boxWidth: width, boxHeight: height} : null;
            const place = (list) => list.flatMap(x => rows.map(y => [x, y])), isIn = ({x1, x2, y1, y2}) => ([x, y]) => x > x1 && x < x2 && y > y1 && y < y2;

            const panels = !hasPanel ? [] : Array.from({length: sides}, (_, side) => this.#panelRects().map((rect, i, all) => ({
                  name: (sides === 2 ? side ? "Rear" : "Front" : "Panel") + (all.length > 1 ? " " + (i + 1) : ""), side, rect, isMirrored: side === 1, leds: place(columns).filter(isIn(rect)),
                  rivets: this.#rivetPlaces(side).map(({x, y}) => [x, y]).filter(isIn(rect)), holes: (plan?.holes ?? []).filter(hole => hole.side === side).map(({x, y}) => [x, y]).filter(isIn(rect)),
                  slots: this.#panelSlots().filter(slot => slot.x2 > rect.x1 && slot.x1 < rect.x2 && slot.y2 > rect.y1 && slot.y1 < rect.y2)
            }))).flat();

            if(hasPanel) LightboxSplit.tally(panels.map(({rect}) => split && !split.isAlongWidth ? rect.y2 - rect.y1 : rect.x2 - rect.x1)).forEach(({length, count: qty}) => {
                  const [{rect}] = panels, isDown = split && !split.isAlongWidth;
                  sheets.push({item: this.#panelName, material: "ACM 2 mm, white gloss", qty, width: isDown ? rect.x2 - rect.x1 : length, height: isDown ? length : rect.y2 - rect.y1, note: "2 mm under its opening. Routed from the cut file" + (panels.some(({slots}) => slots.length) ? ", with slots for the gussets" : "")});
            });
            if(hasBox && spec.hasFace) sheets.push(build.sailtrack ? {item: "Banner", material: "Lightbox banner", qty: sides, width: width + 65, height: height + 65, note: "Allows for the sailtrack edges, as quoted"} : {item: "Face", material: spec.faceThickness + " mm " + (spec.isFaceACM ? "ACM" : "acrylic"), qty: sides, width: width - 2 * smaller, height: height - 2 * smaller, note: smaller + " mm smaller than the box on every side" + (face ? ". Routed from the cut file" : "")});
            if(hasBox && this.#hasGussets) sheets.push({item: "Gusset", material: "Aluminium 3 mm", qty: spec.gussets.perBox, width: 72, height: 103, note: "Welded to the wall and the foot of the extrusion"});

            const add = (item, qty, note) => parts.push({item, qty, note});
            if(count) {
                  add(spec.ledName ?? "LED module", count, "In " + plan.groups.length + (plan.groups.length === 1 ? " group" : " groups") + ". Double-sided tape on the back" + (spec.ledCode ? ". LED code " + spec.ledCode : ""));
                  if(plan.transformers.length) add("Transformer", plan.transformers.length, wiring.transformerName);
                  [...plan.wagoCounts].forEach(([ways, qty]) => add("Wago " + (ways === 1 ? "inline" : ways + "-way"), qty, "WAGO " + LEDWiringPlan.WAGO[ways].part + ", half for red and half for white"));
                  const metres = Math.ceil(plan.cableMetres * 1.1 + plan.cables.filter(cable => cable.kind !== "lead").length * 0.06);
                  if(plan.cableMetres > 0) ["Red", "White"].forEach(colour => add(colour + " 16 AWG cable", "about " + metres + " m", "Along its routes, with 10% and the ends added"));
                  const added = plan.cables.filter(cable => cable.kind === "lead" && cable.ends?.every(Boolean)).length;
                  if(added) add("LED lead extensions", added, "Red and white pairs, where two LEDs are too far apart for their own " + LEDWiringPlan.LEAD_MM + " mm lead");
                  const ml = this.#siliconeMl, tubes = Math.ceil(ml / bead.cartridgeMl);
                  add("Silicone, clear or white", tubes + (tubes === 1 ? " cartridge" : " cartridges"), "About " + Math.ceil(ml) + " ml: a " + bead.diameter + " mm bead along the top of all " + count + " LEDs, in " + bead.cartridgeMl + " ml cartridges");
            }
            const rivets = panels.length ? Array.from({length: sides}, (_, side) => this.#rivetPlaces(side)).flat() : [], onSupports = rivets.filter(({isOnSupport}) => isOnSupport).length;
            if(rivets.length) add("Rivets, 3.2 mm", rivets.length, this.#panelName + ": " + [[rivets.length - onSupports, "into the extrusion's back leg"], [onSupports, "into the 25x25 supports"]].filter(([qty]) => qty).map(([qty, text]) => qty + " " + text).join(", ") + ". " + rivet.hole + " mm holes");
            if(hasBox) {
                  if(build.screwDepth) add("Capping screws", 2 * (this.#screwCentres(width).length + this.#screwCentres(height).length) * sides, "Through the side of the capping, " + ModalLightbox3D.#SCREW.fromEnd + " mm in from each end, then " + ModalLightbox3D.#SCREW.spacing + " mm apart at most");
                  if(split) add("Joiner screws", split.screwCount(sides), LightboxSplit.SCREWS_PER_HALF + " through each half of every joiner block, " + 2 * LightboxSplit.SCREWS_PER_HALF + " a block");
            }

            const size = [width, height, this.#totalDepth].map(value => f(value)).join(" x "), boxes = spec.boxQty > 1 ? "For one box. This job has " + spec.boxQty : "For one box";
            const pitchOf = (list, whole) => list.length > 1 ? Math.min(...list.slice(1).map((at, i) => at - list[i])) : whole;
            const summary = [
                  ["Size", size + " mm"], ["Quantity", spec.boxQty ? String(spec.boxQty) : "1"], ["Sides", sides === 2 ? "Double-sided" : "Single-sided"],
                  ...(hasBox ? [["Extrusion", build.name]] : []), ...(spec.finishText ? [["Finish", spec.finishText]] : []), ...(spec.coating ? [spec.coating.litresPerSqm ? ["2pac", roundNumber(spec.coating.sqm, 2) + " m\u00b2 a box, " + roundNumber(spec.coating.sqm * spec.coating.litresPerSqm, 2) + " L"] : ["Powdercoat", roundNumber(spec.coating.charged.sqm, 2) + " m\u00b2 a box, coat only"]] : []),
                  ...(split ? [["Pieces", split.sizes.map(value => f(value)).join(" + ") + (split.isAlongWidth ? ", left to right" : ", bottom to top")]] : []),
                  ...(count ? [["LEDs", count + (sides === 2 ? " (" + count / 2 + " a side)" : "") + (spec.ledName ? ", " + spec.ledName.replace("LED Module - ", "") : "")]] : []), ...(count && spec.ledCode ? [["LED code", spec.ledCode]] : []),
                  ...(plan?.transformers.length ? [["Transformers", plan.transformers.length + " x " + wiring.transformerName]] : [])
            ];
            const cuts = hasBox ? this.#cutList() : [], weld = hasBox ? this.#weldPieces() : [];
            return {
                  size, boxes, date: new Date().toLocaleDateString("en-AU"), summary, cuts, sheets, parts, weld, panels, panelName: this.#panelName, face, plan, coating: this.#coatingData(), ledCode: count ? spec.ledCode ?? "" : "",
                  supports: sides === 1 && this.#hasSupports ? this.#supportMembers(this.#supportCentres).map(({vertical, at, from, to}) => ({vertical, at, from, to, size: ModalLightbox3D.#SUPPORT.size})) : [], columns, rows, led, rivet, bead: {...bead, mlEach: this.#siliconeMl / Math.max(1, count)},
                  pitch: {x: pitchOf(columns, width - 60), y: pitchOf(rows, height - 60)}, lightColour: light.stops[0], transformerColours: ModalLightbox3D.#TRANSFORMER_COLOURS, transformerName: wiring?.transformerName ?? "",
                  contents: [
                        ...(cuts.length ? ["Cut list"] : []), "Parts and materials", ...(weld.length ? ["Welding schedule"] : []), ...images.slice(1).map(({title}) => title),
                        ...(panels.length ? [this.#panelName + "s", "Router drawings, each with its cut file on the next page (the page is the panel's real size)"] : []), ...(face ? ["Acrylic face, with its cut file"] : []),
                        ...(plan ? ["LED wiring, with every joint keyed J1, J2...", "Cable cut list", "A close-up of every joint's Wagos"] : [])
                  ]
            };
      }

      // ----- model -----

      #requestRebuild() {
            if(!this.#renderer || this.#rebuildFrame) return;
            this.#rebuildFrame = requestAnimationFrame(() => {
                  this.#rebuildFrame = 0;
                  this.#rebuild();
            });
      }

      #clear(group) {
            group.traverse(child => {
                  child.geometry?.dispose();
                  child.material?.map?.dispose();
                  child.material?.emissiveMap?.dispose();
                  child.material?.dispose();
                  if(child.isInstancedMesh) child.dispose();
            });
            group.clear();
      }

      /** where the box is cut off on the right; a cut always clears the right-hand side's extrusion */
      get #cutX() {
            const {width} = this.#spec;
            if(!(this.#view.cut > 0)) return Infinity;
            const right = width / 2 - 75, left = -width / 2 + 75;
            return right <= left ? 0 : right - (right - left) * this.#view.cut / 100;
      }

      /** Cutaway takes the face back further than the box, so the LEDs behind it show; the profile view cuts both together */
      get #faceCutX() {
            const cutX = this.#cutX, left = -this.#spec.width / 2 + 75;
            return cutX < Infinity && this.#view.peel ? Math.max(Math.min(left, cutX), cutX - (cutX - left) * 0.55) : cutX;
      }

      /** the run across the box that evenly spaced vertical (or horizontal) members divide up */
      #span(vertical) {return vertical ? {size: this.#spec.width, length: this.#spec.height} : {size: this.#spec.height, length: this.#spec.width};}

      #rebuild() {
            const {hidden, explode, measures} = this.#view, spec = this.#spec, THREE = this.#THREE;
            this.#clear(this.#model);
            this.#clear(this.#measures);
            const apart = explode / 100 * ModalLightbox3D.#EXPLODE_MM;
            //these run across the joins, so they go on once the pieces are together (pulled apart, they're in front of the pieces, still whole)
            const goesOnLast = new Set(this.#view.separate > 0 && !(explode > 0) ? ["face", "capping", "screws", "sailtrack"] : []), isShown = (part) => !hidden.has(part) && !goesOnLast.has(part);

            const side = new THREE.Group();
            this.#addSide(side, apart, isShown);
            side.position.z = this.#sideOffset + (spec.sides === 2 ? apart * 0.8 : 0);
            this.#model.add(side);
            if(spec.sides === 2) {
                  const rear = new THREE.Group();
                  rear.scale.z = -1;
                  const mirrored = new THREE.Group();
                  this.#addSide(mirrored, apart, isShown, 1);
                  mirrored.position.copy(side.position);
                  rear.add(mirrored);
                  this.#model.add(rear);
            }
            if(spec.frameDepth > 0 && !hidden.has("frame")) this.#addFrame(this.#mitreSplit(apart));
            this.#separatePieces();
            if(measures) this.#addMeasures();
            this.#bounds = new THREE.Box3().setFromObject(this.#model).expandByObject(this.#measures).getBoundingSphere(new THREE.Sphere());
            this.#bounds.radius = Math.max(1, this.#bounds.radius) * 1.05;
            if(this.#view.shadows) this.#castShadows();
            this.#onCameraMove();
      }

      /** how far each piece of a split box is moved along the split, from its place */
      get #pieceShifts() {
            const {split} = this.#spec, gap = this.#view.separate / 100 * ModalLightbox3D.#SEPARATE_MM;
            return split ? split.sizes.map((_, i) => (i - split.joins.length / 2) * gap) : [0];
      }

      /** moves everything that's drawn along with the piece it's in; cables stretch across the gaps. userData.isWhole = parts that aren't cut at the joins, left where they are. userData.piece = a part that belongs to one piece but reaches into the next */
      #separatePieces() {
            const {split} = this.#spec;
            if(!split || !(this.#view.separate > 0)) return;
            const axis = split.isAlongWidth ? 0 : 1, shifts = this.#pieceShifts, joins = split.joins, count = joins.length;
            const shiftAt = (at) => {
                  let i = 0;
                  while(i < count && at > joins[i]) i++;
                  return shifts[i];
            };
            const move = (child) => {
                  if(child.userData.isWhole) return;
                  child.children.forEach(move);
                  if(child.isInstancedMesh) {
                        const values = child.instanceMatrix.array, length = values.length;
                        for(let i = 12 + axis; i < length; i += 16) values[i] += shiftAt(values[i]);
                        child.computeBoundingSphere();
                  } else if(child.isSprite || child.userData.isTag) {
                        child.position.setComponent(axis, child.position.getComponent(axis) + shiftAt(child.position.getComponent(axis)));
                  } else if(child.isMesh || child.isLineSegments) {
                        //whole triangles (or lines) move together, by where their middle is
                        const values = child.geometry.attributes.position.array, length = values.length, {piece, isStretchy} = child.userData;
                        const corners = isStretchy ? 1 : child.isMesh ? 3 : 2;
                        for(let i = axis; i < length; i += corners * 3) {
                              let middle = 0;
                              for(let k = 0; k < corners; k++) middle += values[i + k * 3];
                              const shift = piece === undefined ? shiftAt(middle / corners) : shifts[piece];
                              for(let k = 0; k < corners; k++) values[i + k * 3] += shift;
                        }
                  }
            };
            move(this.#model);
      }

      #mitreSplit(apart) {
            const {width, height} = this.#spec;
            return apart * ModalLightbox3D.#MITRE_APART * Math.max(1, Math.max(width, height) / ModalLightbox3D.#MITRE_BOX_MM);
      }

      /** one lit side, its back edge at z 0 and its face towards +z. apart = how far the parts are pulled from each other */
      #addSide(group, apart, isShown, side = 0) {
            const spec = this.#spec, build = this.#build, colours = {body: spec.bodyColour ?? "#c3c8ce", mill: "#aeb4bb"};
            const isFlex = spec.extrusion === "flexface", isBanner = spec.extrusion === "banner";
            const isDouble = spec.sides === 2;

            //the extrusion is four mitred lengths, and so is everything fixed round it
            const split = this.#mitreSplit(apart);
            if(isShown("box")) {
                  this.#addSweep(group, this.#profile(build.box), {material: this.#paint({isPainted: !isFlex}), out: -this.#inset, split, isJoined: true});
                  if(this.#view.coating) this.#addCoat(group, "box", {out: -this.#inset, split, isJoined: true});
                  this.#addMitreLines(group, this.#profile(build.box), {colour: colours.body, out: -this.#inset, split});
                  this.#addJoinLines(group, {colour: colours.body, split});
            }
            if(spec.split && isShown("joiners")) this.#addJoiners(group, split);
            //not cut at the joins of a split box
            const whole = new this.#THREE.Group();
            whole.userData.isWhole = true;
            group.add(whole);
            if(isShown("capping")) {
                  //the angle comes off forwards, the flexface cover plate snaps on from outside
                  const place = {z: isFlex ? 0 : apart * (isDouble ? 1.3 : 1), split: isFlex ? split + apart * 0.25 : split};
                  this.#addSweep(whole, this.#profile(build.capping), {material: this.#paint(), ...place});
                  if(this.#view.coating) this.#addCoat(whole, "capping", {from: build.depth - (spec.coating?.areas.find(({part}) => part === "capping")?.side ?? 0), ...place});
                  this.#addSeams(whole, {colour: colours.body, ...place});
            }
            if(build.screwDepth && isShown("screws")) this.#addScrews(whole, {z: apart * (isDouble ? 1.3 : 1), out: split + apart * 0.1});
            if(build.sailtrack && isShown("sailtrack")) this.#addSweep(whole, this.#profile(build.sailtrack), {colour: "#8f98a3", out: -this.#inset, z: apart * (isDouble ? 0.75 : 0.55), split});

            if(spec.hasFace && isShown("face")) {
                  const cutX = this.#faceCutX;
                  const material = this.#faceMaterial();
                  const faceZ = apart * (isDouble ? 0.95 : isFlex ? 0.75 : 0.6);
                  if(isFlex) {
                        //from the sailtrack out to the nose of the extrusion, round it and across the front
                        const banner = [[[98, 13.2], [145.4, 2.5], [147, 3], [147.2, 5], [147.2, 60], [146.6, 60], [146.6, 5], [146.3, 3.6], [145.4, 3.1], [98, 13.8]]];
                        this.#addSweep(whole, banner, {material, cutX, z: faceZ});
                        this.#addSlab(whole, {inset: 60, from: 146.6 + faceZ, thickness: 0.6, material, cutX});
                  } else if(isBanner) {
                        //forwards out of the sailtrack, then across behind the 70 mm leg
                        const banner = [[[132, 31.2], [147.6, 31.2], [147.6, 60], [147, 60], [147, 31.8], [132, 31.8]]];
                        this.#addSweep(whole, banner, {material, cutX, out: -this.#inset, z: faceZ});
                        this.#addSlab(whole, {inset: 60 + this.#inset, from: build.faceAt + faceZ, thickness: spec.faceThickness, material, cutX});
                  } else {
                        this.#addSlab(whole, {inset: 5, from: build.faceAt + faceZ, thickness: spec.faceThickness, material, cutX});
                  }
            }

            //single-sided: the panel closes the back, inside the lip. Double-sided: it goes in from the front and lies on the leg
            //(on the supports, if they cross the leg)
            const restsOn = this.#hasSupports ? build.support.depth + ModalLightbox3D.#SUPPORT.size : build.leg?.depth;
            const panelTop = isDouble ? restsOn + ModalLightbox3D.#PANEL_MM : build.lip;
            const panelZ = isDouble ? apart * 0.55 : -apart;
            if(spec.hasPanel && isShown("panel")) {
                  this.#addPanel(group, panelTop - ModalLightbox3D.#PANEL_MM + panelZ);
            }
            if(spec.hasPanel && isShown("rivets")) {
                  //in from behind on a single-sided box, from the front on a double-sided one
                  this.#addRivets(group, {side, z: isDouble ? panelTop + panelZ + apart * 0.12 : panelTop - ModalLightbox3D.#PANEL_MM + panelZ - apart * 0.15, isFromFront: isDouble});
            }
            if(this.#wiring) this.#addWiring(group, {side, z: panelTop + panelZ, isShown});
            if(spec.isLit && isShown("leds")) this.#addLeds(group, panelTop + panelZ);
            if(spec.isLit && isShown("silicone")) this.#addSilicone(group, panelTop + panelZ);

            if(this.#hasSupports && isShown("supports")) {
                  const {size, wall} = ModalLightbox3D.#SUPPORT;
                  this.#supportMembers(this.#supportCentres).forEach(member => this.#addTube(group, {...member, z: build.support.depth, width: size, depth: size, wall, colour: colours.mill}));
            }
            if(this.#hasGussets && isShown("gussets")) this.#addGussets(group, split);
      }

      /** a faint line round the outside of the extrusion at each join, up to where the capping covers it */
      #addJoinLines(group, {colour, split}) {
            const {width, height} = this.#spec, side = this.#build.seam.side, points = [], clear = 0.3 - this.#inset + split;
            if(!(side > 0) || this.#view.separate > 0) return;
            this.#joins(true).filter(at => at < this.#cutX).forEach(at => [1, -1].forEach(end => points.push(at, end * (height / 2 + clear), 0, at, end * (height / 2 + clear), side)));
            this.#joins(false).forEach(at => (this.#cutX < Infinity ? [-1] : [1, -1]).forEach(end => points.push(end * (width / 2 + clear), at, 0, end * (width / 2 + clear), at, side)));
            if(points.length) this.#addLineSegments(group, points, colour);
      }

      /**
       * The RHS blocks across each join, two in each extrusion that meets there, fixed in the left (or lower) piece and sliding into the next,
       * with two screws through each half of every block. The screws are drawn from inside the box, where they don't mark the paint.
       */
      #addJoiners(group, split) {
            const THREE = this.#THREE, {width, height, split: {joins, isAlongWidth}} = this.#spec, {size, wall, inset, depths} = this.#build.joiners, cutX = this.#cutX;
            const half = LightboxSplit.JOINER_MM / 2, square = (reach) => [[-reach, -reach], [reach, -reach], [reach, reach], [-reach, reach]], outlines = [square(size / 2), square(size / 2 - wall)];
            const across = (isAlongWidth ? height : width) / 2 - this.#inset + split, screws = [], clear = 0.5;
            joins.forEach((join, piece) => {
                  const blocks = this.#newBuilder();
                  [1, -1].forEach(end => {
                        if(isAlongWidth ? join + half > cutX : end > 0 && cutX < Infinity) return;
                        const place = (along, u, d) => isAlongWidth ? [along, end * (across - u), d] : [end * (across - u), along, d];
                        depths.forEach(depth => {
                              this.#addPrism(blocks, outlines, ([d, u], t) => place(join + (t ? half : -half), inset + u, depth + d), {caps: true});
                              const inwards = isAlongWidth ? new THREE.Vector3(0, -end, 0) : new THREE.Vector3(-end, 0, 0);
                              [-0.7, -0.3, 0.3, 0.7].map(share => share * half).forEach(offset => screws.push(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), inwards))
                                    .setPosition(...place(join + offset, this.#build.inner + clear, depth))));
                        });
                  });
                  this.#addMesh(group, blocks, {colour: "#aeb4bb"}).forEach(mesh => {mesh.userData.piece = piece;});
            });
            this.#addScrewsAt(group, screws);
      }

      /** centres of evenly spaced members, from the middle of the box */
      #spread({count, vertical, centres}) {
            if(centres) return centres;//a split box: worked out piece by piece
            const {size} = this.#span(vertical);
            return Array.from({length: count}, (_, i) => size * (i + 1) / (count + 1) - size / 2);
      }

      /** screws along one length of capping, from its middle: 25 mm in from each end, then evenly spaced at 600 mm or a little less */
      #screwCentres(length) {
            const {fromEnd, spacing} = ModalLightbox3D.#SCREW, run = length - 2 * fromEnd;
            if(!(run > 0)) return [0];
            const gaps = Math.ceil(run / spacing);
            return Array.from({length: gaps + 1}, (_, i) => run * i / gaps - run / 2);
      }

      /** through the middle of the capping's side into the wall, on all four sides. z = moved with the capping, out = pulled out of it */
      #addScrews(group, {z, out}) {
            const THREE = this.#THREE, {width, height} = this.#spec, screw = ModalLightbox3D.#SCREW, cutX = this.#cutX;
            const d = this.#build.screwDepth + z, places = [];
            const add = (x, y, normal) => {
                  if(x + screw.head > cutX) return;
                  places.push(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)).setPosition(x, y, d));
            };
            [1, -1].forEach(end => {
                  this.#screwCentres(width).forEach(x => add(x, end * (height / 2 + out), new THREE.Vector3(0, end, 0)));
                  this.#screwCentres(height).forEach(y => add(end * (width / 2 + out), y, new THREE.Vector3(end, 0, 0)));
            });
            this.#addScrewsAt(group, places);
      }

      /** a screw at each place (a matrix), built pointing up: the surface it's in is at 0 */
      #addScrewsAt(group, places) {
            if(!places.length) return;
            const THREE = this.#THREE;
            const addAll = (geometry, material) => {
                  const mesh = new THREE.InstancedMesh(geometry, material, places.length);
                  places.forEach((place, i) => mesh.setMatrixAt(i, place));
                  mesh.computeBoundingSphere();
                  group.add(mesh);
            };
            const steel = new THREE.MeshStandardMaterial({color: "#e3e7ec", roughness: 0.25, metalness: 0.6});
            const dark = new THREE.MeshBasicMaterial({color: "#20242a"});
            const {head, headHeight, shank, length} = ModalLightbox3D.#SCREW;
            addAll(new THREE.CylinderGeometry(head * 0.75, head, headHeight, 20).translate(0, headHeight / 2, 0), steel);
            addAll(new THREE.CylinderGeometry(shank, shank * 0.6, length, 12).translate(0, -length / 2, 0), steel);
            [[head, 0.9], [0.9, head]].forEach(([w, l]) => addAll(new THREE.BoxGeometry(w, 0.4, l).translate(0, headHeight + 0.1, 0), dark));
      }

      /** a side's LED panel, in its pieces: 1 mm short of its opening all round. A double-sided box's goes in from the front, between the inner walls */
      #panelRects() {
            const build = this.#build, gap = ModalLightbox3D.#PANEL_GAP, inset = this.#inset + (this.#spec.sides === 2 && build.leg ? build.leg.panelInset : build.wall + gap);
            const ends = {outer: inset, joined: gap}, down = this.#runs(false, ends);
            return this.#runs(true, ends).flatMap(([x1, x2]) => down.map(([y1, y2]) => ({x1, x2, y1, y2}))).filter(({x1, x2, y1, y2}) => x2 > x1 && y2 > y1);
      }

      /** the silicone for a whole box, with some waste */
      get #siliconeMl() {
            const {diameter, waste} = ModalLightbox3D.#BEAD, {columns, rows, sides} = this.#spec;
            return Math.PI * (diameter / 2) ** 2 * ModalLightbox3D.#LED.width / 1000 * columns * rows * sides * waste;
      }

      /**
       * What a rivet can't go through or near on one side's panel, as a test. The wires run between the panel and the supports, so
       * the holes are kept well clear of them. isAtEdge = a rivet into the extrusion's flange: a support lying over it leaves its tail no room.
       */
      #rivetTest(side) {
            const led = ModalLightbox3D.#LED, {edge} = ModalLightbox3D.#RIVET, rects = this.#panelRects(), {columns, rows} = this.#ledCentres, {sides} = this.#spec;
            const plan = this.#wiring, slots = this.#panelSlots(), {size} = ModalLightbox3D.#SUPPORT;
            //the red and the white each, because they lie to either side of the pair's middle
            const wires = (plan?.cables ?? []).filter(cable => cable.side === side).flatMap(cable => [0, 1].map(polarity => LEDWiringPlan.wireRoute(cable, polarity))).flatMap(path => {
                  return path.slice(1).map(([bx, by], i) => {
                        const [ax, ay] = path[i];
                        return {ax, ay, dx: bx - ax, dy: by - ay, length: (bx - ax) ** 2 + (by - ay) ** 2, left: Math.min(ax, bx), right: Math.max(ax, bx), low: Math.min(ay, by), high: Math.max(ay, by)};
                  });
            });
            const wagos = (plan?.joints ?? []).filter(joint => joint.side === side).map(joint => {
                  const {w, h} = LEDWiringPlan.footprint(joint);
                  return {x: joint.x, y: joint.y, w: w + 7, h: h + 7};
            });
            const holes = (plan?.holes ?? []).filter(hole => hole.side === side).map(({x, y}) => ({x, y, w: 17, h: 17}));
            const boxes = [...wagos, ...holes, ...slots.map(({x1, x2, y1, y2}) => ({x: (x1 + x2) / 2, y: (y1 + y2) / 2, w: (x2 - x1) / 2 + 8, h: (y2 - y1) / 2 + 8}))];
            const supports = sides === 1 && this.#hasSupports ? this.#supportMembers(this.#supportCentres) : [];
            const isInside = (x, y, box) => Math.abs(x - box.x) < box.w && Math.abs(y - box.y) < box.h;
            return ([x, y], isAtEdge, clear) => {
                  if(!rects.some(({x1, x2, y1, y2}) => x >= x1 + edge && x <= x2 - edge && y >= y1 + edge && y <= y2 - edge)) return false;
                  if(rows.some(row => Math.abs(row - y) < led.height / 2 + 9) && columns.some(column => Math.abs(column - x) < led.width / 2 + 7)) return false;
                  if(boxes.some(box => isInside(x, y, box))) return false;
                  if(isAtEdge && supports.some(({vertical, at}) => Math.abs((vertical ? x : y) - at) < size / 2 + 6)) return false;
                  //thousands of these are looked at: no globals in here (see "sandbox" in CLAUDE.md)
                  return wires.every(({ax, ay, dx, dy, length, left, right, low, high}) => {
                        if(x < left - clear || x > right + clear || y < low - clear || y > high + clear) return true;
                        let t = length ? ((x - ax) * dx + (y - ay) * dy) / length : 0;
                        t = t < 0 ? 0 : t > 1 ? 1 : t;
                        return (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2 >= clear * clear;
                  });
            };
      }

      /**
       * the rivets that hold one side's LED panel: into the back flange on all four sides and into every 25 mm support, evenly spaced at
       * 400 mm or a little less, each moved along to the nearest spot clear of the LEDs, wires and Wagos.
       * In a double-sided box without a frame the panel lies on the supports instead of the flange, so it's riveted to those only.
       * @returns {{x: number, y: number, isOnSupport: boolean}[]}
       */
      #rivetPlaces(side) {return this.#rivets[side] ??= this.#planRivets(side);}

      #planRivets(side) {
            const {width, height, sides} = this.#spec, {fromEnd, spacing, clear} = ModalLightbox3D.#RIVET, places = [], isClear = this.#rivetTest(side), step = 5;
            const addAlong = (from, to, place, isOnSupport) => {
                  const run = to - from - 2 * fromEnd, gaps = Math.ceil(run / spacing), spots = [];
                  const isFree = (at, room) => at >= from + 10 && at <= to - 10 && spots.every(other => Math.abs(other - at) >= 40) && isClear(place(at), !isOnSupport, room);
                  /** the nearest clear spot, or null */
                  const nearest = (at, most) => {
                        for(const room of clear) {
                              for(let away = 0; away <= most; away += step) {
                                    if(isFree(at - away, room)) return at - away;
                                    if(isFree(at + away, room)) return at + away;
                              }
                        }
                        return null;
                  };
                  (run > 0 ? Array.from({length: gaps + 1}, (_, i) => from + fromEnd + run * i / gaps) : [(from + to) / 2]).forEach((at, i, {length}) => {
                        //the end's own rivet is looked for further along, so the panel's end isn't left loose
                        const spot = nearest(at, spacing / 2) ?? (i === 0 || i === length - 1 ? nearest(at, spacing - 40) : null);
                        if(spot !== null) spots.push(spot);
                  });
                  //moving them can leave two too far apart: another goes between
                  for(let tries = 0; tries < 20; tries++) {
                        spots.sort((a, b) => a - b);
                        const i = spots.findIndex((spot, k) => k && spot - spots[k - 1] > spacing + 0.1);
                        const extra = i > 0 ? nearest((spots[i] + spots[i - 1]) / 2, (spots[i] - spots[i - 1]) / 2 - 40) : null;
                        if(extra === null) break;
                        spots.push(extra);
                  }
                  spots.forEach(at => {
                        const [x, y] = place(at);
                        places.push({x, y, isOnSupport});
                  });
            };
            const members = this.#hasSupports ? this.#supportMembers(this.#supportCentres) : [], end = this.#inset + this.#build.support.inset;
            members.forEach(({vertical, at, from, to}) => {
                  //measured from the outside of the box, not the end of the support
                  const stops = [from, to].map(stop => Math.abs(Math.abs(stop) + end - this.#span(vertical).length / 2) < 0.1 ? stop + Math.sign(stop) * end : stop);
                  addAlong(...stops, (along) => vertical ? [at, along] : [along, at], true);
            });
            if(sides === 2 && members.length) return places;
            const inset = this.#inset + this.#build.rivet[sides - 1];
            //a split box's panel is in pieces, each held on its own
            [1, -1].forEach(end => {
                  this.#runs(true).forEach(run => addAlong(...run, (x) => [x, end * (height / 2 - inset)], false));
                  this.#runs(false).forEach(run => addAlong(...run, (y) => [end * (width / 2 - inset), y], false));
            });
            return places;
      }

      /** z = the panel's surface under the rivets' heads */
      #addRivets(group, {side, z, isFromFront}) {
            const THREE = this.#THREE, {head, headHeight, shank, length} = ModalLightbox3D.#RIVET;
            const places = this.#rivetPlaces(side).filter(({x}) => x + head < this.#cutX);
            if(!places.length) return;
            const material = new THREE.MeshStandardMaterial({color: "#b9c0c8", roughness: 0.3, metalness: 0.6});
            const direction = isFromFront ? 1 : -1, matrix = new THREE.Matrix4();
            [new THREE.CylinderGeometry(head * 0.55, head, headHeight, 18).translate(0, headHeight / 2, 0), new THREE.CylinderGeometry(shank, shank, length, 10).translate(0, -length / 2, 0)].forEach(geometry => {
                  const mesh = new THREE.InstancedMesh(geometry.rotateX(direction * Math.PI / 2), material, places.length);
                  places.forEach(({x, y}, i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, y, z)));
                  mesh.computeBoundingSphere();
                  group.add(mesh);
            });
      }

      /** the LEDs' leads, the 16 AWG loops and feeds, their Wagos, the transformers and the groups' tints. z = the panel's front */
      #addWiring(group, {side, z, isShown}) {
            const THREE = this.#THREE, plan = this.#wiring, cutX = this.#cutX;
            if(isShown("cables")) {
                  const wires = {red: this.#newBuilder(), white: this.#newBuilder()}, copper = this.#newBuilder();
                  plan.cables.filter(cable => cable.side === side).forEach(({kind, points, ends, level = 0, height}) => {
                        const isLead = kind === "lead", radius = isLead ? 0.9 : 1.4, apart = isLead ? 1.5 : 1.9;
                        const up = z + (height ?? (isLead ? 2.5 : kind === "loop" ? 5 : LEDWiringPlan.FEED_HEIGHT + level * LEDWiringPlan.FEED_LAYER));
                        ["red", "white"].forEach((colour, polarity) => {
                              const sign = polarity ? -1 : 1, path = points.map(([x, y, own]) => [x + sign * apart, y + sign * apart, own === undefined ? up : z + own]);
                              if(!ends) return this.#addWire(wires[colour], path, radius);
                              const [start, end] = ends.map((end, i) => end ? this.#portRun(end, polarity, path[i ? path.length - 1 : 0], z) : null);
                              this.#addTubeWire(wires[colour], ModalLightbox3D.bend([...(start ? [...start.run].reverse() : []), ...path, ...(end ? end.run : [])]), radius);
                              //the stripped ends, seen through the housing
                              [start, end].filter(Boolean).forEach(({run, tip}) => this.#addTubeWire(copper, [run[run.length - 1], tip], radius * 0.62));
                        });
                  });
                  this.#addMesh(group, copper, {material: new THREE.MeshStandardMaterial({color: "#d08a5a", roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide}), isStretchy: true});
                  Object.entries({red: "#d22f2f", white: "#fafafa"}).forEach(([name, colour]) =>
                        this.#addMesh(group, wires[name], {material: name === "white" ? new THREE.MeshBasicMaterial({color: colour, side: THREE.DoubleSide}) : new THREE.MeshStandardMaterial({color: colour, roughness: 0.5, side: THREE.DoubleSide}), isStretchy: true}));

                  this.#addWagos(group, plan.joints.filter(joint => joint.side === side && joint.x + 60 < cutX), z, isShown("groups"));
                  const holes = this.#newBuilder();
                  plan.holes.filter(hole => hole.side === side && hole.x < cutX).forEach(({x, y}) => this.#addBlock(holes, [x, y, z + 1.5], [14, 14, 3]));
                  this.#addMesh(group, holes, {colour: "#24272c", isGlossy: false});
            }

            if(isShown("transformers")) {
                  //in front of the cables along the bottom, and never through the face
                  const run = plan.runs.find(run => run.side === side);
                  const base = z + (run ? LEDWiringPlan.FEED_HEIGHT + run.level * LEDWiringPlan.FEED_LAYER + 3 : 3), deep = Math.max(10, Math.min(50, this.#build.faceAt - (base - (this.#view.explode > 0 ? z - 3 : 0)) - 6));
                  plan.transformers.filter(transformer => transformer.side === side && transformer.x + transformer.length / 2 < cutX).forEach(({number, x, y, length, height}) => {
                        const box = this.#newBuilder(), stripe = this.#newBuilder();
                        this.#addBlock(box, [x, y, base + deep / 2], [length, height, deep]);
                        this.#addMesh(group, box, {colour: "#7d858f"});
                        this.#addBlock(stripe, [x, y, base + deep + 0.5], [length * 0.94, height * 0.8, 1]);
                        this.#addMesh(group, stripe, {material: new THREE.MeshBasicMaterial({color: this.#transformerColour(number - 1), side: THREE.DoubleSide})});
                        this.#addTag(group, this.#transformerName(number), [x, y, base + deep + 3], {width: length * 0.88, height: height * 0.85, isPlain: true});
                  });
            }
            if(isShown("groups")) this.#addGroupTints(group, {side, z});
      }

      /** a wire's way into its Wago's port, from the end of its path to just inside the entry, and the tip of its bare copper */
      #portRun({joint, way}, polarity, last, z) {
            const {x, y, out, height} = LEDWiringPlan.port(joint, polarity, way), up = z + ModalLightbox3D.#WAGO_BASE + height;
            const at = (distance) => [x + out[0] * distance, y + out[1] * distance, up];
            const run = [at(joint.room), at(-2)];
            return {run, tip: at(-11)};
      }

      /** a round wire along a path, in one piece so its bends are smooth, stopping where the box is cut away */
      #addTubeWire(builder, path, radius, sides = 8) {
            const cutX = this.#cutX, unit = (vector) => {const length = Math.hypot(...vector) || 1; return vector.map(value => value / length);};
            const minus = (a, b) => a.map((value, k) => value - b[k]), cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
            let across = null;
            const rings = path.map((point, i) => {
                  const along = unit(minus(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
                  //carried on from the last ring, so the wire doesn't twist
                  const seed = across ?? (Math.abs(along[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]), dot = seed[0] * along[0] + seed[1] * along[1] + seed[2] * along[2];
                  across = unit(seed.map((value, k) => value - along[k] * dot));
                  const up = cross(along, across);
                  return Array.from({length: sides}, (_, k) => {
                        const cos = Math.cos(k / sides * 2 * Math.PI) * radius, sin = Math.sin(k / sides * 2 * Math.PI) * radius;
                        return point.map((value, axis) => value + across[axis] * cos + up[axis] * sin);
                  });
            });
            rings.slice(1).forEach((ring, i) => {
                  if(path[i][0] > cutX || path[i + 1][0] > cutX) return;
                  ring.forEach((point, k) => {
                        const next = (k + 1) % sides, last = rings[i];
                        builder.walls.push(...last[k], ...last[next], ...ring[next], ...last[k], ...ring[next], ...point);
                  });
            });
      }

      /** rounds the corners of a path [x, y, z][] */
      static bend(points, radius = 8) {
            const path = points.filter((point, i) => !i || Math.hypot(...point.map((value, k) => value - points[i - 1][k])) > 1.5);
            return path.flatMap((point, i) => {
                  if(!i || i === path.length - 1) return [point];
                  const towards = (other) => {
                        const length = Math.hypot(...other.map((value, k) => value - point[k])), share = Math.min(radius, length / 2) / length;
                        return point.map((value, k) => value + (other[k] - value) * share);
                  };
                  const from = towards(path[i - 1]), to = towards(path[i + 1]);
                  return [from, ...[0.2, 0.4, 0.6, 0.8].map(t => point.map((value, k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * value + t * t * to[k])), to];
            });
      }

      /**
       * A Wago of the 221 series for each polarity at each joint: a clear housing with the current bar and clamps showing through it, and an
       * orange lever for every way, whose rounded end is over the wire entry with two arms running back round a clear window
       */
      #addWagos(group, joints, z, hasNames) {
            const THREE = this.#THREE, clear = this.#newBuilder(), ribs = this.#newBuilder(), levers = this.#newBuilder(), metal = this.#newBuilder(), entries = this.#newBuilder();
            const pitch = LEDWiringPlan.WAGO_PITCH;
            joints.forEach((joint) => {
                  const {ways, x, y, facing: [fx, fy]} = joint, {width, height, depth} = LEDWiringPlan.WAGO[ways];
                  const isInline = ways === 1, isDouble = ways === 10, columns = Math.min(5, ways), half = depth / 2, base = z + ModalLightbox3D.#WAGO_BASE;
                  [0, 1].forEach(polarity => {
                        const centre = (polarity ? -1 : 1) * (width / 2 + 1);
                        //v = towards the wire entries from the middle, u = way by way, h = up from the base
                        const place = (u, v, h) => fy ? [x + centre + u, y + fy * v, base + h] : [x + fx * v, y + centre + u, base + h];
                        //a shape seen from the side [v, h], run from u1 to u2; and a block
                        const along = (builder, outline, u1, u2) => this.#addPrism(builder, [outline], ([v, h], t) => place(t ? u2 : u1, v, h), {caps: true});
                        const block = (builder, [u1, u2], [v1, v2], [h1, h2]) => along(builder, [[v1, h1], [v2, h1], [v2, h2], [v1, h2]], u1, u2);

                        //the top slopes down to the entries (both ends of an inline one, both decks of a 10-way)
                        const top = (v) => height - (v > half - 5 ? (v - half + 5) * 0.42 : 0) - 0.9;
                        const front = [[half - 5, top(0)], [half, top(half)]], back = isInline ? [[-half, top(half)], [5 - half, top(0)]] : [[-half, height - 2], [1.5 - half, top(0)]];
                        const upper = [...back, ...front], lower = isDouble ? upper.map(([v, h]) => [v, height - h]).reverse() : [[half, 0], [-half, 0]];
                        along(clear, [...upper, ...lower], -width / 2, width / 2);

                        const lever = (u, end, isUnder) => {
                              const w = pitch / 2 - 0.3, reach = half + 0.5, h = (v) => isUnder ? height - top(Math.abs(v)) : top(Math.abs(v));
                              const piece = (outline) => this.#addPrism(levers, [outline], ([across, v], t) => place(u + across, end * v, h(v) + (isUnder ? -1 : 1) * (t ? 1 : -0.3)), {caps: true});
                              //the pad's rounded end, sloping down over the entry; then its flat part, with an arm down each side of the window
                              piece([[-w, half - 5], [-w, reach - 2], [0.4 - w, reach - 1], [1.2 - w, reach - 0.3], [0, reach], [w - 1.2, reach - 0.3], [w - 0.4, reach - 1], [w, reach - 2], [w, half - 5]]);
                              piece([[-w, half - 14], [-w, half - 5], [w, half - 5], [w, half - 14], [w - 0.9, half - 14], [w - 0.9, half - 8.5], [0.9 - w, half - 8.5], [0.9 - w, half - 14]]);
                        };
                        for(let way = 0; way < ways; way++) {
                              const u = isInline ? 0 : (way % 5 - (columns - 1) / 2) * pitch, isUnder = isDouble && way < 5, h = isInline ? height / 2 : isDouble ? (isUnder ? 4 : height - 4) : 3.4;
                              (isInline ? [1, -1] : [1]).forEach(end => {
                                    lever(u, end, isUnder);
                                    //the funnel the wire goes into, round it
                                    [[-2.3, -1.8, -2, 2], [1.8, 2.3, -2, 2], [-1.8, 1.8, -2.3, -1.8], [-1.8, 1.8, 1.8, 2.3]].forEach(([u1, u2, h1, h2]) =>
                                          block(entries, [u + u1, u + u2], [end * (half - 1.5), end * (half + 0.15)], [h + h1, h + h2]));
                                    //the spring clamp on the bare end
                                    block(metal, [u - 1.7, u + 1.7], [end * (half - 11.5), end * (half - 7)], [h + 1, h + 1.6]);
                              });
                              if(way % 5) block(ribs, [u - pitch / 2 - 0.2, u - pitch / 2 + 0.2], [-half + 0.5, half - 0.4], [0.4, top(half) - 0.2]);
                        }
                        //the tinned bar that joins them all
                        block(metal, isInline ? [-1.8, 1.8] : [1.5 - width / 2, width / 2 - 1.5], isInline ? [3 - half + 4, half - 7] : [4.5 - half, 6 - half], isInline ? [2.2, 2.8] : [1.2, height - 2.4]);
                  });
                  if(!hasNames) return;
                  const reach = fy ? half : width + 1;
                  this.#addTag(group, isInline ? "inline" : ways + "-way", [x, y + reach + (fy > 0 ? joint.room : 0) + 9, base + height + 6], {width: 60, height: 13});
            });
            this.#addMesh(group, metal, {material: new THREE.MeshStandardMaterial({color: "#c4c8cc", roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide})});
            this.#addMesh(group, entries, {material: new THREE.MeshStandardMaterial({color: "#8c98a4", roughness: 0.3, side: THREE.DoubleSide})});
            this.#addMesh(group, levers, {material: new THREE.MeshStandardMaterial({color: "#f47a16", roughness: 0.35, side: THREE.DoubleSide})});
            const plastic = (opacity) => new THREE.MeshStandardMaterial({color: "#cfdae4", roughness: 0.08, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide});
            this.#addMesh(group, ribs, {material: plastic(0.5)});
            this.#addMesh(group, clear, {material: plastic(0.34)});
      }

      #transformerColour(index) {
            const colours = ModalLightbox3D.#TRANSFORMER_COLOURS;
            return colours[index % colours.length];
      }

      /** a tint behind each group's LEDs in its transformer's colour, outlined, with its name in the middle */
      #addGroupTints(group, {side, z}) {
            const THREE = this.#THREE, plan = this.#wiring, cutX = this.#cutX, {columns, rows} = this.#ledCentres, {width, height} = this.#spec;
            const pitchX = columns.length > 1 ? columns[1] - columns[0] : width - 80, pitchY = rows.length > 1 ? rows[1] - rows[0] : height - 80;
            plan.groups.filter(({side: own}) => own === side).forEach(({leds, transformer, number}, i) => {
                  //one rectangle for each run of rows that span the same columns
                  const spans = [];
                  [...new Set(leds.map(([, r]) => r))].forEach(r => {
                        const own = leds.filter(led => led[1] === r).map(([c]) => c), from = Math.min(...own), to = Math.max(...own), last = spans[spans.length - 1];
                        if(last && last.from === from && last.to === to) last.top = r;
                        else spans.push({from, to, bottom: r, top: r});
                  });
                  const colour = this.#transformerColour(transformer ?? i), tint = this.#newBuilder(), outline = [];
                  spans.forEach(({from, to, bottom, top}) => {
                        const x1 = columns[from] - pitchX / 2 + 3, x2 = Math.min(cutX, columns[to] + pitchX / 2 - 3), y1 = rows[bottom] - pitchY / 2 + 3, y2 = rows[top] + pitchY / 2 - 3;
                        if(x2 <= x1) return;
                        tint.walls.push(x1, y1, z + 0.5, x2, y1, z + 0.5, x2, y2, z + 0.5, x1, y1, z + 0.5, x2, y2, z + 0.5, x1, y2, z + 0.5);
                        outline.push(...[[x1, y1], [x2, y1], [x2, y1], [x2, y2], [x2, y2], [x1, y2], [x1, y2], [x1, y1]].map(([x, y]) => new THREE.Vector3(x, y, z + 0.8)));
                  });
                  if(!outline.length) return;
                  this.#addMesh(group, tint, {material: new THREE.MeshBasicMaterial({color: colour, transparent: true, opacity: i % 2 ? 0.24 : 0.4, depthWrite: false, side: THREE.DoubleSide})});
                  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(outline), new THREE.LineBasicMaterial({color: colour})));

                  //between two rows, in the middle of its biggest rectangle
                  const area = (span) => (span.to - span.from + 1) * (span.top - span.bottom + 1);
                  const {from, to, bottom, top} = spans.reduce((best, span) => area(span) > area(best) ? span : best);
                  const middle = Math.floor((bottom + top) / 2), x = (columns[from] + columns[to]) / 2;
                  const y = top > bottom ? (rows[middle] + rows[middle + 1]) / 2 : rows[middle] + pitchY * 0.3;
                  if(x < cutX) this.#addTag(group, "G" + number + " \u00b7 " + leds.length + " LEDs" + (transformer === null ? "" : " \u00b7 T" + (transformer + 1)), [x, y, z + 32],
                        {width: Math.max(pitchX, (to - from + 1) * pitchX * 0.9), height: Math.min(pitchY * 0.5, Math.max(40, height * 0.045))});
            });
      }

      /** text that always faces the camera, as big as fits in width x height (mm) */
      #addTag(group, text, position, {width, height, isPlain = false}) {
            const THREE = this.#THREE, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d"), font = "600 44px Inter,Segoe UI,Arial,sans-serif";
            ctx.font = font;
            canvas.width = Math.ceil(ctx.measureText(text).width) + (isPlain ? 8 : 40);
            canvas.height = 64;
            if(!isPlain) {
                  ctx.fillStyle = "#101012";
                  ctx.beginPath();
                  ctx.roundRect(0, 0, canvas.width, canvas.height, 14);
                  ctx.fill();
            }
            ctx.font = font;//setting the size resets it
            ctx.fillStyle = "#ffffff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
            const map = new THREE.CanvasTexture(canvas);
            map.colorSpace = THREE.SRGBColorSpace;
            //a plain one lies on its part; the others turn to face you
            const look = {map, transparent: true, depthWrite: false};
            const sprite = isPlain ? new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(look)) : new THREE.Sprite(new THREE.SpriteMaterial(look));
            const scale = Math.min(width / canvas.width, height / canvas.height);
            sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
            sprite.position.set(...position);
            sprite.userData.isTag = true;
            group.add(sprite);
      }

      /** centres of the LED columns and rows: from half a depth in, evenly spread; a single one sits in the middle (as in the drawing) */
      get #ledCentres() {
            const {width, height, depth, rows, columns, isLit} = this.#spec;
            if(!isLit) return {columns: [], rows: []};
            const spread = (count, size, inset) => Array.from({length: count}, (_, i) => count === 1 ? 0 : inset + i * (size - 2 * inset) / (count - 1) - size / 2);
            const {columnCentres, rowCentres} = this.#spec;//a split box's, spaced piece by piece
            return {columns: columnCentres ?? spread(columns, width, (depth + ModalLightbox3D.#LED.width) / 2), rows: rowCentres ?? spread(rows, height, depth / 2)};
      }

      /**
       * The LEDs stay evenly spaced so the light is even, so a support that would cover some moves to the middle of the nearest gap
       * that has no Wago in it: the Wagos are on the panel before the supports go on.
       * Only single-sided boxes: in a double-sided one the supports are behind the LED panel.
       */
      get #supportCentres() {return this.#supportPlaces ??= this.#placeSupports([]);}

      #placeSupports(joints) {
            const {supports, isLit, sides} = this.#spec, centres = this.#spread(supports), {vertical} = supports, {size} = ModalLightbox3D.#SUPPORT;
            if(!isLit || sides === 2) return centres;
            const leds = vertical ? this.#ledCentres.columns : this.#ledCentres.rows;
            const clearance = ((vertical ? ModalLightbox3D.#LED.width : ModalLightbox3D.#LED.height) + size) / 2 + 2;
            //upright supports only have to miss the groups' own Wagos: a transformer's go round them
            const wagos = joints.filter(joint => !(vertical && joint.isFeed)).map(({ways, x, y, facing}) => {
                  const {width, depth} = LEDWiringPlan.WAGO[ways];
                  return {at: vertical ? x : y, reach: (vertical === (facing[1] !== 0) ? width + 1 : depth / 2) + size / 2 + 2};
            });
            const isOnLed = (at) => leds.some(led => Math.abs(led - at) < clearance), isOnWago = (at) => wagos.some(wago => Math.abs(wago.at - at) < wago.reach);
            const isAtJoin = (at) => this.#joins(vertical).some(join => Math.abs(join - at) < 1.5 * size + 5);//the join's own supports are there
            const gaps = leds.slice(1).map((led, i) => (led + leds[i]) / 2).filter(at => !isAtJoin(at));
            //beside a Wago can do too, where the gap is wide enough
            const places = [...gaps, ...wagos.flatMap(({at, reach}) => [at - reach, at + reach]).filter(at => !isOnLed(at) && !isAtJoin(at) && Math.abs(at) < this.#span(vertical).size / 2 - 60)].filter(at => !isOnWago(at));
            const taken = [];
            return centres.map(centre => {
                  const isFree = (at) => taken.every(other => Math.abs(other - at) > size + 5);
                  const choices = !isOnLed(centre) && !isOnWago(centre) && isFree(centre) ? [centre] : [places.filter(isFree), gaps.filter(isFree), [centre]].find(list => list.length);
                  const place = choices.reduce((best, at) => Math.abs(at - centre) < Math.abs(best - centre) ? at : best);
                  taken.push(place);
                  return place;
            });
      }

      /** the RHS frame between the two sides, 2.5 mm in from the outside so it fits inside the lips */
      #addFrame(split) {
            const {frameDepth: depth, frameWidth: width, frameWall: wall} = this.#spec;
            const half = depth / 2, inset = this.#frameInset, material = this.#spec.bodyColour ? this.#paint() : null, colour = "#9ba3ad";
            const profile = [
                  [[-half, inset], [half, inset], [half, inset + width], [-half, inset + width]],
                  [[-half + wall, inset + wall], [half - wall, inset + wall], [half - wall, inset + width - wall], [-half + wall, inset + width - wall]]
            ];
            this.#addSweep(this.#model, profile, {colour, material, split, isJoined: true});
            if(this.#view.coating) this.#addCoat(this.#model, "frame", {from: -half, at: inset, split, isJoined: true});
            this.#addMitreLines(this.#model, profile, {colour: this.#spec.bodyColour ?? colour, split});
            this.#frameTubes().forEach(member => this.#addTube(this.#model, {...member, z: -half, width, depth, wall, colour}));
      }

      /** the frame's members inside its outline; a split box's pieces are each closed off at the join. {vertical, at, from, to, isJoin} */
      #frameTubes() {
            const {frameWidth: width, frameMembers, split} = this.#spec, ends = {outer: this.#frameInset + width, joined: width};
            const members = !(frameMembers?.count > 0) ? [] : this.#spread(frameMembers).flatMap(at => this.#runs(!frameMembers.vertical, ends).map(([from, to]) => ({vertical: frameMembers.vertical, at, from, to, isJoin: false})));
            this.#besideJoins(width).forEach(at => {
                  const [[from, to]] = this.#runs(!split.isAlongWidth, ends);
                  members.push({vertical: split.isAlongWidth, at, from, to, isJoin: true});
            });
            return members;
      }

      /** from the outside of the box to the outside of the frame */
      get #frameInset() {return this.#inset + this.#build.wall + 0.5;}

      /**
       * one side's gussets: about every metre along each wall, moved beside anything in their way (supports, joins, LEDs, wires going up).
       * @returns {{isAlongWidth: boolean, at: number, end: number}[]} end = 1 top / right, -1 bottom / left
       */
      #gussetPlaces() {return this.#gussetSpots ??= this.#planGussets();}

      #planGussets() {
            if(!this.#hasGussets) return [];
            const {gussets, supports, width, height, isLit} = this.#spec, led = ModalLightbox3D.#LED, reach = ModalLightbox3D.#SLOT.reach + this.#inset, {columns, rows} = this.#ledCentres;
            const routes = (this.#wiring?.cables ?? []).map(cable => LEDWiringPlan.wireRoute(cable));
            return [true, false].flatMap(isAlongWidth => {
                  const across = isAlongWidth ? height : width, blocks = [];
                  const block = (at, half) => blocks.push({at, half});
                  if(supports?.vertical === isAlongWidth) this.#spread(supports).forEach(at => block(at, 18));
                  this.#joins(isAlongWidth).forEach(at => block(at, 32));
                  if(isLit && columns.length * rows.length) {
                        //the LEDs beside the wall, if they're within reach of it
                        const [first, half] = isAlongWidth ? [rows[0], led.height / 2] : [columns[0], led.width / 2];
                        if(first - half + across / 2 < reach + 3) (isAlongWidth ? columns : rows).forEach(at => block(at, (isAlongWidth ? led.width : led.height) / 2 + 8));
                  }
                  return Array.from(this.#spread({count: isAlongWidth ? gussets.alongWidth : gussets.alongHeight, vertical: isAlongWidth})).flatMap(centre => [1, -1].map(end => {
                        const own = [...blocks];
                        //wires that go up past this wall's gussets; the ones along it can't be avoided
                        routes.forEach(path => path.forEach(([x, y], i) => {
                              if(!i) return;
                              const [fromX, fromY] = path[i - 1], [a, b, c, d] = isAlongWidth ? [fromX, x, fromY, y] : [fromY, y, fromX, x];
                              if(Math.abs(a - b) > 8 || Math.max(end * c, end * d) < across / 2 - reach) return;
                              own.push({at: (a + b) / 2, half: Math.abs(a - b) / 2 + 10});
                        }));
                        const isFree = (at) => own.every(({at: other, half}) => Math.abs(other - at) >= half), away = Array.from({length: 61}, (_, i) => i * 5).find(step => isFree(centre - step) || isFree(centre + step));
                        return {isAlongWidth, at: away === undefined ? centre : isFree(centre - away) ? centre - away : centre + away, end};
                  }));
            });
      }

      /** the slots in the LED panel for the gussets, which stand across its edges */
      #panelSlots() {
            const {width, height} = this.#spec, {width: slot, reach} = ModalLightbox3D.#SLOT;
            return this.#gussetPlaces().map(({isAlongWidth, at, end}) => {
                  const outside = (isAlongWidth ? height : width) / 2, [from, to] = [end * outside, end * (outside - this.#inset - reach)].sort((a, b) => a - b);
                  return isAlongWidth ? {x1: at - slot / 2, x2: at + slot / 2, y1: from, y2: to} : {x1: from, x2: to, y1: at - slot / 2, y2: at + slot / 2};
            });
      }

      /** gussets stop a tensioned banner pulling the walls in: welded to the wall and to the foot / frame, about every metre along all four walls */
      #addGussets(group, split) {
            const {width, height} = this.#spec, inset = this.#inset, half = ModalLightbox3D.#GUSSET_MM / 2, outline = this.#profile("gusset"), builder = this.#newBuilder();
            this.#gussetPlaces().forEach(({isAlongWidth, at, end}) => {
                  if(isAlongWidth ? at + half > this.#cutX : end > 0 && this.#cutX < Infinity) return;
                  const place = isAlongWidth
                        ? ([d, u], t) => [at + (t ? half : -half), end * (height / 2 - inset - u + split), d]
                        : ([d, u], t) => [end * (width / 2 - inset - u + split), at + (t ? half : -half), d];
                  this.#addPrism(builder, outline, place, {caps: true});
            });
            this.#addMesh(group, builder, {colour: "#7f8a97"});
      }

      #addLeds(group, z) {
            const THREE = this.#THREE, {light} = this.#spec, led = ModalLightbox3D.#LED, {columns, rows} = this.#ledCentres;
            const places = [];
            columns.filter(x => x + led.width / 2 < this.#cutX).forEach(x => {
                  rows.forEach(y => places.push([x, y]));
            });
            if(!places.length) return;
            const matrix = new THREE.Matrix4();
            const addAll = (geometry, material, offsets) => {
                  const mesh = new THREE.InstancedMesh(geometry, material, places.length * offsets.length);
                  places.forEach(([x, y], i) => offsets.forEach((offset, k) => mesh.setMatrixAt(i * offsets.length + k, matrix.makeTranslation(x + offset, y, 0))));
                  mesh.computeBoundingSphere();
                  group.add(mesh);
            };
            addAll(new THREE.BoxGeometry(led.width, led.height, led.depth).translate(0, 0, z + led.depth / 2), new THREE.MeshStandardMaterial({color: "#d8d9da", roughness: 1, envMapIntensity: 0.4}), [0]);//matte white; only the bulbs light up
            const isOn = this.#view.lit;
            light.stops.forEach((stop, i) => {
                  //RGB: each module shows its three colours
                  const offsets = light.stops.length === 1 ? [-22, 0, 22] : [(i - 1) * 22];
                  addAll(new THREE.CylinderGeometry(6.4, 6.4, 1, 16).rotateX(Math.PI / 2).translate(0, 0, z + led.depth + 0.5), new THREE.MeshStandardMaterial({color: "#8b8e92", roughness: 1, envMapIntensity: 0.3}), offsets);//the rim round a bulb
                  addAll(new THREE.CylinderGeometry(5, 5, 2.5, 16).rotateX(Math.PI / 2).translate(0, 0, z + led.depth + 1),
                        new THREE.MeshStandardMaterial({color: stop, emissive: isOn ? stop : "#000000", emissiveIntensity: 1}), offsets);
            });
      }

      /** a bead of silicone along the top edge of every LED, half on it and half on the panel */
      #addSilicone(group, z) {
            const THREE = this.#THREE, led = ModalLightbox3D.#LED, radius = ModalLightbox3D.#BEAD.diameter / 2, {columns, rows} = this.#ledCentres;
            const places = columns.filter(x => x + led.width / 2 < this.#cutX).flatMap(x => rows.map(y => [x, y]));
            if(!places.length) return;
            const matrix = new THREE.Matrix4(), mesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(radius, led.width - 2 * radius, 3, 8).rotateZ(Math.PI / 2).translate(0, led.height / 2 + 1, z + 1.5),
                  new THREE.MeshStandardMaterial({color: "#ffffff", roughness: 0.25, envMapIntensity: 0.8}), places.length);
            places.forEach(([x, y], i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, y, 0)));
            mesh.computeBoundingSphere();
            group.add(mesh);
      }

      #faceMaterial() {
            const THREE = this.#THREE, {isLit, light} = this.#spec, isOn = isLit && this.#view.lit;
            const opacity = this.#view.faceOpacity;
            const material = new THREE.MeshStandardMaterial({color: "#f1f2f4", roughness: 0.35, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1});
            if(!isOn) return material;
            material.color.set("#3a3a3a");//the light coming through does the rest
            material.emissive.set(light.stops.length === 1 ? light.stops[0] : "#ffffff");
            material.emissiveIntensity = 0.85;
            if(light.stops.length > 1) {
                  const canvas = document.createElement("canvas");
                  canvas.width = 256;
                  canvas.height = 1;
                  const ctx = canvas.getContext("2d"), gradient = ctx.createLinearGradient(0, 0, 256, 0);
                  light.stops.forEach((stop, i) => gradient.addColorStop(i / (light.stops.length - 1), stop));
                  ctx.fillStyle = gradient;
                  ctx.fillRect(0, 0, 256, 1);
                  material.emissiveMap = new THREE.CanvasTexture(canvas);
                  material.emissiveMap.colorSpace = THREE.SRGBColorSpace;
            }
            return material;
      }

      #addMeasures() {
            const THREE = this.#THREE, {width, height} = this.#spec;
            const bounds = new THREE.Box3().setFromObject(this.#model);
            if(bounds.isEmpty()) return;
            const back = this.#spec.sides === 2 ? -this.#totalDepth / 2 : 0, front = back + this.#totalDepth;
            const size = Math.max(width, height), {split} = this.#spec, isApart = this.#view.separate > 0, offset = size * 0.05 + 40;
            const f = (value) => roundNumber(value, 1) + " mm";
            const v = (x, y, z) => new THREE.Vector3(x, y, z);
            const add = (a, b, direction, labelText, rows = 1) => svg3dViewerAddDraftDimension({
                  THREE, group: this.#measures, a, b, offsetDir: direction, offset: offset * rows, extOver: size * 0.012, arrowSize: size * 0.018, labelText, labelPx: 18, labelScale: 3,
                  worldTextSize: size * 0.1, ...(this.#isExporting ? {labelBgColor: "#ffffff", labelTextColor: "#16181b", labelBorderColor: "#5c6470", color: 0x3a4048}
                        : {labelBgColor: "#101012", labelTextColor: "#e2e5ea", labelBorderColor: "#5c6470", color: 0xaeb9c8})
            });
            const frontZ = this.#view.explode > 0 ? bounds.max.z : front;
            //cut away, there is no right-hand end to measure to
            const hasWidth = !(this.#view.cut > 0), left = Math.min(-width / 2, bounds.min.x), bottom = Math.min(-height / 2, bounds.min.y);
            //each piece of a split box, then the whole box outside them; with the pieces apart, the overall size along the split means nothing
            if(split) {
                  const shifts = this.#pieceShifts;
                  split.pieces.forEach(({from, to, size: length}, i) => {
                        const [start, end] = [from + shifts[i], to + shifts[i]];
                        if(split.isAlongWidth && hasWidth) add(v(start, -height / 2, frontZ), v(end, -height / 2, frontZ), v(0, -1, 0), f(length));
                        else if(!split.isAlongWidth) add(v(-width / 2, start, frontZ), v(-width / 2, end, frontZ), v(-1, 0, 0), f(length));
                  });
            }
            const rows = (isAlongWidth) => split?.isAlongWidth === isAlongWidth ? 2.6 : 1, isShown = (isAlongWidth) => !(isApart && split.isAlongWidth === isAlongWidth);
            const base = isApart ? {x: left, y: bottom} : {x: -width / 2, y: -height / 2};
            if(hasWidth && isShown(true)) add(v(-width / 2, base.y, frontZ), v(width / 2, base.y, frontZ), v(0, -1, 0), f(width), rows(true));
            if(isShown(false)) add(v(base.x, -height / 2, frontZ), v(base.x, height / 2, frontZ), v(-1, 0, 0), f(height), rows(false));
            const topShift = split && !split.isAlongWidth ? this.#pieceShifts[split.joins.length] : 0;
            //pulled apart, the depth between the parts means nothing
            if(!(this.#view.explode > 0)) add(v(base.x, height / 2 + topShift, back), v(base.x, height / 2 + topShift, front), v(0, 1, 0), f(this.#totalDepth));
      }

      // ----- geometry -----

      /** outlines of a profile: the outside first, then any hollows */
      #profile(name) {
            return this.#profileCache[name] ??= ModalLightbox3D.#PROFILES[name].split("M").filter(Boolean).map(outline => {
                  const points = [];
                  for(const [, type, numbers] of ("L" + outline).matchAll(/([LC])([^LCZ]*)/g)) {
                        const n = numbers.trim().split(/\s+/).map(Number);
                        if(type === "L") {
                              points.push([n[0], n[1]]);
                              continue;
                        }
                        const [x0, y0] = points[points.length - 1], steps = 5;
                        for(let i = 1; i <= steps; i++) {
                              const t = i / steps, s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
                              points.push([a * x0 + b * n[0] + c * n[2] + d * n[4], a * y0 + b * n[1] + c * n[3] + d * n[5]]);
                        }
                  }
                  //repeated points (and the closing one) would break the end caps
                  return points.filter((p, i) => {
                        const next = points[(i + 1) % points.length];
                        return Math.hypot(p[0] - next[0], p[1] - next[1]) > 0.001;
                  });
            });
      }

      #newBuilder() {return {walls: [], cuts: []};}

      /**
       * a profile run from place(point, 0) to place(point, 1)
       * @param {{caps?: boolean, cutEnd?: boolean}} options caps: close both ends; cutEnd: the far end is where the box is cut away
       */
      #addPrism(builder, outlines, place, {caps = false, cutEnd = false} = {}) {
            for(const outline of outlines) {
                  outline.forEach((point, i) => {
                        const next = outline[(i + 1) % outline.length];
                        const a = place(point, 0), b = place(next, 0), c = place(next, 1), d = place(point, 1);
                        builder.walls.push(...a, ...b, ...c, ...a, ...c, ...d);
                  });
            }
            if(!caps && !cutEnd) return;
            const Vector2 = this.#THREE.Vector2, toVectors = (outline) => outline.map(([x, y]) => new Vector2(x, y));
            const triangles = this.#THREE.ShapeUtils.triangulateShape(toVectors(outlines[0]), outlines.slice(1).map(toVectors));
            const points = outlines.flat();
            triangles.forEach(triangle => {
                  if(caps) builder.walls.push(...triangle.flatMap(i => place(points[i], 0)));
                  (cutEnd ? builder.cuts : builder.walls).push(...triangle.flatMap(i => place(points[i], 1)));
            });
      }

      #addMesh(group, {walls, cuts}, {colour = "#ffffff", material = null, isGlossy = true, isStretchy = false}) {
            const THREE = this.#THREE, meshes = [];
            const add = (positions, meshMaterial) => {
                  if(!positions.length) return;
                  const geometry = new THREE.BufferGeometry();
                  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
                  geometry.computeVertexNormals();
                  if(meshMaterial.emissiveMap) {
                        //across the box
                        const uv = [];
                        for(let i = 0; i < positions.length; i += 3) uv.push(positions[i] / this.#spec.width + 0.5, 0.5);
                        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
                  }
                  const mesh = new THREE.Mesh(geometry, meshMaterial);
                  mesh.userData.isStretchy = isStretchy;
                  meshes.push(mesh);
                  group.add(mesh);
            };
            add(walls, material ?? new THREE.MeshStandardMaterial({color: colour, roughness: isGlossy ? 0.24 : 0.6, metalness: isGlossy ? 0.55 : 0, envMapIntensity: isGlossy ? 1 : 0.4, side: THREE.DoubleSide}));
            add(cuts, new THREE.MeshBasicMaterial({color: "#f08a3c", side: THREE.DoubleSide}));
            return meshes;
      }

      /**
       * a profile round all four sides, in four mitred pieces. z / out move it forwards / away from the box; split pulls the
       * pieces apart, straight out from their own sides. isJoined = a split box has a join in it, so it's in separate lengths there
       */
      #addSweep(group, outlines, {colour, material, z = 0, out = 0, split = 0, isJoined = false, cutX = this.#cutX}) {
            const x = this.#spec.width / 2 + out, y = this.#spec.height / 2 + out, isCut = cutX < Infinity, caps = split > 0;
            const builder = this.#newBuilder();
            //a hair short of the join, so each end belongs to its own piece
            const lengths = (isAlongWidth) => isJoined ? this.#runs(isAlongWidth, {joined: 0.05}).filter(([from]) => !isAlongWidth || from < cutX) : [[0, 0]];
            [1, -1].forEach(end => {
                  lengths(true).forEach(([from, to], i, all) => {
                        const isLast = i === all.length - 1;
                        this.#addPrism(builder, outlines, ([d, u], t) => [t ? isLast ? Math.min(x - u, cutX) : to : i ? from : -x + u, end * (y - u + split), d + z], {caps: caps || all.length > 1, cutEnd: isCut && isLast});
                  });
                  if(end > 0 && isCut) return;//the right-hand side is cut away
                  lengths(false).forEach(([from, to], i, all) =>
                        this.#addPrism(builder, outlines, ([d, u], t) => [end * (x - u + split), t ? i === all.length - 1 ? y - u : to : i ? from : u - y, d + z], {caps: caps || all.length > 1}));
            });
            this.#addMesh(group, builder, {colour, material});
      }

      /** the outline of each mitred end once the lengths are pulled apart: white ends can't be told from white sides otherwise */
      #addMitreLines(group, outlines, {colour, out = 0, split}) {
            if(!(split > 0)) return;
            const x = this.#spec.width / 2 + out, y = this.#spec.height / 2 + out, cutX = this.#cutX, isCut = cutX < Infinity, points = [];
            const outline = (place) => outlines.forEach(profile => profile.forEach((point, i) => {
                  points.push(...place(point), ...place(profile[(i + 1) % profile.length]));
            }));
            [1, -1].forEach(end => [1, -1].forEach(at => {
                  if(!(isCut && at > 0)) outline(([d, u]) => [at * (x - u), end * (y - u + split), d]);
                  if(!(isCut && end > 0)) outline(([d, u]) => [end * (x - u + split), at * (y - u), d]);
            }));
            this.#addLineSegments(group, points, colour);
      }

      /** hairlines where two pieces meet, in a shade of the paint: a real join is only a faint line */
      #addLineSegments(group, points, colour) {
            const THREE = this.#THREE, {r, g, b} = new THREE.Color(colour);
            const isDark = 0.3 * r + 0.6 * g + 0.1 * b < 0.12, shade = new THREE.Color(colour);
            if(isDark) shade.lerp(new THREE.Color("#ffffff"), 0.12);
            else shade.multiplyScalar(0.55);
            group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3)),
                  new THREE.LineBasicMaterial({color: shade, transparent: true, opacity: 0.5})));
      }

      /** the capping's joins: where its side meets the box, and the mitres. Its own edges aren't outlined (the user didn't like that) */
      #addSeams(group, {colour, z, split}) {
            const {side, front} = this.#build.seam, cutX = this.#cutX, isCut = cutX < Infinity;
            const x = this.#spec.width / 2, y = this.#spec.height / 2, clear = 0.3;//just off the surface
            const frontAt = this.#build.depth + clear + z, points = [];
            const piece = (place, hasFarEnd) => {
                  const line = (...ends) => ends.forEach(end => points.push(...place(...end)));
                  if(!(split > 0)) line([-1, side + z, -clear], [1, side + z, -clear]);
                  //the mitre at each end: across the front and down the side
                  (hasFarEnd ? [-1, 1] : [-1]).forEach(end => line([end, frontAt, -clear], [end, frontAt, front], [end, side + z, -clear], [end, frontAt, -clear]));
            };
            [1, -1].forEach(end => {
                  piece((along, d, u) => [along > 0 ? Math.min(x - u, cutX) : -x + u, end * (y - u + split), d], !isCut);
                  if(end < 0 || !isCut) piece((along, d, u) => [end * (x - u + split), along * (y - u), d], true);
            });
            this.#addLineSegments(group, points, colour);
      }

      /** the box's powdercoat or paint, as shiny as its finish; bare aluminium when it isn't painted (the flexface extrusion, under its capping) */
      #paint({isPainted = true} = {}) {
            const THREE = this.#THREE, {bodyColour, bodyFinish} = this.#spec, side = THREE.DoubleSide;
            if(this.#view.coating) return new THREE.MeshStandardMaterial({color: "#c9ced4", roughness: 0.8, side});
            if(!bodyColour || !isPainted) return this.#reflective(new THREE.MeshStandardMaterial({color: "#c3c8ce", roughness: 0.24, metalness: 0.55, side}));
            const roughness = {Gloss: 0.3, Satin: 0.4, Matte: 0.85}[bodyFinish] ?? 0.3;
            //satin is halfway: it reflects, softly
            const [clearcoat, clearcoatRoughness] = {Satin: [0.6, 0.18], Matte: [0, 0]}[bodyFinish] ?? [1, 0.05];
            //a near-white paint is toned down, or the lights bleach it and no highlight or join can show on it
            const color = new THREE.Color(bodyColour), brightest = Math.max(color.r, color.g, color.b);
            if(brightest > 0.5) color.multiplyScalar((0.5 + (brightest - 0.5) * 0.24) / brightest);
            return this.#reflective(new THREE.MeshPhysicalMaterial({color, roughness, clearcoat, clearcoatRoughness, envMapIntensity: 0.9, side}));
      }

      /** the 2 mm ACM behind the LEDs: gloss white towards the LEDs, matte white on the back, with its dark core showing at the edges */
      #addPanel(group, from) {
            const THREE = this.#THREE, cutX = this.#cutX, to = from + ModalLightbox3D.#PANEL_MM, side = THREE.DoubleSide;
            const front = this.#newBuilder(), back = this.#newBuilder(), edges = this.#newBuilder();
            const face = ({walls}, z, [x1, x2], [y1, y2]) => walls.push(x1, y1, z, x2, y1, z, x2, y2, z, x1, y1, z, x2, y2, z, x1, y2, z);
            const edge = (list, x1, y1, x2, y2) => list.push(x1, y1, from, x2, y2, from, x2, y2, to, x1, y1, from, x2, y2, to, x1, y1, to);
            this.#panelRects().filter(({x1}) => x1 < cutX).forEach(({x1: left, x2: end, y1: bottom, y2: top}) => {
                  const right = Math.min(end, cutX);
                  if(!(right > left) || !(top > bottom)) return;
                  face(front, to, [left, right], [bottom, top]);
                  face(back, from, [left, right], [bottom, top]);
                  edge(edges.walls, left, bottom, right, bottom);
                  edge(edges.walls, left, top, right, top);
                  edge(edges.walls, left, bottom, left, top);
                  edge(right < end ? edges.cuts : edges.walls, right, bottom, right, top);
            });
            if(!front.walls.length) return;
            this.#addMesh(group, front, {material: this.#reflective(new THREE.MeshPhysicalMaterial({color: "#d9dce1", roughness: 0.7, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.6, side}))});
            this.#addMesh(group, back, {material: new THREE.MeshStandardMaterial({color: "#eceded", roughness: 1, envMapIntensity: 0.3, side})});
            this.#addMesh(group, edges, {material: new THREE.MeshStandardMaterial({color: "#3a3d42", roughness: 0.8, side})});
      }

      /** a square-section wire along points [x, y, z], stopping where the box is cut away */
      #addWire(builder, points, radius) {
            const cutX = this.#cutX;
            for(let i = 1; i < points.length; i++) {
                  let a = points[i - 1], b = points[i];
                  if(a[0] > cutX && b[0] > cutX) continue;
                  const clip = (from, to) => from[0] <= cutX ? from : from.map((value, k) => value + (to[k] - value) * (from[0] - cutX) / (from[0] - to[0]));
                  [a, b] = [clip(a, b), clip(b, a)];
                  const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
                  if(length < 0.01) continue;
                  //a little past each end, so bends have no gap; the section is a diamond, which shades like a round wire
                  const along = b.map((value, k) => (value - a[k]) / length * radius * 0.7), flat = Math.hypot(along[0], along[1]);
                  const across = flat > radius * 0.05 ? [-along[1] / flat * radius, along[0] / flat * radius, 0] : [radius, 0, 0];
                  //square to both, so a wire keeps its thickness when it climbs
                  const [lx, ly, lz] = along.map(value => value / 0.7 / radius), up = [ly * across[2] - lz * across[1], lz * across[0] - lx * across[2], lx * across[1] - ly * across[0]];
                  const from = a.map((value, k) => value - along[k]), to = b.map((value, k) => value + along[k]);
                  const corner = (point, k) => point.map((value, axis) => value + across[axis] * [1, 0, -1, 0][k] + up[axis] * [0, 1, 0, -1][k]);
                  for(let k = 0; k < 4; k++) {
                        const p = corner(from, k), q = corner(from, (k + 1) % 4), r = corner(to, (k + 1) % 4), s = corner(to, k);
                        builder.walls.push(...p, ...q, ...r, ...p, ...r, ...s);
                  }
            }
      }

      /** a plain block, centre and size [x, y, z] */
      #addBlock(builder, [x, y, z], [w, h, d]) {
            this.#addPrism(builder, [[[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]], ([across, up], t) => [x + across, y + up, z + (t ? d : -d) / 2], {caps: true});
      }

      /** a sheet the size of the box less inset on each edge */
      #addSlab(group, {inset, from, thickness, colour, material, isGlossy, cutX = this.#cutX}) {
            const x = this.#spec.width / 2 - inset, y = this.#spec.height / 2 - inset, right = Math.min(x, cutX);
            if(!(right > -x) || !(y > 0)) return;
            const builder = this.#newBuilder();
            const outline = [[[from, -y], [from + thickness, -y], [from + thickness, y], [from, y]]];
            this.#addPrism(builder, outline, ([d, across], t) => [t ? right : -x, across, d], {caps: right === x, cutEnd: right < x});
            this.#addMesh(group, builder, {colour, material, isGlossy});
      }

      /** a straight RHS along the height (vertical) or the width, centred on `at`, its back at z */
      #addTube(group, {vertical, at, from, to, z, width, depth, wall, colour}) {
            const half = width / 2, cutX = this.#cutX;
            if(!(to > from) || (vertical ? at + half : from) > cutX) return;
            const outlines = [
                  [[z, -half], [z + depth, -half], [z + depth, half], [z, half]],
                  [[z + wall, -half + wall], [z + depth - wall, -half + wall], [z + depth - wall, half - wall], [z + wall, half - wall]]
            ];
            const builder = this.#newBuilder();
            if(vertical) this.#addPrism(builder, outlines, ([d, across], t) => [at + across, t ? to : from, d], {caps: true});
            else this.#addPrism(builder, outlines, ([d, across], t) => [t ? Math.min(to, cutX) : from, at + across, d], {caps: cutX >= to, cutEnd: cutX < to});
            this.#addMesh(group, builder, {colour});
      }
}
