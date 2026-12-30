let svg3dViewerImportMapInjected = false;

const svg3dViewerClamp = (value, min, max) => Math.max(min, Math.min(max, value));

function svg3dViewerMakeTextSprite(THREE, opts) {
      const {
            text,
            px = 18,
            labelScale = 3,
            bgColor = "#0a2a7a",
            textColor = "#b9d2ff",
            borderColor = "#2f7bff"
      } = opts;

      const pad = Math.ceil(px * 0.65);
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      ctx.font = `800 ${px}px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial`;
      const metrics = ctx.measureText(text);
      const textW = Math.ceil(metrics.width);
      const textH = Math.ceil(px * 1.25);

      const cssW = textW + pad * 2;
      const cssH = textH + pad;

      const scale = svg3dViewerClamp(Math.round(labelScale), 1, 6);
      canvas.width = cssW * scale;
      canvas.height = cssH * scale;

      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.font = `800 ${px}px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial`;
      ctx.textBaseline = "middle";

      ctx.fillStyle = svg3dViewerHexToRgba(bgColor, 0.9);
      svg3dViewerRoundRect(ctx, 0, 0, cssW, cssH, 10);
      ctx.fill();

      ctx.strokeStyle = svg3dViewerHexToRgba(borderColor, 0.95);
      ctx.lineWidth = 2;
      svg3dViewerRoundRect(ctx, 1, 1, cssW - 2, cssH - 2, 10);
      ctx.stroke();

      ctx.fillStyle = svg3dViewerHexToRgba(textColor, 0.98);
      ctx.fillText(text, pad, cssH / 2);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;

      const mat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: false,
            depthWrite: false
      });

      const sprite = new THREE.Sprite(mat);
      sprite.renderOrder = 10000;
      sprite.userData._labelCssAspect = cssH / cssW;

      return sprite;
}

function svg3dViewerAddDraftDimension({
      THREE,
      group,
      a,
      b,
      offsetDir,
      offset,
      extOver,
      arrowSize,
      labelText,
      labelPx,
      labelScale,
      worldTextSize,
      labelBgColor,
      labelTextColor,
      labelBorderColor,
      color = 0xffffff
}) {
      const lineMat = new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity: 0.9,
            depthTest: false,
            depthWrite: false
      });

      const aOff = a.clone().add(offsetDir.clone().multiplyScalar(offset));
      const bOff = b.clone().add(offsetDir.clone().multiplyScalar(offset));

      const extAEnd = aOff.clone().add(offsetDir.clone().multiplyScalar(extOver));
      const extBEnd = bOff.clone().add(offsetDir.clone().multiplyScalar(extOver));
      group.add(makeLine(THREE, lineMat, a, extAEnd));
      group.add(makeLine(THREE, lineMat, b, extBEnd));

      const dirAB = bOff.clone().sub(aOff).normalize();
      group.add(makeLine(THREE, lineMat, aOff, bOff));

      const dirOutA = dirAB.clone().negate();
      const dirOutB = dirAB.clone();

      const coneHeight = arrowSize;
      const coneRadius = arrowSize * 0.35;
      const halfH = coneHeight * 0.5;

      const coneGeo = new THREE.ConeGeometry(coneRadius, coneHeight, 12, 1, true);
      const coneMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.95,
            depthTest: false,
            depthWrite: false
      });

      const coneA = new THREE.Mesh(coneGeo, coneMat);
      const coneB = new THREE.Mesh(coneGeo, coneMat);

      orientConeToDir(THREE, coneA, dirOutA);
      orientConeToDir(THREE, coneB, dirOutB);

      coneA.position.copy(aOff).add(dirOutA.clone().multiplyScalar(-halfH));
      coneB.position.copy(bOff).add(dirOutB.clone().multiplyScalar(-halfH));

      coneA.renderOrder = 9000;
      coneB.renderOrder = 9000;
      group.add(coneA);
      group.add(coneB);

      const mid = aOff.clone().lerp(bOff, 0.5);
      const label = svg3dViewerMakeTextSprite(THREE, {
            text: labelText,
            px: labelPx,
            labelScale,
            bgColor: labelBgColor,
            textColor: labelTextColor,
            borderColor: labelBorderColor
      });

      label.position.copy(mid).add(offsetDir.clone().multiplyScalar(arrowSize * 0.7));
      const aspect = label.userData._labelCssAspect || 0.5;
      label.scale.set(worldTextSize, worldTextSize * aspect, 1);
      group.add(label);

      function makeLine(THREE2, material, p1, p2) {
            const geo = new THREE2.BufferGeometry().setFromPoints([p1, p2]);
            const line = new THREE2.Line(geo, material);
            line.renderOrder = 8000;
            return line;
      }

      function orientConeToDir(THREE2, mesh, dir) {
            const up = new THREE2.Vector3(0, 1, 0);
            mesh.quaternion.copy(new THREE2.Quaternion().setFromUnitVectors(up, dir.clone().normalize()));
      }
}

function svg3dViewerRoundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
}

function svg3dViewerHexToRgba(hex, alpha) {
      const value = (hex || "#000000").replace("#", "").trim();
      const hexValue = value.length === 3 ? value.split("").map((ch) => ch + ch).join("") : value;
      const num = parseInt(hexValue, 16);
      const r = (num >> 16) & 255;
      const g = (num >> 8) & 255;
      const b = num & 255;
      return `rgba(${r},${g},${b},${alpha})`;
}

async function injectSvg3DViewerImportMap() {
      if(svg3dViewerImportMapInjected) return;
      if(document.querySelector('script[type="importmap"][data-threejs-tm="1"]')) {
            svg3dViewerImportMapInjected = true;
            return;
      }

      const script = document.createElement("script");
      script.type = "importmap";
      script.setAttribute("data-threejs-tm", "1");
      script.textContent = JSON.stringify({
            imports: {
                  "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
                  "three/examples/jsm/controls/OrbitControls.js":
                        "https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js",
                  "three/examples/jsm/loaders/SVGLoader.js":
                        "https://unpkg.com/three@0.160.0/examples/jsm/loaders/SVGLoader.js",
                  "three/examples/jsm/exporters/GLTFExporter.js":
                        "https://unpkg.com/three@0.160.0/examples/jsm/exporters/GLTFExporter.js"
            }
      });
      document.head.appendChild(script);
      svg3dViewerImportMapInjected = true;
}

/**
 * An SVG cutfile's shapes as solid letters. The lights, paints, reflections and shadows are Studio3D's, the same as the Lightbox viewer's. It only draws when something has changed,
 * and gives its WebGL view back when it's closed (the browser only allows a few). 1 unit = 1 pt.
 */
class ModalSVG3DViewer {
      static #DEPTH_MM = 10;
      static #METAL = "Bare metal";
      #options;
      #button;
      #modal;
      #viewerContainer;
      #canvas;
      #renderer;
      #scene;
      #camera;
      #controls;
      #grid;
      #svgRoot;
      #svgUserGroup;
      #svgFixGroup;
      #mesh;
      #measureGroup;
      #resizeObserver;
      #initializing = null;
      #svgText;
      #settingsContainer;
      #settingsContent;
      #fpsElement;
      #fpsFrames = 0;
      #fpsSpent = 0;
      #lastDrawn = 0;
      #wasDrawn = false;
      #needsDraw = false;
      #preparing = 0;
      #oldMaterials = [];
      #reflections;
      #shadowLights = [];
      #setDepth;
      #defaultDepth;

      #THREE;
      #OrbitControls;
      #SVGLoader;
      #GLTFExporter;
      #toCreasedNormals;
      #settings;

      constructor(parentToAppendTo, options = {}) {
            this.#options = {
                  title: "3D SVG Viewer",
                  buttonLabel: "3D Viewer",
                  buttonStyle: "margin:5px;min-height:40px;height:40px;width:calc(50% - 10px);box-sizing:border-box;",
                  modalWidth: 900,
                  modalHeight: 650,
                  backgroundColor: Studio3D.BACKGROUND,
                  svgTextProvider: null,
                  /** () => mm, how deep the shapes are to start with (a coil's width). 0 = it isn't known */
                  depthProvider: null,
                  startHidden: true
            };
            Object.assign(this.#options, options);

            this.#button = createIconButton(GM_getResourceURL("Icon_3D"), this.#options.buttonLabel, `${this.#options.buttonStyle}background-color:${COLOUR.Orange};`, () => {
                  this.open();
            }, parentToAppendTo);
            const icon = this.#button.querySelector("img");
            if(icon) {
                  icon.style.height = "70%";
                  icon.style.marginTop = "6px";
                  icon.style.marginLeft = "4px";
                  icon.style.marginRight = "4px";
            }

            if(this.#options.startHidden) this.setButtonVisible(false);

            this.#settings = {
                  scale: 1,
                  depth: ModalSVG3DViewer.#DEPTH_MM,
                  colour: "#ffffff",
                  finish: "Gloss",
                  shadows: true,
                  curveSegments: 50,
                  flipX: false,
                  flipY: false,
                  flipZ: false,
                  wireframe: false,
                  doubleSided: true,
                  showGrid: false,
                  bgColor: this.#options.backgroundColor,
                  showFPS: false,
                  measuresEnabled: true,
                  measuresW: true,
                  measuresH: true,
                  measuresD: true,
                  measureSize: 2.2,
                  measureDecimals: 2,
                  measureTextPx: 18,
                  measureLabelScale: 3,
                  measureOffset: 100,
                  measureExtOver: 8,
                  measureArrowSize: 30,
                  measureLabelBgColor: "#ff0000",
                  measureLabelTextColor: "#ffffff",
                  measureLabelBorderColor: "#000000",
                  mmPerUnit: svg_pixelToMM(1)
            };
      }

      /** the card's "3D Viewer" button (SVGCutfile restyles it) */
      get button() {return this.#button;}

      setButtonVisible(isVisible) {
            if(!this.#button) return;
            this.#button.style.display = isVisible ? "" : "none";
      }

      setSvgText(svgText) {
            this.#svgText = svgText;
      }

      getSvgText() {
            if(this.#options.svgTextProvider) return this.#options.svgTextProvider();
            return this.#svgText;
      }

      async open() {
            const svgText = this.getSvgText();
            if(!svgText) return;

            if(!this.#modal) this.#createModal();
            this.#modal.show();
            await this.#ensureInitialized();
            if(!this.#renderer) return;
            this.#useDefaultDepth();
            this.loadSvgText(svgText);
            this.#fitRendererToCanvas();
            this.#resetView();
            await this.#prepareMaterials();
            this.#startAnimation();
      }

      /** the return depth to start with. One that's been set here stays, until the default is another (another coil) */
      #useDefaultDepth() {
            const depth = zeroIfNaNNullBlank(this.#options.depthProvider?.()) || ModalSVG3DViewer.#DEPTH_MM;
            if(depth === this.#defaultDepth) return;
            this.#defaultDepth = depth;
            this.#setDepth(depth);
      }

      /** the dark visualiser frame (ModalJoinHelper): the canvas in its drawing area, the settings in its panel */
      #createModal() {
            this.#modal = new ModalJoinHelper(this.#options.title, 1, () => { }, {
                  path: "Quick Price / SVG Cut File",
                  context: "3D viewer",
                  eyebrow: "Overall size",
                  pieceNoun: "shape",
                  hint: "Drag to orbit \u00b7 Right-drag to pan \u00b7 Scroll to zoom",
                  applyText: null
            });
            this.#modal.hide();
            this.#modal.container.classList.add("cd-3d");

            this.#viewerContainer = document.createElement("div");
            this.#viewerContainer.style = `position:absolute;inset:0;background-color:${this.#options.backgroundColor};`;
            this.#modal.stageElement.appendChild(this.#viewerContainer);

            this.#fpsElement = document.createElement("div");
            this.#fpsElement.style = "position:absolute;top:8px;left:8px;padding:4px 6px;background:rgba(0,0,0,0.6);color:#fff;font-size:12px;border-radius:4px;display:none;z-index:2;";
            this.#fpsElement.textContent = "FPS: --";
            this.#viewerContainer.appendChild(this.#fpsElement);

            this.#buildSidebar();

            this.#modal.setViewControls({
                  zoomBy: (factor) => this.#zoomCamera(factor),
                  fit: () => this.#fitToModel(),
                  zoomPercent: () => this.#zoomPercent()
            });
      }

      /** once at a time: the button can be pressed again while three.js is still loading */
      async #ensureInitialized() {
            if(this.#renderer) return;
            this.#initializing ??= this.#initialize().finally(() => {this.#initializing = null;});
            await this.#initializing;
      }

      async #initialize() {
            try {
                  if(!this.#THREE) {
                        await injectSvg3DViewerImportMap();
                        const [THREE, {OrbitControls}, {SVGLoader}, {GLTFExporter}, {toCreasedNormals}] = await Promise.all([
                              import("three"), import("three/examples/jsm/controls/OrbitControls.js"), import("three/examples/jsm/loaders/SVGLoader.js"), import("three/examples/jsm/exporters/GLTFExporter.js"),
                              import("https://unpkg.com/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js")//the import map can't be added to once a page has it
                        ]);
                        this.#OrbitControls = OrbitControls;
                        this.#SVGLoader = SVGLoader;
                        this.#GLTFExporter = GLTFExporter;
                        this.#toCreasedNormals = toCreasedNormals;
                        this.#THREE = THREE;
                  }
                  this.#buildScene();
            } catch(error) {
                  console.error("[TamperScript] 3D viewer could not start", error);
                  this.#free();
                  Toast.error("The 3D viewer couldn't start. Check the internet connection and open it again.", 6000, {position: "top-right"});
            }
      }

      #buildScene() {
            const THREE = this.#THREE;

            //a new one each time, because the old one's view was given back
            this.#canvas?.remove();
            this.#canvas = document.createElement("canvas");
            this.#canvas.style = "width:100%;height:100%;display:block;";
            this.#viewerContainer.prepend(this.#canvas);

            this.#renderer = new THREE.WebGLRenderer({
                  canvas: this.#canvas,
                  antialias: true,
                  alpha: false,
                  preserveDrawingBuffer: true
            });
            this.#renderer.debug.checkShaderErrors = false;//checking waits for the graphics card, with the page frozen
            this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            this.#renderer.outputColorSpace = THREE.SRGBColorSpace;

            this.#scene = new THREE.Scene();
            this.#scene.background = new THREE.Color(this.#settings.bgColor);

            this.#camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200000);
            const {key, back} = Studio3D.addLights(THREE, this.#scene, this.#camera);
            this.#shadowLights = [key, back];
            this.#renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.#renderer.shadowMap.autoUpdate = false;//they only change when the shapes do, not as the view turns
            this.#reflections = Studio3D.makeReflections(THREE, this.#renderer);
            this.#scene.environment = this.#reflections.texture;

            this.#controls = new this.#OrbitControls(this.#camera, this.#canvas);
            this.#controls.enableDamping = false;//it stops when the mouse does
            this.#controls.screenSpacePanning = true;
            this.#controls.addEventListener("change", () => {
                  this.#needsDraw = true;
                  this.#modal?.refreshZoomLabel();
            });

            this.#grid = new THREE.GridHelper(2000, 40, 0xff0000, 0xff0000);
            this.#grid.position.y = 0;
            this.#grid.visible = !!this.#settings.showGrid;
            this.#scene.add(this.#grid);

            this.#svgRoot = new THREE.Group();
            this.#scene.add(this.#svgRoot);

            this.#measureGroup = new THREE.Group();
            this.#scene.add(this.#measureGroup);

            this.#fitRendererToCanvas();

            this.#setFpsVisible(this.#settings.showFPS);

            this.#resizeObserver = new ResizeObserver(() => this.#fitRendererToCanvas());
            this.#resizeObserver.observe(this.#viewerContainer);
      }

      /** gives back everything the graphics card holds. The settings stay for the next time it's opened */
      #free() {
            this.#resizeObserver?.disconnect();
            this.#controls?.dispose();
            if(this.#scene) {
                  this.#clearSvg();
                  Studio3D.dispose(this.#scene);
            }
            this.#shadowLights.forEach(light => light.dispose());
            this.#shadowLights = [];
            this.#reflections?.dispose();
            this.#renderer?.dispose();
            this.#renderer?.forceContextLoss();
            this.#renderer = this.#scene = this.#camera = this.#controls = this.#reflections = this.#grid = this.#svgRoot = this.#measureGroup = null;
      }

      /** gets the graphics card ready in the background, or the next picture would freeze the page while it's done */
      async #prepareMaterials() {
            if(!this.#renderer) return;
            const renderer = this.#renderer;
            this.#preparing++;
            try {
                  await renderer.compileAsync(this.#scene, this.#camera);
            } catch(error) {
                  console.warn("[TamperScript] 3D viewer materials will be prepared as they're drawn", error);
            }
            this.#preparing--;
            if(!this.#preparing) this.#oldMaterials.splice(0).forEach(material => material.dispose());
            this.#needsDraw = true;
      }

      /** one that's still being got ready can't be disposed of yet: three.js would wait for it for ever */
      #discard(material) {
            if(!material) return;
            if(this.#preparing) this.#oldMaterials.push(material);
            else material.dispose();
      }

      #animationFrameId = null;

      /** Draws when something has changed, while the modal is visible. Once it's hidden (any close path) it stops and frees the view; open() starts it again */
      #startAnimation() {
            if(this.#animationFrameId !== null) return;
            const renderLoop = (now) => {
                  if(!this.#isModalVisible()) {
                        this.#animationFrameId = null;
                        //while it's being opened again, that one is in use
                        if(!this.#preparing) this.#free();
                        return;
                  }
                  if(this.#needsDraw && !this.#preparing && this.#renderer) this.#draw(now);
                  else this.#wasDrawn = false;
                  this.#animationFrameId = requestAnimationFrame(renderLoop);
            };
            this.#animationFrameId = requestAnimationFrame(renderLoop);
      }

      #draw(now = performance.now()) {
            this.#needsDraw = false;
            this.#renderer.render(this.#scene, this.#camera);
            //nothing is drawn while the view is still, so a pause doesn't count
            if(this.#wasDrawn) {
                  this.#fpsFrames++;
                  this.#fpsSpent += now - this.#lastDrawn;
            }
            this.#lastDrawn = now;
            this.#wasDrawn = true;
            if(this.#fpsSpent < 300) return;
            setTextIfChanged(this.#fpsElement, "FPS: " + Math.round(1000 * this.#fpsFrames / this.#fpsSpent));
            this.#fpsFrames = this.#fpsSpent = 0;
      }

      #isModalVisible() {
            return !!this.#modal && this.#modal.modalOpaqueBackground.style.display !== "none";
      }

      #fitRendererToCanvas() {
            if(!this.#renderer || !this.#camera || !this.#canvas) return;
            const w = this.#canvas.clientWidth || this.#viewerContainer.clientWidth || 1;
            const h = this.#canvas.clientHeight || this.#viewerContainer.clientHeight || 1;
            this.#renderer.setSize(w, h, false);
            this.#camera.aspect = w / h;
            this.#camera.updateProjectionMatrix();
            this.#needsDraw = true;
      }

      loadSvgText(svgText) {
            this.#svgText = this.#normalizeSvgForExtrusion(svgText);
            this.#rebuildExtrude();
      }

      #normalizeSvgForExtrusion(svgText) {
            if(!svgText || !String(svgText).includes("innerPath")) return svgText;

            try {
                  const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
                  const svgRoot = parsed.documentElement;
                  if(!svgRoot || svgRoot.tagName?.toLowerCase() !== "svg") return svgText;

                  const shapeGroups = Array.from(svgRoot.querySelectorAll("#pathGroup > g, g"));
                  shapeGroups.forEach((group) => {
                        const outerPath = group.querySelector(".outerPath");
                        if(!outerPath) return;

                        const outerId = outerPath.id || "";
                        const innerPaths = Array.from(group.querySelectorAll(".innerPath")).filter((innerPath) => {
                              const parentId = innerPath.getAttribute("data-outerPathParent");
                              return !parentId || !outerId || parentId === outerId;
                        });
                        if(!innerPaths.length) return;

                        const combinedPathData = [outerPath.getAttribute("d") || ""]
                              .concat(innerPaths.map((innerPath) => innerPath.getAttribute("d") || ""))
                              .filter(Boolean)
                              .join(" ");
                        if(!combinedPathData) return;

                        outerPath.setAttribute("d", combinedPathData);
                        outerPath.setAttribute("fill-rule", "evenodd");
                        outerPath.setAttribute("clip-rule", "evenodd");
                        innerPaths.forEach((innerPath) => innerPath.remove());
                  });

                  return new XMLSerializer().serializeToString(svgRoot);
            } catch(error) {
                  console.warn("Unable to normalize SVG compound paths for 3D extrusion.", error);
                  return svgText;
            }
      }

      #buildSidebar() {
            const makeSectionTitle = (text) => {
                  const title = document.createElement("div");
                  title.textContent = text;
                  title.className = "cd-subhead";
                  return title;
            };

            const makeRow = () => {
                  const row = document.createElement("div");
                  row.className = "cd-row";
                  return row;
            };

            const makeLabel = (text) => {
                  const label = document.createElement("label");
                  label.textContent = text;
                  label.className = "cd-rowlabel";
                  return label;
            };

            const makeRange = (min, max, step, value) => {
                  const input = document.createElement("input");
                  input.type = "range";
                  input.min = String(min);
                  input.max = String(max);
                  input.step = String(step);
                  input.value = String(value);
                  input.className = "cd-range";
                  return input;
            };

            const makeNumber = (min, max, step, value) => {
                  const input = document.createElement("input");
                  input.type = "number";
                  input.min = String(min);
                  input.max = String(max);
                  input.step = String(step);
                  input.value = String(value);
                  input.className = "cd-rownum";
                  return input;
            };

            const makeCheckbox = (checked) => {
                  const input = document.createElement("input");
                  input.type = "checkbox";
                  input.checked = !!checked;
                  return input;
            };

            const makeButton = (label, onClick) => {
                  const button = document.createElement("button");
                  button.type = "button";
                  button.className = "cd-button";
                  button.textContent = label;
                  button.addEventListener("click", onClick);
                  return button;
            };

            const actionSection = this.#modal.addInspectorSection("View");
            actionSection.classList.add("cd-grid2");
            actionSection.appendChild(makeButton("Reset view", () => this.#resetView()));
            actionSection.appendChild(makeButton("Clear", () => this.#clearSvg()));

            const finishSection = this.#modal.addInspectorSection("Finish");
            const colourRow = makeRow();
            colourRow.appendChild(makeLabel("Colour"));
            const colour = document.createElement("input");
            colour.type = "color";
            colour.value = this.#settings.colour;
            colourRow.appendChild(colour);
            finishSection.appendChild(colourRow);

            const finishRow = makeRow();
            finishRow.appendChild(makeLabel("Finish"));
            const finish = document.createElement("select");
            finish.append(...[...Studio3D.FINISHES, ModalSVG3DViewer.#METAL].map(name => new Option(name, name, false, name === this.#settings.finish)));
            finishRow.appendChild(finish);
            finishSection.appendChild(finishRow);

            const shadowRow = makeRow();
            shadowRow.appendChild(makeLabel("Shadows"));
            const shadows = makeCheckbox(this.#settings.shadows);
            shadowRow.appendChild(shadows);
            finishSection.appendChild(shadowRow);

            const settingsSection = this.#modal.addInspectorSection("Shape");
            this.#settingsContainer = settingsSection;
            this.#settingsContent = document.createElement("div");

            const scaleRow = makeRow();
            scaleRow.appendChild(makeLabel("Scale"));
            const scaleRange = makeRange(0, 10, 0.01, this.#settings.scale);
            const scaleNumber = makeNumber(0, 10, 0.01, this.#settings.scale);
            scaleRow.appendChild(scaleRange);
            scaleRow.appendChild(scaleNumber);
            this.#settingsContent.appendChild(scaleRow);

            const depthRow = makeRow();
            depthRow.appendChild(makeLabel("Return depth"));
            const depthRange = makeRange(0, 500, 0.1, this.#settings.depth);
            const depthNumber = makeNumber(0, 500, 0.1, this.#settings.depth);
            depthRow.appendChild(depthRange);
            depthRow.appendChild(depthNumber);
            this.#settingsContent.appendChild(depthRow);

            const curveRow = makeRow();
            curveRow.appendChild(makeLabel("Curve Segments"));
            const curveRange = makeRange(1, 64, 1, this.#settings.curveSegments);
            const curveNumber = makeNumber(1, 64, 1, this.#settings.curveSegments);
            curveRow.appendChild(curveRange);
            curveRow.appendChild(curveNumber);
            this.#settingsContent.appendChild(curveRow);

            const flipRow = makeRow();
            flipRow.appendChild(makeLabel("Flip Axes"));
            const flipX = makeCheckbox(this.#settings.flipX);
            const flipY = makeCheckbox(this.#settings.flipY);
            const flipZ = makeCheckbox(this.#settings.flipZ);
            const flipWrap = document.createElement("div");
            flipWrap.style = "display:flex;gap:4px;";
            flipWrap.appendChild(flipX);
            flipWrap.appendChild(document.createTextNode("X"));
            flipWrap.appendChild(flipY);
            flipWrap.appendChild(document.createTextNode("Y"));
            flipWrap.appendChild(flipZ);
            flipWrap.appendChild(document.createTextNode("Z"));
            flipRow.appendChild(flipWrap);
            this.#settingsContent.appendChild(flipRow);

            const renderRow = makeRow();
            renderRow.appendChild(makeLabel("Render"));
            const wireframe = makeCheckbox(this.#settings.wireframe);
            const doubleSided = makeCheckbox(this.#settings.doubleSided);
            const renderWrap = document.createElement("div");
            renderWrap.style = "display:flex;gap:4px;align-items:center;";
            renderWrap.appendChild(wireframe);
            renderWrap.appendChild(document.createTextNode("Wireframe"));
            renderWrap.appendChild(doubleSided);
            renderWrap.appendChild(document.createTextNode("Double-sided"));
            renderRow.appendChild(renderWrap);
            this.#settingsContent.appendChild(renderRow);

            const worldRow = makeRow();
            worldRow.appendChild(makeLabel("Grid"));
            const showGrid = makeCheckbox(this.#settings.showGrid);
            worldRow.appendChild(showGrid);
            const bgColor = document.createElement("input");
            bgColor.type = "color";
            bgColor.value = this.#settings.bgColor;
            worldRow.appendChild(bgColor);
            this.#settingsContent.appendChild(worldRow);

            const fpsRow = makeRow();
            fpsRow.appendChild(makeLabel("FPS"));
            const showFPS = makeCheckbox(this.#settings.showFPS);
            fpsRow.appendChild(showFPS);
            this.#settingsContent.appendChild(fpsRow);

            const mmRow = makeRow();
            mmRow.appendChild(makeLabel("mm per unit"));
            const mmPerUnit = makeNumber(0, 100000, 0.001, this.#settings.mmPerUnit);
            mmRow.appendChild(mmPerUnit);
            this.#settingsContent.appendChild(mmRow);

            const measureSection = this.#modal.addInspectorSection("Measurements");

            const measureToggleRow = makeRow();
            measureToggleRow.appendChild(makeLabel("Enable"));
            const measuresEnabled = makeCheckbox(this.#settings.measuresEnabled);
            measureToggleRow.appendChild(measuresEnabled);
            measureSection.appendChild(measureToggleRow);

            const measureAxesRow = makeRow();
            measureAxesRow.appendChild(makeLabel("Show W/H/D"));
            const measuresW = makeCheckbox(this.#settings.measuresW);
            const measuresH = makeCheckbox(this.#settings.measuresH);
            const measuresD = makeCheckbox(this.#settings.measuresD);
            const measuresWrap = document.createElement("div");
            measuresWrap.style = "display:flex;gap:4px;";
            measuresWrap.appendChild(measuresW);
            measuresWrap.appendChild(document.createTextNode("W"));
            measuresWrap.appendChild(measuresH);
            measuresWrap.appendChild(document.createTextNode("H"));
            measuresWrap.appendChild(measuresD);
            measuresWrap.appendChild(document.createTextNode("D"));
            measureAxesRow.appendChild(measuresWrap);
            measureSection.appendChild(measureAxesRow);

            const decimalsRow = makeRow();
            decimalsRow.appendChild(makeLabel("Decimals"));
            const measureDecimals = makeNumber(0, 4, 1, this.#settings.measureDecimals);
            decimalsRow.appendChild(measureDecimals);
            measureSection.appendChild(decimalsRow);

            const measureSizeRow = makeRow();
            measureSizeRow.appendChild(makeLabel("Measure size"));
            const measureSize = makeNumber(0.1, 10, 0.1, this.#settings.measureSize);
            measureSizeRow.appendChild(measureSize);
            measureSection.appendChild(measureSizeRow);

            const textPxRow = makeRow();
            textPxRow.appendChild(makeLabel("Label px"));
            const measureTextPx = makeNumber(8, 64, 1, this.#settings.measureTextPx);
            textPxRow.appendChild(measureTextPx);
            measureSection.appendChild(textPxRow);

            const labelScaleRow = makeRow();
            labelScaleRow.appendChild(makeLabel("Label scale"));
            const measureLabelScale = makeNumber(1, 6, 1, this.#settings.measureLabelScale);
            labelScaleRow.appendChild(measureLabelScale);
            measureSection.appendChild(labelScaleRow);

            const offsetRow = makeRow();
            offsetRow.appendChild(makeLabel("Offset"));
            const measureOffset = makeNumber(0, 2000, 0.5, this.#settings.measureOffset);
            offsetRow.appendChild(measureOffset);
            measureSection.appendChild(offsetRow);

            const extOverRow = makeRow();
            extOverRow.appendChild(makeLabel("Extension"));
            const measureExtOver = makeNumber(0, 2000, 0.5, this.#settings.measureExtOver);
            extOverRow.appendChild(measureExtOver);
            measureSection.appendChild(extOverRow);

            const arrowRow = makeRow();
            arrowRow.appendChild(makeLabel("Arrow size"));
            const measureArrowSize = makeNumber(0, 2000, 0.5, this.#settings.measureArrowSize);
            arrowRow.appendChild(measureArrowSize);
            measureSection.appendChild(arrowRow);

            const labelColorRow = makeRow();
            labelColorRow.appendChild(makeLabel("Label colors"));
            const labelBgColor = document.createElement("input");
            labelBgColor.type = "color";
            labelBgColor.value = this.#settings.measureLabelBgColor;
            const labelTextColor = document.createElement("input");
            labelTextColor.type = "color";
            labelTextColor.value = this.#settings.measureLabelTextColor;
            const labelBorderColor = document.createElement("input");
            labelBorderColor.type = "color";
            labelBorderColor.value = this.#settings.measureLabelBorderColor;
            labelColorRow.appendChild(labelBgColor);
            labelColorRow.appendChild(labelTextColor);
            labelColorRow.appendChild(labelBorderColor);
            measureSection.appendChild(labelColorRow);

            settingsSection.appendChild(this.#settingsContent);

            const exportSection = this.#modal.addInspectorSection("Export");
            exportSection.classList.add("cd-buttonlist");
            exportSection.appendChild(makeButton("Current view → PNG", async () => {
                  await this.#exportViewToPNG();
            }));
            exportSection.appendChild(makeButton("Model → GLB (binary)", async () => {
                  await this.#exportToGLB({what: "model"});
            }));
            exportSection.appendChild(makeButton("Model → glTF (JSON)", async () => {
                  await this.#exportToGLTF({what: "model"});
            }));
            exportSection.appendChild(makeButton("Scene → GLB (binary)", async () => {
                  await this.#exportToGLB({what: "scene"});
            }));
            exportSection.appendChild(makeButton("Scene → glTF (JSON)", async () => {
                  await this.#exportToGLTF({what: "scene"});
            }));

            const syncPair = (range, number, onChange) => {
                  const apply = (value) => {
                        range.value = value;
                        number.value = value;
                        onChange(value);
                  };
                  range.addEventListener("input", () => apply(range.value));
                  number.addEventListener("input", () => apply(number.value));
                  return apply;
            };

            colour.addEventListener("input", () => {
                  this.#settings.colour = colour.value;
                  this.#useFinish();
            });
            finish.addEventListener("change", () => {
                  this.#settings.finish = finish.value;
                  colour.disabled = finish.value === ModalSVG3DViewer.#METAL;
                  this.#useFinish();
                  this.#prepareMaterials();
            });
            shadows.addEventListener("change", () => {
                  this.#settings.shadows = shadows.checked;
                  this.#castShadows();
                  this.#prepareMaterials();
            });

            syncPair(scaleRange, scaleNumber, (value) => {
                  this.#settings.scale = Math.max(0, Math.min(10, Number(value)));
                  this.#applyUserTransforms();
            });
            this.#setDepth = syncPair(depthRange, depthNumber, (value) => {
                  this.#settings.depth = Math.max(0, Math.min(500, Number(value)));
                  this.#rebuildExtrude();
            });
            syncPair(curveRange, curveNumber, (value) => {
                  this.#settings.curveSegments = Math.max(1, Math.min(64, Math.round(Number(value))));
                  this.#rebuildExtrude();
            });

            flipX.addEventListener("change", () => {
                  this.#settings.flipX = flipX.checked;
                  this.#applyUserTransforms();
            });
            flipY.addEventListener("change", () => {
                  this.#settings.flipY = flipY.checked;
                  this.#applyUserTransforms();
            });
            flipZ.addEventListener("change", () => {
                  this.#settings.flipZ = flipZ.checked;
                  this.#applyUserTransforms();
            });

            wireframe.addEventListener("change", () => {
                  this.#settings.wireframe = wireframe.checked;
                  this.#applyMaterialFlags();
            });
            doubleSided.addEventListener("change", () => {
                  this.#settings.doubleSided = doubleSided.checked;
                  this.#applyMaterialFlags();
            });

            showGrid.addEventListener("change", () => {
                  this.#settings.showGrid = showGrid.checked;
                  if(this.#grid) this.#grid.visible = !!this.#settings.showGrid;
                  this.#needsDraw = true;
            });

            bgColor.addEventListener("input", () => {
                  this.#settings.bgColor = bgColor.value;
                  if(this.#scene?.background) this.#scene.background.set(this.#settings.bgColor);
                  this.#needsDraw = true;
            });

            showFPS.addEventListener("change", () => {
                  this.#settings.showFPS = showFPS.checked;
                  this.#setFpsVisible(this.#settings.showFPS);
            });

            mmPerUnit.addEventListener("input", () => {
                  this.#settings.mmPerUnit = Math.max(0, Number(mmPerUnit.value));
                  this.#updateMeasures();
            });

            measuresEnabled.addEventListener("change", () => {
                  this.#settings.measuresEnabled = measuresEnabled.checked;
                  this.#updateMeasures();
            });
            measuresW.addEventListener("change", () => {
                  this.#settings.measuresW = measuresW.checked;
                  this.#updateMeasures();
            });
            measuresH.addEventListener("change", () => {
                  this.#settings.measuresH = measuresH.checked;
                  this.#updateMeasures();
            });
            measuresD.addEventListener("change", () => {
                  this.#settings.measuresD = measuresD.checked;
                  this.#updateMeasures();
            });
            measureDecimals.addEventListener("input", () => {
                  this.#settings.measureDecimals = svg3dViewerClamp(Number(measureDecimals.value), 0, 4);
                  this.#updateMeasures();
            });
            measureSize.addEventListener("input", () => {
                  this.#settings.measureSize = svg3dViewerClamp(Number(measureSize.value), 0.1, 10);
                  this.#updateMeasures();
            });
            measureTextPx.addEventListener("input", () => {
                  this.#settings.measureTextPx = svg3dViewerClamp(Number(measureTextPx.value), 8, 64);
                  this.#updateMeasures();
            });
            measureLabelScale.addEventListener("input", () => {
                  this.#settings.measureLabelScale = svg3dViewerClamp(Number(measureLabelScale.value), 1, 6);
                  this.#updateMeasures();
            });
            measureOffset.addEventListener("input", () => {
                  this.#settings.measureOffset = svg3dViewerClamp(Number(measureOffset.value), 0, 2000);
                  this.#updateMeasures();
            });
            measureExtOver.addEventListener("input", () => {
                  this.#settings.measureExtOver = svg3dViewerClamp(Number(measureExtOver.value), 0, 2000);
                  this.#updateMeasures();
            });
            measureArrowSize.addEventListener("input", () => {
                  this.#settings.measureArrowSize = svg3dViewerClamp(Number(measureArrowSize.value), 0, 2000);
                  this.#updateMeasures();
            });
            labelBgColor.addEventListener("input", () => {
                  this.#settings.measureLabelBgColor = labelBgColor.value;
                  this.#updateMeasures();
            });
            labelTextColor.addEventListener("input", () => {
                  this.#settings.measureLabelTextColor = labelTextColor.value;
                  this.#updateMeasures();
            });
            labelBorderColor.addEventListener("input", () => {
                  this.#settings.measureLabelBorderColor = labelBorderColor.value;
                  this.#updateMeasures();
            });
      }

      #clearSvg() {
            if(this.#svgUserGroup) {
                  this.#svgRoot?.remove(this.#svgUserGroup);
            }

            if(this.#mesh) {
                  this.#mesh.geometry?.dispose?.();
                  this.#discard(this.#mesh.material);
            }

            this.#mesh = null;
            this.#svgUserGroup = null;
            this.#svgFixGroup = null;
            this.#clearMeasures();
            this.#updateHeadline();
            this.#needsDraw = true;
      }

      #setFpsVisible(isVisible) {
            if(!this.#fpsElement) return;
            this.#fpsElement.style.display = isVisible ? "block" : "none";
            if(isVisible) this.#fpsFrames = this.#fpsSpent = 0;
      }

      /** back to the starting angle, framing the whole model (it used to jump to a fixed spot, which missed large or off-centre models) */
      #resetView() {
            if(!this.#camera || !this.#controls) return;
            this.#controls.target.set(0, 0, 0);
            this.#camera.position.set(0.6, 0.3, 1);
            this.#fitToModel();
      }

      #fitDistance = 0;

      /** frames the model and its measures from the current viewing angle */
      #fitToModel() {
            if(!this.#THREE || !this.#camera || !this.#controls) return;
            const box = new this.#THREE.Box3();
            if(this.#svgUserGroup) box.expandByObject(this.#svgUserGroup);
            if(this.#measureGroup?.children.length) box.expandByObject(this.#measureGroup);
            if(box.isEmpty()) return;
            this.#fitCameraToObject(box);
      }

      /** factor > 1 moves the camera closer to the point it orbits */
      #zoomCamera(factor) {
            if(!this.#camera || !this.#controls || !(factor > 0)) return;
            const offset = this.#camera.position.clone().sub(this.#controls.target).multiplyScalar(1 / factor);
            this.#camera.position.copy(this.#controls.target).add(offset);
            this.#updateClipping(offset.length());
            this.#controls.update();
      }

      /** 100% = the fitted distance */
      #zoomPercent() {
            if(!this.#camera || !this.#controls || !(this.#fitDistance > 0)) return 100;
            const distance = this.#camera.position.distanceTo(this.#controls.target);
            return distance > 0 ? this.#fitDistance / distance * 100 : 100;
      }

      /** near/far planes follow the camera distance, so huge (e.g. 40 m) and tiny models both render without clipping */
      #updateClipping(distance) {
            if(!(distance > 0)) return;
            const radius = Math.max(distance, this.#fitDistance || 0);
            this.#camera.near = Math.max(0.01, distance / 1000);
            this.#camera.far = Math.max(radius * 50, 1000);
            this.#camera.updateProjectionMatrix();
            this.#controls.maxDistance = Math.max(radius * 20, 1000);
      }

      #applyUserTransforms() {
            if(!this.#svgUserGroup) return;

            const s = this.#settings.scale;
            const fx = this.#settings.flipX ? -1 : 1;
            const fy = this.#settings.flipY ? -1 : 1;
            const fz = this.#settings.flipZ ? -1 : 1;

            this.#svgUserGroup.scale.set(s * fx, s * fy, s * fz);
            this.#castShadows();
            this.#updateMeasures();
      }

      /** paints the shapes. The room they reflect is as big as they are, so it goes by their size too */
      #useFinish() {
            if(!this.#mesh) return;
            const THREE = this.#THREE, {colour, finish} = this.#settings, size = this.#mesh.geometry.boundingBox.getSize(new THREE.Vector3());
            const material = finish === ModalSVG3DViewer.#METAL ? Studio3D.metal(THREE) : Studio3D.paint(THREE, colour, finish);
            this.#discard(this.#mesh.material);
            this.#mesh.material = Studio3D.reflective(THREE, material, Math.max(size.x, size.y) * 0.75 + svg_mmToPixel(1200));
            this.#applyMaterialFlags();
      }

      #castShadows() {
            if(!this.#renderer || !this.#mesh || !this.#svgUserGroup) return;
            const {shadows, wireframe} = this.#settings, isOn = shadows && !wireframe;
            this.#renderer.shadowMap.enabled = isOn;
            this.#shadowLights.forEach(light => {light.castShadow = isOn;});
            this.#mesh.castShadow = this.#mesh.receiveShadow = isOn;
            this.#mesh.material.needsUpdate = true;
            this.#needsDraw = true;
            if(!isOn) return;
            const bounds = new this.#THREE.Box3().setFromObject(this.#svgUserGroup).getBoundingSphere(new this.#THREE.Sphere());
            bounds.radius = Math.max(1, bounds.radius) * 1.05;
            Studio3D.fitShadows(this.#shadowLights, bounds);
            this.#renderer.shadowMap.needsUpdate = true;
      }

      #applyMaterialFlags() {
            if(!this.#mesh?.material) return;
            this.#mesh.material.wireframe = !!this.#settings.wireframe;
            this.#mesh.material.side = this.#settings.doubleSided ? this.#THREE.DoubleSide : this.#THREE.FrontSide;
            this.#castShadows();
      }

      #fitCameraToObject(box) {
            const THREE = this.#THREE, center = box.getCenter(new THREE.Vector3());
            const direction = this.#camera.position.clone().sub(this.#controls.target).normalize();
            const distance = Studio3D.fitDistance(THREE, this.#camera, direction, box);
            if(!Number.isFinite(distance) || distance <= 0) return;

            this.#controls.target.copy(center);
            this.#camera.position.copy(center).addScaledVector(direction, distance);
            this.#fitDistance = distance;
            this.#updateClipping(distance);
            this.#controls.update();
            this.#needsDraw = true;
            this.#modal?.refreshZoomLabel();
      }

      #clearMeasures() {
            if(!this.#measureGroup) return;
            this.#needsDraw = true;
            while(this.#measureGroup.children.length) {
                  const child = this.#measureGroup.children.pop();
                  this.#measureGroup.remove(child);
                  if(child.material?.map) {
                        child.material.map.dispose?.();
                  }
                  child.geometry?.dispose?.();
                  child.material?.dispose?.();
            }
      }

      /** headline: the model's width x height in mm and how many shapes were extruded */
      #updateHeadline() {
            if(!this.#modal || !this.#THREE) return;
            let width = NaN, height = NaN;
            if(this.#svgUserGroup) {
                  const size = new this.#THREE.Box3().setFromObject(this.#svgUserGroup).getSize(new this.#THREE.Vector3());
                  width = size.x * this.#settings.mmPerUnit;
                  height = size.y * this.#settings.mmPerUnit;
            }
            this.#modal.updateSummary(this.#svgUserGroup ? this.#shapeCount : 0, {width, height});
      }

      #shapeCount = 0;

      #updateMeasures() {
            this.#updateHeadline();
            this.#clearMeasures();
            if(!this.#settings.measuresEnabled) return;
            if(!this.#svgUserGroup || !this.#measureGroup) return;

            const THREE = this.#THREE;
            const box = new THREE.Box3().setFromObject(this.#svgUserGroup);

            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);

            if(!Number.isFinite(size.x) || (size.x === 0 && size.y === 0 && size.z === 0)) return;

            const mmPerUnit = this.#settings.mmPerUnit;
            const dec = this.#settings.measureDecimals;

            const wMM = size.x * mmPerUnit;
            const hMM = size.y * mmPerUnit;
            const dMM = size.z * mmPerUnit;

            const scaleAbs = Math.max(Math.abs(this.#settings.scale || 1), 0.0001);
            const measureSize = Math.max(this.#settings.measureSize || 1, 0.1);
            const base = Math.max(size.x, size.y, size.z) / scaleAbs;
            const offset = (this.#settings.measureOffset * measureSize) / scaleAbs;
            const extOver = (this.#settings.measureExtOver * measureSize) / scaleAbs;
            const arrowSize = (this.#settings.measureArrowSize * measureSize) / scaleAbs;

            const worldTextSize = svg3dViewerClamp(base * 0.12, 30, 260) * measureSize;

            const offW = new THREE.Vector3(0, 1, 0).normalize();
            const offH = new THREE.Vector3(1, 0, 0).normalize();
            const offD = new THREE.Vector3(-1, 0, 0).normalize();

            const yW = box.max.y;
            const zW = center.z;
            const wA = new THREE.Vector3(box.min.x, yW, zW);
            const wB = new THREE.Vector3(box.max.x, yW, zW);

            const xH = box.max.x;
            const zH = center.z;
            const hA = new THREE.Vector3(xH, box.min.y, zH);
            const hB = new THREE.Vector3(xH, box.max.y, zH);

            const xD = box.min.x;
            const yD = center.y;
            const dA = new THREE.Vector3(xD, yD, box.min.z);
            const dB = new THREE.Vector3(xD, yD, box.max.z);

            const baseOpts = {
                  THREE,
                  group: this.#measureGroup,
                  offset,
                  extOver,
                  arrowSize,
                  labelPx: this.#settings.measureTextPx,
                  labelScale: this.#settings.measureLabelScale,
                  worldTextSize,
                  labelBgColor: this.#settings.measureLabelBgColor,
                  labelTextColor: this.#settings.measureLabelTextColor,
                  labelBorderColor: this.#settings.measureLabelBorderColor,
                  color: 0xff0000
            };

            if(this.#settings.measuresW) {
                  svg3dViewerAddDraftDimension({
                        ...baseOpts,
                        a: wA,
                        b: wB,
                        offsetDir: offW,
                        labelText: `W: ${wMM.toFixed(dec)} mm`
                  });
            }

            if(this.#settings.measuresH) {
                  svg3dViewerAddDraftDimension({
                        ...baseOpts,
                        a: hA,
                        b: hB,
                        offsetDir: offH,
                        labelText: `H: ${hMM.toFixed(dec)} mm`
                  });
            }

            if(this.#settings.measuresD) {
                  svg3dViewerAddDraftDimension({
                        ...baseOpts,
                        a: dA,
                        b: dB,
                        offsetDir: offD,
                        labelText: `D: ${dMM.toFixed(dec)} mm`
                  });
            }
      }

      #rebuildExtrude() {
            if(!this.#svgText || !this.#renderer) return;

            const THREE = this.#THREE;
            const SVGLoader = this.#SVGLoader;

            this.#clearSvg();

            let data;
            try {
                  const loader = new SVGLoader();
                  data = loader.parse(this.#svgText);
            } catch(err) {
                  console.error("SVG parse failed:", err);
                  alert("SVG parse failed. Try a simpler SVG (filled paths/shapes) or re-save it.");
                  return;
            }

            const paths = data.paths || [];
            if(!paths.length) {
                  alert("No paths found in SVG.");
                  return;
            }

            const shapes = [];
            for(const path of paths) {
                  const to = SVGLoader.createShapes(path);
                  for(const shape of to) shapes.push(shape);
            }
            if(!shapes.length) {
                  alert("No shapes created from SVG paths. Stroke-only SVGs often won’t extrude cleanly.");
                  return;
            }

            const extrudeSettings = {
                  depth: svg_mmToPixel(this.#settings.depth),
                  bevelEnabled: false,
                  bevelThickness: svg_mmToPixel(0),
                  bevelSize: svg_mmToPixel(0),
                  bevelSegments: svg_mmToPixel(0),
                  curveSegments: this.#settings.curveSegments
            };

            this.#shapeCount = shapes.length;
            //rounded returns are shaded as one smooth surface, or every facet would reflect by itself; the edges stay sharp
            const facets = new THREE.ExtrudeGeometry(shapes, extrudeSettings), geometry = this.#toCreasedNormals(facets, Math.PI / 6);
            if(geometry !== facets) facets.dispose();
            geometry.computeBoundingBox();

            this.#mesh = new THREE.Mesh(geometry);
            this.#useFinish();

            const bb = geometry.boundingBox;
            const center = new THREE.Vector3();
            bb.getCenter(center);
            this.#mesh.position.set(-center.x, -center.y, -center.z);

            this.#svgUserGroup = new THREE.Group();
            this.#svgFixGroup = new THREE.Group();

            this.#svgFixGroup.scale.set(1, -1, 1);
            this.#svgFixGroup.add(this.#mesh);

            this.#svgUserGroup.add(this.#svgFixGroup);
            this.#svgUserGroup.position.y = 1;

            this.#svgRoot.add(this.#svgUserGroup);
            this.#applyUserTransforms();
      }

      async #exportViewToPNG() {
            if(!this.#renderer) return;
            this.#draw();
            const dataUrl = this.#renderer.domElement.toDataURL("image/png");
            const link = document.createElement("a");
            link.href = dataUrl;
            link.download = "svg-viewer.png";
            document.body.appendChild(link);
            link.click();
            link.remove();
      }

      async #exportToGLB({what = "model"} = {}) {
            const THREE = this.#THREE;
            const exporter = new this.#GLTFExporter();
            const target = what === "scene" ? this.#scene : this.#svgUserGroup;
            if(!target) return;

            return new Promise((resolve) => {
                  exporter.parse(target, (result) => {
                        if(!(result instanceof ArrayBuffer)) return resolve();
                        const blob = new Blob([result], {type: "model/gltf-binary"});
                        this.#downloadBlob(blob, `${what}-export.glb`);
                        resolve();
                  }, {binary: true});
            });
      }

      async #exportToGLTF({what = "model"} = {}) {
            const exporter = new this.#GLTFExporter();
            const target = what === "scene" ? this.#scene : this.#svgUserGroup;
            if(!target) return;

            return new Promise((resolve) => {
                  exporter.parse(target, (result) => {
                        if(!result) return resolve();
                        const json = JSON.stringify(result, null, 2);
                        const blob = new Blob([json], {type: "application/json"});
                        this.#downloadBlob(blob, `${what}-export.gltf`);
                        resolve();
                  });
            });
      }

      #downloadBlob(blob, filename) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
}
