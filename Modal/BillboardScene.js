/**
 * A billboard standing in the ground, in 3D (three.js, loaded when it's first needed): grass you can see through to the footings, posts, frame,
 * sheets with the customer's artwork, caps, plates and screws. Everything drawn comes from a BillboardModel, 1 unit = 1 mm.
 * Used twice: live in the Billboard menu, and in ModalBillboard3D.
 *
 * It draws only when something changes, never while the view is still. Tampermonkey makes every global (Math, Array...) slow in a loop,
 * so the grass is drawn by the graphics card, and nothing here loops over pixels.
 */
class BillboardScene {
      /** least = the shortest distance a step of the wheel counts from, as a share of the whole sign's, so zooming in never slows to a stop */
      static #ZOOM = {perDelta: 0.0017, least: 0.09};
      /** how close to solid grass the camera goes, mm */
      static #LOWEST = 200;
      static #COLOURS = {steel: "#a9b0b8", aluminium: "#c9ced4", concrete: "#a7a49c", plastic: "#1d1e20", back: "#cfd3d7"};
      static #SOIL = "#5d4733";
      /** fully pulled apart: this share of the sign's size, or the least */
      static #EXPLODE = {share: 0.17, least: 350};
      /** [direction, how far down to look] */
      static #LOOKS = {front: [0.55, 0.24, 1], rear: [-0.55, 0.24, -1], straight: [0, 0.02, 1], side: [1, 0.12, 0.12], above: [0.02, 1, 0.12], apart: [1.25, 0.42, 1], footings: [0.45, 0.2, 1]};
      static #ENTRANCE_MARGIN = 1.04;

      #holder;
      #canvas = document.createElement("canvas");
      #message = document.createElement("div");
      #events;
      #THREE;
      #renderer = null;
      #scene;
      #camera;
      #controls;
      #sun;
      #environment;
      #ground;
      #grass;
      #tufts;
      #trees;
      #person;
      #sky;
      #built;
      #measures;
      #measuresFor = "";
      /** what was drawn before the last rebuild, kept until the next frame so its shaders can be used again */
      #old = null;
      #isDrawn = false;
      /** face -> its picture as a texture, kept while the picture and size are the same */
      #textures = new Map();
      #model = null;
      #finish = {posts: null, frame: null, finish: "Gloss"};
      /** "A front" -> {url, image: HTMLImageElement} */
      #artwork = new Map();
      #resizeObserver;
      #frame = 0;
      #rebuildFrame = 0;
      #lastDrawn = 0;
      #isPreparing = false;
      #isPicturing = false;
      #isClosed = false;
      #hasLooked = false;
      #isMoving = false;
      #settleTimer = 0;
      #slowFrames = 0;
      #fitDistance = 0;
      #bounds = null;
      #box = null;
      #zoomPick = null;
      #view = {explode: 0, grass: 1, concrete: 0.55, hidden: new Set(), measures: true, textSize: 1, shadows: true, sky: true};

      /**
       * @param {HTMLElement} holder filled by the scene
       * @param {{view?: object, onReady?: () => void, onMove?: () => void, onDraw?: (ms: number) => void}} [options] view = what differs from the defaults (see setView)
       */
      constructor(holder, {view = {}, onReady = () => { }, onMove = () => { }, onDraw = null} = {}) {
            this.#holder = holder;
            this.#events = {onReady, onMove, onDraw};
            Object.assign(this.#view, view, view.hidden ? {hidden: new Set(view.hidden)} : {});
            this.#canvas.style = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;";
            this.#message.style = "position:absolute;inset:0;display:grid;place-items:center;padding:20px;color:#d0d0d3;font-size:13px;text-align:center;pointer-events:none;";
            this.#message.textContent = "Loading the 3D scene...";
            holder.append(this.#canvas, this.#message);
            this.#start();
      }

      get isReady() {return !!this.#renderer && !this.#isPreparing && !this.#isClosed;}
      get view() {return {...this.#view, hidden: new Set(this.#view.hidden)};}
      get zoomPercent() {return this.#renderer && this.#fitDistance > 0 ? this.#fitDistance / this.#distance() * 100 : 100;}

      /**
       * @param {BillboardModel} model
       * @param {{posts: string|null, frame: string|null, finish: "Gloss"|"Satin"|"Matte"}} [finish] #rrggbb each, null = bare metal
       */
      show(model, finish = this.#finish) {
            const isNewShape = !this.#model || this.#model.layout !== model.layout || Math.abs(this.#model.overall.width / model.overall.width - 1) > 0.02 || Math.abs(this.#model.top / model.top - 1) > 0.02 || this.#model.spec.footing.isOn !== model.spec.footing.isOn;
            this.#model = model;
            this.#finish = finish;
            if(isNewShape) this.#hasLooked = false;
            this.#requestRebuild();
      }

      /** @param {string} face such as "A front" @param {string|null} url a picture, or null for none */
      async setArtwork(face, url) {
            if((this.#artwork.get(face)?.url ?? null) === url) return;
            if(!url) this.#artwork.delete(face);
            else {
                  const image = new Image();
                  const entry = {url, image: null};
                  this.#artwork.set(face, entry);
                  image.src = url;
                  try {await image.decode();} catch(error) {return console.warn("[TamperScript] billboard artwork couldn't be read", error);}
                  if(this.#artwork.get(face) !== entry) return;
                  entry.image = image;
            }
            this.#requestRebuild();
      }

      /** explode 0-100, grass and concrete 0-1 (how solid), hidden = parts left out, measures, textSize (of the measures), shadows, sky */
      setView(change, {refit = false} = {}) {
            const showed = this.#showsFootingMeasures;
            Object.assign(this.#view, change, change.hidden ? {hidden: new Set(change.hidden)} : {});
            //only the ground is different, so nothing has to be made again
            if(this.isReady && !refit && Object.keys(change).join() === "grass" && this.#model && !this.#model.error && showed === this.#showsFootingMeasures) {
                  this.#placeGround();
                  return this.#requestDraw();
            }
            if(refit) this.#hasLooked = false;
            this.#requestRebuild();
      }

      setHidden(part, isHidden) {
            if(isHidden) this.#view.hidden.add(part);
            else this.#view.hidden.delete(part);
            this.#requestRebuild();
      }

      dispose() {
            this.#isClosed = true;
            cancelAnimationFrame(this.#frame);
            cancelAnimationFrame(this.#rebuildFrame);
            clearTimeout(this.#settleTimer);
            this.#resizeObserver?.disconnect();
            this.#controls?.dispose();
            if(!this.#isPreparing && !this.#isPicturing) this.#free();
      }

      #free() {
            if(!this.#renderer) return;
            this.#clearOld();
            BillboardScene.#clear(this.#scene);
            this.#textures.forEach(({map}) => map.dispose());
            this.#textures.clear();
            this.#environment?.dispose();
            this.#renderer.dispose();
            this.#renderer.forceContextLoss();//the browser only allows a few live WebGL views
            this.#renderer = null;
            this.#canvas.remove();
      }

      #fail(text, error) {
            console.error("[TamperScript] " + text, error);
            this.#message.style.display = "grid";
            this.#message.textContent = text;
      }

      // ----- setting up -----

      async #start() {
            let OrbitControls;
            try {
                  await injectSvg3DViewerImportMap();
                  this.#THREE = await import("three");
                  ({OrbitControls} = await import("three/examples/jsm/controls/OrbitControls.js"));
            } catch(error) {
                  return this.#fail("The 3D scene couldn't load. Check the internet connection and open it again.", error);
            }
            const THREE = this.#THREE;
            try {
                  this.#person = await BillboardPerson.mesh(THREE);
            } catch(error) {
                  console.warn("[TamperScript] the person beside the billboard couldn't be loaded", error);
                  this.#person = new THREE.Group();
            }
            if(this.#isClosed) return;
            try {
                  this.#renderer = new THREE.WebGLRenderer({canvas: this.#canvas, antialias: true});
            } catch(error) {
                  return this.#fail("This browser couldn't start 3D graphics (WebGL).", error);
            }
            const renderer = this.#renderer;
            renderer.debug.checkShaderErrors = false;//checking waits for the graphics card, with the page frozen
            renderer.setPixelRatio(this.#sharpness);
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.shadowMap.autoUpdate = false;//they only change when the sign does, not as the view turns
            this.#scene = new THREE.Scene();
            this.#camera = new THREE.PerspectiveCamera(38, 1, 1, 100000);
            this.#sun = new THREE.DirectionalLight(0xfff6e8, 2.7);
            const head = new THREE.DirectionalLight(0xffffff, 0.35);//moves with the camera, so the far side is never black
            head.position.set(0, 0, 1);
            this.#camera.add(head);
            this.#sky = this.#makeSky();
            this.#scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x8d8b7c, 1.15), this.#sun, this.#sun.target, this.#camera, this.#sky);
            this.#environment = this.#makeEnvironment();
            this.#scene.environment = this.#environment.texture;
            this.#built = new THREE.Group();
            this.#measures = new THREE.Group();
            this.#ground = this.#makeGround();
            this.#person.castShadow = this.#person.receiveShadow = true;
            this.#trees = this.#makeTrees();
            this.#scene.add(this.#ground, this.#trees, this.#person, this.#built, this.#measures);

            this.#controls = new OrbitControls(this.#camera, this.#canvas);
            this.#controls.enableDamping = false;//it stops when the mouse does
            this.#controls.enableZoom = false;
            this.#controls.addEventListener("change", () => this.#onCameraMove());
            this.#canvas.addEventListener("wheel", (e) => this.#onWheel(e), {passive: false});
            this.#resize();
            this.#resizeObserver = new ResizeObserver(() => {if(!this.#isPicturing) this.#resize();});
            this.#resizeObserver.observe(this.#holder);
            this.#rebuild();
            if(!await this.#prepare()) return;
            this.#message.style.display = "none";
            this.#requestDraw();
            this.#events.onReady();
      }

      /** at the next frame, unless it's hidden (the 2D drawing is showing, or the menu is closed) */
      #requestDraw() {
            if(this.#frame || !this.isReady) return;
            this.#frame = requestAnimationFrame((now) => {
                  this.#frame = 0;
                  if(!this.isReady || this.#isPicturing || !this.#canvas.clientWidth) return;
                  this.#render();
                  const spent = now - this.#lastDrawn;
                  if(spent < 250) this.#events.onDraw?.(spent);
                  this.#lastDrawn = now;
                  //a computer that can't keep up gets a coarser picture while the view moves, and the sharp one as it stops
                  this.#slowFrames = this.#isMoving && spent > 34 && spent < 250 ? this.#slowFrames + 1 : 0;
                  if(this.#slowFrames >= 4 && this.#renderer.getPixelRatio() > 0.75) this.#setSharpness(Math.max(0.75, this.#renderer.getPixelRatio() * 0.7));
            });
      }

      get #sharpness() {return Math.min(window.devicePixelRatio || 1, 2);}

      #setSharpness(ratio) {
            this.#slowFrames = 0;
            if(this.#renderer.getPixelRatio() === ratio) return;
            this.#renderer.setPixelRatio(ratio);
            this.#requestDraw();
      }

      #render() {
            this.#renderer.render(this.#scene, this.#camera);
            this.#isDrawn = true;
            this.#clearOld();
      }

      #clearOld() {
            if(this.#old) BillboardScene.#clear(this.#old);
            this.#old = null;
      }

      /** gets the graphics card ready in the background, or the first picture would freeze the page. @returns {Promise<boolean>} false if it was closed meanwhile */
      async #prepare() {
            this.#isPreparing = true;
            try {
                  await this.#renderer.compileAsync(this.#scene, this.#camera);
            } catch(error) {
                  console.warn("[TamperScript] 3D materials will be prepared as they're drawn", error);
            }
            this.#isPreparing = false;
            if(this.#isClosed) {
                  this.#free();
                  return false;
            }
            return true;
      }

      /** the inside of a big ball: blue sky fading to a pale horizon, and earth below it. Drawn by the graphics card */
      #makeSky() {
            const THREE = this.#THREE;
            const material = new THREE.ShaderMaterial({
                  side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false,
                  uniforms: {isSky: {value: 1}, grass: {value: 1}, soil: {value: new THREE.Color(BillboardScene.#SOIL)}},
                  vertexShader: "varying vec3 way; void main() { way = position; vec4 at = modelViewMatrix * vec4(position, 0.0); gl_Position = projectionMatrix * vec4(at.xyz, 1.0); gl_Position.z = 0.0; }",
                  fragmentShader: `
                        varying vec3 way; uniform float isSky, grass; uniform vec3 soil;
                        void main() {
                              float up = normalize(way).y;
                              vec3 sky = mix(vec3(0.68, 0.81, 0.92), vec3(0.13, 0.34, 0.7), pow(clamp(up * 1.7, 0.0, 1.0), 0.7));
                              vec3 earth = mix(soil, vec3(0.11, 0.19, 0.045), grass);
                              earth = mix(earth, vec3(0.45, 0.55, 0.5), 0.45 * exp(min(up, 0.0) * 45.0));//up isn't let past the horizon: it gets so big there that the sky overhead came out black
                              vec3 outside = mix(earth, sky, smoothstep(-0.012, 0.012, up));
                              vec3 plain = mix(vec3(0.0085), soil * 0.3, clamp(-up * 7.0, 0.0, 1.0) * (1.0 - grass));
                              gl_FragColor = vec4(mix(plain, outside, isSky), 1.0);
                              #include <colorspace_fragment>
                        }`
            });
            const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), material);
            sky.frustumCulled = false;
            sky.renderOrder = -10;
            return sky;
      }

      /** what paint and metal reflect: that sky, with a bright sun and trees all round */
      #makeEnvironment() {
            const THREE = this.#THREE, scene = new THREE.Scene(), sky = this.#makeSky();
            const ball = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.95, 0.85).multiplyScalar(22)}));
            ball.position.set(5, 6, 4.5);
            const trees = [0, 1].map(which => new THREE.InstancedMesh(BillboardShapes.tree(THREE, which), new THREE.MeshBasicMaterial({vertexColors: true, color: new THREE.Color(1.5, 1.5, 1.5)}), 13)), place = new THREE.Object3D();
            for(let i = 0; i < 26; i++) {
                  const turn = i * 2 * Math.PI / 26 + (i * 7 % 5) * 0.03, far = 6.2 + (i * 5 % 7) * 0.4;
                  place.position.set(Math.cos(turn) * far, -0.4, Math.sin(turn) * far);
                  place.rotation.y = i * 1.7;
                  place.scale.setScalar((0.85 + (i * 3 % 5) * 0.12) / 2600);
                  place.updateMatrix();
                  trees[i % 2].setMatrixAt(i >> 1, place.matrix);
            }
            const grass = new THREE.Mesh(new THREE.CircleGeometry(9.4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: "#4c6330"}));
            grass.position.y = -0.4;
            scene.add(sky, ball, ...trees, grass);
            const generator = new THREE.PMREMGenerator(this.#renderer), target = generator.fromScene(scene, 0.01, 0.1, 100);
            generator.dispose();
            BillboardScene.#clear(scene);
            return target;
      }

      static #clear(group) {
            group.traverse(child => {
                  child.geometry?.dispose();
                  [child.material].flat().filter(Boolean).forEach(material => {
                        if(!material.map?.isKept) material.map?.dispose();
                        material.dispose();
                  });
                  if(child.isInstancedMesh) child.dispose();
            });
            group.clear();
      }

      // ----- surroundings -----

      /** life-size trees in a ring, thicker behind the sign. Placed by #placeGround */
      #makeTrees() {
            const THREE = this.#THREE, group = new THREE.Group(), count = 17;
            const leaves = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, envMapIntensity: 0.35}), shade = new THREE.MeshBasicMaterial({color: "#0a1204", transparent: true, opacity: 0.42, depthWrite: false});
            [0, 1].forEach(which => group.add(new THREE.InstancedMesh(BillboardShapes.tree(THREE, which), leaves, count)));
            group.add(new THREE.InstancedMesh(new THREE.CircleGeometry(1900, 20).rotateX(-Math.PI / 2), shade, count * 2));
            group.children.forEach(mesh => {mesh.frustumCulled = false;});
            group.children[2].renderOrder = 6;
            return group;
      }

      #placeTrees([x, z], size) {
            const near = Math.max(13000, size * 3.4), key = [x, z, near].map(Math.round).join(), trees = this.#trees;
            if(trees.userData.key === key) return;
            trees.userData.key = key;
            trees.position.set(x, 0, z);
            const place = new this.#THREE.Object3D(), [one, two, shade] = trees.children, count = one.count * 2;
            trees.userData.spots = [];
            for(let i = 0; i < count; i++) {
                  //two rings, offset, with different trees and distances along them
                  const turn = i * 2 * Math.PI / count + (i * 7 % 5) * 0.035, far = near * (1 + (i * 11 % 7) * 0.09 + (i % 2) * 0.22), scale = 0.8 + (i * 5 % 9) * 0.075;
                  place.position.set(Math.cos(turn) * far, 0, Math.sin(turn) * far);
                  trees.userData.spots.push([x + place.position.x, z + place.position.z, scale]);
                  place.rotation.y = i * 1.9;
                  place.scale.set(scale, scale * (0.9 + (i * 3 % 4) * 0.09), scale);
                  place.updateMatrix();
                  (i % 2 ? two : one).setMatrixAt(i >> 1, place.matrix);
                  //their shadow, on the side away from the sun
                  place.position.set(place.position.x - 500 * scale, 14, place.position.z - 700 * scale);
                  place.updateMatrix();
                  shade.setMatrixAt(i, place.matrix);
            }
            trees.children.forEach(mesh => {mesh.instanceMatrix.needsUpdate = true;});
      }

      /** beside the sign's right-hand end and a little in front, or a corner sign's left, out of the way of side B */
      #placePerson() {
            const {overall, hasCorner} = this.#model, {hidden, explode} = this.#view;
            this.#person.visible = !hidden.has("person") && explode === 0;
            this.#person.position.set(hasCorner ? overall.x0 - 800 : overall.x1 + 520, 0, overall.z1 + 260);
            this.#person.rotation.y = 0.25;
      }

      // ----- ground -----

      /** value noise, for the graphics card */
      static #NOISE = `
            float spot(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
            float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + vec2(1.0, 1.0)), f.x), f.y); }\n`;

      /** the lawn (fading out at its edge) with tufts standing on it. Sized to the sign by #placeGround */
      #makeGround() {
            const THREE = this.#THREE, group = new THREE.Group();
            const material = new THREE.MeshStandardMaterial({color: "#ffffff", roughness: 1, envMapIntensity: 0.25, transparent: true, side: THREE.DoubleSide});
            material.onBeforeCompile = (shader) => {
                  shader.vertexShader = "varying vec2 lawn; varying float out01;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vec4 onLawn = modelMatrix * vec4(position, 1.0); lawn = onLawn.xz; out01 = length(position.xz);");
                  shader.fragmentShader = "varying vec2 lawn; varying float out01;" + BillboardScene.#NOISE + shader.fragmentShader.replace("#include <color_fragment>", `
                        #include <color_fragment>
                        float near = clamp(1.0 - length(fwidth(lawn)) / 30.0, 0.0, 1.0);
                        float patches = noise(lawn / 1900.0) * 0.6 + noise(lawn / 560.0 + 7.0) * 0.4;
                        float blades = noise(vec2(lawn.x / 11.0, lawn.y / 35.0)) * 0.6 + noise(vec2(lawn.x / 28.0 + 3.0, lawn.y / 13.0)) * 0.4;
                        vec3 green = mix(vec3(0.075, 0.15, 0.028), vec3(0.19, 0.29, 0.065), patches);
                        green *= mix(1.0, 0.55 + 0.9 * blades, near);
                        green = mix(green, vec3(0.32, 0.29, 0.11), 0.3 * smoothstep(0.62, 0.95, noise(lawn / 1100.0 + 31.0)));
                        if(!gl_FrontFacing) green = vec3(0.1, 0.066, 0.038) * (0.7 + 0.6 * blades);
                        diffuseColor.rgb = green;
                        diffuseColor.a *= 1.0 - smoothstep(0.55, 1.0, out01);`);
            };
            this.#grass = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), material);
            this.#grass.receiveShadow = true;
            this.#grass.renderOrder = 5;//after the solid parts under it

            //one tuft: nine thin blades leaning out
            const points = [], colours = [], blades = 9, {sin, cos, PI} = Math;
            for(let i = 0; i < blades; i++) {
                  const turn = i * 2.4, lean = 20 + (i * 15) % 42, tall = 72 + (i * 27) % 72, x = cos(turn) * (i % 3) * 11, z = sin(turn) * (i % 4) * 9, side = [cos(turn + PI / 2) * 3.8, sin(turn + PI / 2) * 3.8], tip = [x + cos(turn) * lean, z + sin(turn) * lean];
                  points.push(x - side[0], 0, z - side[1], x + side[0], 0, z + side[1], tip[0], tall, tip[1]);
                  const shade = 0.8 + (i % 4) * 0.13;
                  colours.push(...[0, 1].flatMap(() => [0.07 * shade, 0.13 * shade, 0.025 * shade]), 0.24 * shade, 0.36 * shade, 0.09 * shade);
            }
            const tuft = new THREE.BufferGeometry();
            tuft.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
            tuft.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
            tuft.setAttribute("normal", new THREE.Float32BufferAttribute(points.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
            const count = 9000, matrices = new Float32Array(count * 16);
            //scattered evenly over a circle of radius 1 by the golden angle, nudged about; sized and moved with the lawn
            let seed = 7;
            const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            const blade = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, envMapIntensity: 0.3, side: THREE.DoubleSide, transparent: true});
            //lit from above whichever side of a blade is seen, like the lawn it stands on
            blade.onBeforeCompile = (shader) => {shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);");};
            this.#tufts = new THREE.InstancedMesh(tuft, blade, count);
            this.#tufts.userData.spots = Array.from({length: count}, (_, i) => {
                  const far = ((i + random()) / count) ** 0.62, turn = i * 2.39996 + random();
                  return [cos(turn) * far, sin(turn) * far, random() * PI * 2, (0.6 + random() * 0.75) * Math.min(1, (1 - far) / 0.45)];//shorter towards the edge, so it has none
            });
            this.#tufts.userData.matrices = matrices;
            this.#tufts.frustumCulled = false;
            this.#tufts.renderOrder = 6;
            this.#tufts.receiveShadow = true;
            group.add(this.#grass, this.#tufts);
            return group;
      }

      /** sizes the lawn to the sign. The tufts stay life size, so a bigger lawn is thinner */
      #placeGround() {
            const {overall} = this.#model, middle = [(overall.x0 + overall.x1) / 2, (overall.z0 + overall.z1) / 2], size = Math.max(overall.width, overall.depth, this.#model.top);
            const {grass, hidden, sky} = this.#view, isShown = !hidden.has("grass") && grass > 0;
            this.#ground.visible = isShown;
            this.#ground.position.set(middle[0], 0, middle[1]);
            this.#grass.scale.setScalar(Math.max(size * 14, 48000));
            this.#trees.visible = sky && !hidden.has("trees");
            this.#placeTrees(middle, size);
            this.#grass.material.opacity = grass;
            this.#grass.material.depthWrite = grass === 1;
            this.#tufts.material.opacity = grass;
            this.#tufts.material.depthWrite = grass > 0.9;
            this.#sky.material.uniforms.isSky.value = sky ? 1 : 0;
            this.#sky.material.uniforms.grass.value = isShown ? grass : 0;
            const radius = Math.max(size * 1.9, 4500);
            if(this.#tufts.userData.radius === radius && this.#tufts.userData.middle === middle.join()) return;
            Object.assign(this.#tufts.userData, {radius, middle: middle.join()});
            const {spots, matrices} = this.#tufts.userData, {sin, cos} = Math;
            spots.forEach(([x, z, turn, scale], i) => {
                  const at = i * 16, c = cos(turn) * scale, s = sin(turn) * scale;
                  matrices[at] = c;
                  matrices[at + 2] = -s;
                  matrices[at + 5] = scale;
                  matrices[at + 8] = s;
                  matrices[at + 10] = c;
                  matrices[at + 12] = x * radius;
                  matrices[at + 14] = z * radius;
                  matrices[at + 15] = 1;
            });
            this.#tufts.instanceMatrix.array.set(matrices);
            this.#tufts.instanceMatrix.needsUpdate = true;
      }

      // ----- building -----

      #requestRebuild() {
            if(!this.#renderer || this.#rebuildFrame || this.#isPicturing) return;
            this.#rebuildFrame = requestAnimationFrame(() => {
                  this.#rebuildFrame = 0;
                  if(this.#isPreparing) return this.#requestRebuild();
                  this.#rebuild();
            });
      }

      #rebuild() {
            const model = this.#model, THREE = this.#THREE;
            this.#takeDown(this.#built);
            const measuresFor = model && !model.error && this.#view.measures ? JSON.stringify([model.spec, this.#view.textSize, this.#view.explode > 0, this.#showsFootingMeasures]) : "", isNewMeasures = measuresFor !== this.#measuresFor;
            if(isNewMeasures) BillboardScene.#clear(this.#measures);
            this.#measuresFor = measuresFor;
            if(!model || model.error) {
                  this.#ground.visible = this.#trees.visible = this.#person.visible = false;
                  this.#message.textContent = model?.error ?? "";
                  this.#message.style.display = model?.error ? "grid" : "none";
                  this.#requestDraw();
                  return;
            }
            if(!this.#isPreparing) this.#message.style.display = "none";
            this.#placeGround();
            this.#placePerson();
            const {hidden, explode, measures, shadows} = this.#view, apart = explode / 100 * Math.max(BillboardScene.#EXPLODE.least, BillboardScene.#EXPLODE.share * Math.max(model.overall.width, model.top)), has = (part) => !hidden.has(part);
            if(model.spec.posts.isOn) this.#addPosts(apart, has);
            model.sides.forEach(side => {
                  const group = new THREE.Group();
                  group.position.set(side.x, 0, side.z);
                  group.rotation.y = side.turn * Math.PI / 180;
                  if(has("frame")) this.#addFrame(group, side, apart);
                  if(has("screws")) this.#addScrews(group, side, apart);
                  [side.front, side.back].filter(Boolean).forEach(face => {if(has(face.isBack ? "back" : "sign")) this.#addFace(group, side, face, apart);});
                  this.#built.add(group);
            });
            if(measures && isNewMeasures) this.#addMeasures();

            this.#box = new THREE.Box3().setFromObject(this.#built).expandByObject(this.#measures);
            this.#bounds = this.#box.getBoundingSphere(new THREE.Sphere());
            this.#bounds.radius = Math.max(1, this.#bounds.radius) * 1.05;
            this.#renderer.shadowMap.enabled = shadows;
            this.#sun.castShadow = shadows;
            this.#sun.visible = true;
            if(shadows) this.#castShadows();
            if(!this.#hasLooked) this.lookFrom("front");
            else this.#onCameraMove();
      }

      /** what's standing goes, but is only thrown away once the next frame is drawn: its shaders would have to be made again, which is most of the work */
      #takeDown(group) {
            if(this.#isDrawn && group.children.length) {
                  this.#clearOld();
                  this.#old = new this.#THREE.Group();
                  this.#old.add(...group.children);
            } else BillboardScene.#clear(group);
            this.#isDrawn = false;
      }

      #castShadows() {
            const {center, radius} = this.#bounds, {shadow} = this.#sun, size = 3072, reach = radius * 1.7;
            this.#sun.target.position.set(center.x, 0, center.z);
            this.#sun.position.copy(this.#sun.target.position).add(new this.#THREE.Vector3(0.55, 1, 0.75).normalize().multiplyScalar(reach * 2));
            Object.assign(shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach, near: reach * 0.3, far: reach * 4});
            shadow.camera.updateProjectionMatrix();
            shadow.mapSize.set(size, size);
            shadow.normalBias = 3 * reach / size;
            shadow.bias = -0.0003;
            this.#built.traverse(child => {
                  if(!child.isMesh) return;
                  child.castShadow = !child.material.transparent;
                  child.receiveShadow = true;
            });
            this.#renderer.shadowMap.needsUpdate = true;
      }

      /** paint, or the bare metal it's made of */
      #metal(colour, material = "steel") {
            const THREE = this.#THREE;
            if(!colour) return new THREE.MeshStandardMaterial({color: BillboardScene.#COLOURS[material], roughness: material === "steel" ? 0.45 : 0.32, metalness: 0.6});
            const [roughness, clearcoat, clearcoatRoughness] = {Satin: [0.42, 0.5, 0.25], Matte: [0.85, 0, 0]}[this.#finish.finish] ?? [0.32, 1, 0.05];
            return new THREE.MeshPhysicalMaterial({color: colour, roughness, clearcoat, clearcoatRoughness, envMapIntensity: 0.8});
      }

      #mesh(group, geometry, material, [x, y, z] = [0, 0, 0]) {
            const mesh = new this.#THREE.Mesh(geometry, material);
            mesh.position.set(x, y, z);
            group.add(mesh);
            return mesh;
      }

      /**
       * A hollow tube with rounded corners, from its middle: across x deep, length long, standing up along y.
       * mitre = the ends are cut at 45 degrees, longest on its +x side (the outside of the frame)
       */
      #tube(across, deep, wall, length, {isMitred = false} = {}) {
            const THREE = this.#THREE, thick = Math.max(0.8, Math.min(wall || 2, across / 2 - 0.5, deep / 2 - 0.5)), round = Math.min(thick * 1.6, across / 4, deep / 4);
            const outline = (Path, w, d, r) => {
                  const path = new Path(), x = w / 2, y = d / 2;
                  path.moveTo(-x + r, -y);
                  path.lineTo(x - r, -y);
                  path.quadraticCurveTo(x, -y, x, -y + r);
                  path.lineTo(x, y - r);
                  path.quadraticCurveTo(x, y, x - r, y);
                  path.lineTo(-x + r, y);
                  path.quadraticCurveTo(-x, y, -x, y - r);
                  path.lineTo(-x, -y + r);
                  path.quadraticCurveTo(-x, -y, -x + r, -y);
                  return path;
            };
            const shape = outline(THREE.Shape, across, deep, round);
            shape.holes.push(outline(THREE.Path, across - 2 * thick, deep - 2 * thick, Math.max(0.1, round - thick)));
            const geometry = new THREE.ExtrudeGeometry(shape, {depth: length, bevelEnabled: false, curveSegments: 3}), points = geometry.attributes.position, half = length / 2;
            for(let i = 0; i < points.count; i++) {
                  const x = points.getX(i), end = points.getZ(i) > half ? 1 : -1, short = isMitred ? across / 2 - x : 0;
                  points.setXYZ(i, x, end * (half - short), -points.getY(i));
            }
            geometry.computeVertexNormals();
            return geometry;
      }

      #addPosts(apart, has) {
            const THREE = this.#THREE, {posts, spec} = this.#model, {width, depth, wall, cap} = spec.posts, material = this.#metal(this.#finish.posts, spec.posts.isAluminium ? "aluminium" : "steel");
            posts.forEach(({x0, x1, z0, z1, top, bottom, length}) => {
                  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, isTurned = Math.abs(x1 - x0 - width) > 0.01;
                  const turned = (mesh) => {
                        if(isTurned) mesh.rotation.y = Math.PI / 2;
                        return mesh;
                  };
                  if(has("posts")) turned(this.#mesh(this.#built, this.#tube(width, depth, wall, length), material, [x, (top + bottom) / 2, z]));
                  if(has("caps")) {
                        const capMaterial = cap === "plastic" ? new THREE.MeshStandardMaterial({color: BillboardScene.#COLOURS.plastic, roughness: 0.55}) : this.#metal(this.#finish.posts);
                        //a gal cap goes over the outside of the post; a welded one is a flat plate with its edge ground off
                        const over = cap === "gal" ? 3 : 0, [high, bevel] = {plastic: [8, 5], gal: [8, 5]}[cap] ?? [3.5, 2];
                        turned(this.#mesh(this.#built, BillboardShapes.cap(THREE, width + over, depth + over, high, bevel), capMaterial, [x, top + apart * 0.35, z]));
                  }
                  this.#addPlate(x, z, isTurned, apart, has);
                  this.#addFooting(x, z, has);
            });
      }

      #addPlate(x, z, isTurned, apart, has) {
            const {baseplate: {isOn, width, length, thickness, holes, holeDiameter}, footing} = this.#model.spec, THREE = this.#THREE;
            if(!isOn) return;
            const group = new THREE.Group(), bottom = footing.isOn ? -footing.depth : 0;
            group.position.set(x, bottom, z);
            if(isTurned) group.rotation.y = Math.PI / 2;
            this.#built.add(group);
            const places = BillboardScene.holePlaces(this.#model.spec.baseplate);
            if(has("plates")) {
                  const shape = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => new THREE.Vector2(u * width / 2, v * length / 2)));
                  places.forEach(([u, v]) => shape.holes.push(new THREE.Path().absarc(u, v, Math.max(0.5, holeDiameter / 2), 0, Math.PI * 2)));
                  this.#mesh(group, new THREE.ExtrudeGeometry(shape, {depth: thickness, bevelEnabled: false, curveSegments: 12}).rotateX(-Math.PI / 2), this.#metal(this.#finish.posts), [0, -apart * (footing.isOn ? 0 : 0.1), 0]);
            }
            if(footing.isOn) return;
            //on top of the ground it's bolted down, so there's something under it to bolt to
            if(has("footings")) this.#mesh(group, new THREE.BoxGeometry(width + 260, 120, length + 260), this.#concrete(1), [0, -60.5, 0]);
            if(has("screws")) this.#addFixings(group, BillboardShapes.boltHead(THREE, holeDiameter), places.map(([u, v]) => ({at: [u, thickness + apart * 0.2, -v], out: [0, 1, 0]})));
      }

      /** where a baseplate's holes go, from its middle: at the corners, then evenly round between them */
      static holePlaces({width, length, holes, holeDiameter}) {
            const inset = Math.max(holeDiameter * 1.2, 15), w = width - 2 * inset, l = length - 2 * inset;
            if(!(holes > 0 && w > 0 && l > 0)) return [];
            if(holes === 1) return [[0, 0]];
            if(holes === 2) return [[-w / 2, 0], [w / 2, 0]];
            const round = 2 * (w + l);
            const at = (share) => {
                  const far = share * round;
                  if(far <= w) return [-w / 2 + far, -l / 2];
                  if(far <= w + l) return [w / 2, -l / 2 + far - w];
                  if(far <= 2 * w + l) return [w / 2 - (far - w - l), l / 2];
                  return [-w / 2, l / 2 - (far - 2 * w - l)];
            };
            const corners = [0, w / round, (w + l) / round, (2 * w + l) / round];
            if(holes < 4) return Array.from({length: holes}, (_, i) => at(i / holes));
            //the rest shared out along the four edges
            const extra = Array.from({length: 4}, (_, i) => Math.floor((holes - 4 + 3 - i) / 4)), ends = [...corners, 1];
            return corners.flatMap((from, i) => Array.from({length: extra[i] + 1}, (_, j) => at(from + (ends[i + 1] - from) * j / (extra[i] + 1))));
      }

      #concrete(opacity) {
            const THREE = this.#THREE, material = new THREE.MeshStandardMaterial({color: BillboardScene.#COLOURS.concrete, roughness: 1, envMapIntensity: 0.4, transparent: opacity < 1, opacity, depthWrite: opacity === 1});
            material.onBeforeCompile = (shader) => {
                  shader.vertexShader = "varying vec3 lump;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n lump = position;");
                  shader.fragmentShader = "varying vec3 lump;" + BillboardScene.#NOISE + shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n vec2 flat2 = vec2(lump.x + lump.z * 0.7, lump.y + lump.z * 0.4); diffuseColor.rgb *= 0.78 + 0.3 * noise(flat2 / 26.0) + 0.16 * noise(flat2 / 5.0);");
            };
            return material;
      }

      #addFooting(x, z, has) {
            const {footing: {isOn, depth, diameter, hasCage}} = this.#model.spec, THREE = this.#THREE, radius = diameter / 2;
            if(!isOn) return;
            if(has("footings")) {
                  const mesh = this.#mesh(this.#built, new THREE.CylinderGeometry(radius, radius, depth, 48), this.#concrete(this.#view.concrete), [x, -depth / 2 - 1, z]);
                  mesh.renderOrder = 3;
            }
            if(!hasCage || !has("cage")) return;
            const steel = new THREE.MeshStandardMaterial({color: "#8a5a3c", roughness: 0.8, metalness: 0.3}), out = radius - Math.min(40, radius * 0.3), high = depth - 100;
            for(let i = 0; i < 6; i++) {
                  const turn = i * Math.PI / 3;
                  this.#mesh(this.#built, new THREE.CylinderGeometry(6, 6, high, 8), steel, [x + Math.cos(turn) * out, -depth / 2, z + Math.sin(turn) * out]);
            }
            const rings = Math.max(2, Math.round(high / 200) + 1);
            for(let i = 0; i < rings; i++) this.#mesh(this.#built, new THREE.TorusGeometry(out, 4, 6, 40).rotateX(Math.PI / 2), steel, [x, -depth / 2 - high / 2 + high * i / (rings - 1), z]);
      }

      #addFrame(group, side, apart) {
            const {width: t, depth, wall, isAluminium} = this.#model.spec.frame, material = this.#metal(this.#finish.frame, isAluminium ? "aluminium" : "steel"), middleX = side.frame.width / 2, middleY = side.bottom + side.frame.height / 2;
            side.tubes.forEach(({kind, x0, x1, y0, y1, runsUp, isMitred, length}) => {
                  const x = (x0 + x1) / 2, y = (y0 + y1) / 2, mesh = this.#mesh(group, this.#tube(t, depth, wall, length, {isMitred}), material, [x, y, -depth / 2]);
                  //its own up is along the tube, and +x the outside of a mitre
                  if(!runsUp) mesh.rotation.z = y > middleY ? Math.PI / 2 : -Math.PI / 2;
                  else if(x < middleX) mesh.rotation.y = Math.PI;
                  if(kind === "rail") mesh.position.y += Math.sign(y - middleY) * apart * 0.3;
                  else if(kind === "end") mesh.position.x += Math.sign(x - middleX) * apart * (this.#model.isBetweenPosts ? 0 : 0.3);
                  if(apart && !this.#model.isBetweenPosts) mesh.position.z += apart * 0.5;
            });
      }

      /** one drawing of a screw or bolt, put in many places: [{at: [x, y, z], out: the way its head faces}] */
      #addFixings(group, geometry, places) {
            const THREE = this.#THREE;
            if(!places.length) return geometry.dispose();
            const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({vertexColors: true, metalness: 0.7, roughness: 0.3}), places.length), place = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
            places.forEach(({at, out}, i) => {
                  place.position.set(...at);
                  place.quaternion.setFromUnitVectors(up, new THREE.Vector3(...out));
                  place.updateMatrix();
                  mesh.setMatrixAt(i, place.matrix);
            });
            group.add(mesh);
      }

      /** the tek screws that hold the frame to the posts */
      #addScrews(group, side, apart) {
            const {isBetweenPosts, spec: {frame}} = this.#model, {screws} = side, out = isBetweenPosts ? apart * 0.25 : apart * 0.8;
            //in front of the posts they're driven through the front of the tube and hold its back wall, or the sheet couldn't lie flat
            const inside = !isBetweenPosts && side.front && !apart ? -(side.depth - (frame.wall || 2)) : 0;
            this.#addFixings(group, BillboardShapes.hexScrew(this.#THREE), screws.map(({x, y, z, way: [wayX, wayZ]}) => ({at: [x - wayX * out, y, z + inside - wayZ * out], out: [-wayX, 0, -wayZ]})));
      }

      /** the phillips screws through a face's sheets, half the frame's depth into it */
      #addSignScrews(group, side, face, out) {
            const way = face.isBack ? -1 : 1, deep = this.#model.spec.frame.isOn ? side.depth / 2 : 20;
            this.#addFixings(group, BillboardShapes.phillipsScrew(this.#THREE, face.z1 - face.z0 + deep), face.screws.map(({x, y}) => ({at: [x, y, (face.isBack ? face.z0 : face.z1) + out * 1.35], out: [0, 0, way]})));
      }

      /** the artwork (or plain white) for a whole face, as a texture. The picture is fitted without stretching it */
      #faceTexture(side, face) {
            const name = side.name + (face.isBack ? " back" : " front"), art = this.#artwork.get(name) ?? (face.isBack ? this.#artwork.get(side.name + " front") : null);
            if(face.isBlank || !art?.image) return null;
            const kept = this.#textures.get(name), shape = roundNumber(face.width / face.height, 3);
            if(kept?.image === art.image && kept.shape === shape) return kept.map;
            kept?.map.dispose();
            const {image} = art, long = 2048, scale = long / Math.max(face.width, face.height), canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
            canvas.width = Math.max(8, Math.round(face.width * scale));
            canvas.height = Math.max(8, Math.round(face.height * scale));
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const fit = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight), w = image.naturalWidth * fit, h = image.naturalHeight * fit;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
            const map = new this.#THREE.CanvasTexture(canvas);
            map.colorSpace = this.#THREE.SRGBColorSpace;
            map.anisotropy = this.#renderer.capabilities.getMaxAnisotropy();
            map.isKept = true;
            this.#textures.set(name, {image, shape, map});
            return map;
      }

      #addFace(group, side, face, apart) {
            const THREE = this.#THREE, isBanner = this.#model.spec.sign.type === "banner", map = this.#faceTexture(side, face);
            const thick = face.z1 - face.z0, out = (face.isBack ? -1 : 1) * apart * (this.#model.isBetweenPosts ? 0.9 : 1.5);
            const front = new THREE.MeshPhysicalMaterial({color: map ? "#ffffff" : face.isBlank ? "#e9ebec" : "#f6f7f7", map, roughness: isBanner ? 0.7 : 0.35, clearcoat: isBanner || face.isBlank ? 0 : 0.5, clearcoatRoughness: 0.12, envMapIntensity: 0.55});
            const other = new THREE.MeshStandardMaterial({color: BillboardScene.#COLOURS.back, roughness: 0.5});
            BillboardModel.sheetPieces(face).forEach((piece, i, pieces) => {
                  const gap = pieces.length > 1 ? 1.2 : 0, w = piece.width - gap, h = piece.height - gap, geometry = new THREE.BoxGeometry(w, h, thick), uv = geometry.attributes.uv, points = geometry.attributes.position;
                  //each sheet shows its own part of the picture; on the back it's the right way round from behind
                  for(let j = 0; j < uv.count; j++) {
                        const x = piece.x + piece.width / 2 + points.getX(j), y = piece.y + piece.height / 2 + points.getY(j);
                        uv.setXY(j, face.isBack ? 1 - x / face.width : x / face.width, y / face.height);
                  }
                  const shown = face.isBack ? 5 : 4, materials = Array.from({length: 6}, (_, k) => k === shown ? front : other);
                  this.#mesh(group, geometry, materials, [face.x + piece.x + piece.width / 2, face.y + piece.y + piece.height / 2, (face.z0 + face.z1) / 2 + out]);
            });
            if(!this.#view.hidden.has("screws")) this.#addSignScrews(group, side, face, out);
            if(!isBanner) return;
            //the sailtrack round a banner
            const track = new THREE.MeshStandardMaterial({color: "#26282b", roughness: 0.5, metalness: 0.4}), size = 14, z = (face.isBack ? face.z0 : face.z1) + out;
            [[face.width, size, face.x + face.width / 2, face.y + size / 2], [face.width, size, face.x + face.width / 2, face.y + face.height - size / 2], [size, face.height, face.x + size / 2, face.y + face.height / 2], [size, face.height, face.x + face.width - size / 2, face.y + face.height / 2]]
                  .forEach(([w, h, x, y]) => this.#mesh(group, new THREE.BoxGeometry(w, h, 9), track, [x, y, z]));
      }

      // ----- measures -----

      get #showsFootingMeasures() {
            const {footing, posts} = this.#model?.spec ?? {};
            return !!footing?.isOn && posts.isOn && (this.#view.hidden.has("grass") || this.#view.grass <= 0.85);
      }

      #addMeasures() {
            const THREE = this.#THREE, model = this.#model, {overall, sides: [a, b], spec} = model, size = Math.max(overall.width, overall.depth, model.top), isApart = this.#view.explode > 0, {textSize} = this.#view;
            const f = (value) => roundNumber(value, 1) + " mm", v = (x, y, z) => new THREE.Vector3(x, y, z), out = (size * 0.045 + 60) * textSize ** 0.5;
            const add = (from, to, direction, value, rows = 1) => svg3dViewerAddDraftDimension({
                  THREE, group: this.#measures, a: from, b: to, offsetDir: direction, offset: out * rows, extOver: size * 0.01, arrowSize: size * 0.016, labelText: f(value), labelPx: 18, labelScale: 3, worldTextSize: size * 0.11 * textSize,
                  labelBgColor: "#ffffff", labelTextColor: "#16181b", labelBorderColor: "#5c6470", color: 0x2b3036
            });
            const front = overall.z1 + (isApart ? 60 : 0), left = overall.x0, face = a.front ?? {x: 0, width: a.frame.width, height: a.frame.height, y: a.bottom};
            //a corner sign's overall width is only a sheet's thickness more than its front
            const isSheetMore = !!b && Math.abs(face.width - overall.width) < 10;
            add(v(left, model.top, front), v(overall.x1, model.top, front), v(0, 1, 0), isSheetMore ? face.width : overall.width);
            add(v(left, 0, front), v(left, model.top, front), v(-1, 0, 0), model.top, 2.3);
            if(Math.abs(face.height - model.top) > 1) add(v(left, face.y, front), v(left, model.top, front), v(-1, 0, 0), face.height);
            if(model.isBetweenPosts && !isSheetMore && Math.abs(face.width - overall.width) > 1) {
                  const [x] = BillboardModel.toWhole(a, face.x, 0);
                  add(v(x, face.y, front), v(x + face.width, face.y, front), v(0, -1, 0), face.width);
            }
            if(b) {
                  const {width} = b.front ?? b.frame, from = b.z - (b.front?.x ?? 0);
                  add(v(overall.x1, model.top, from), v(overall.x1, model.top, from - width), v(0, 1, 0), width);
            }
            //not when solid grass hides what they measure
            if(!this.#showsFootingMeasures) return;
            const {depth, diameter} = spec.footing, last = model.posts[1] ?? model.posts[0], x = (last.x0 + last.x1) / 2, z = (last.z0 + last.z1) / 2;
            add(v(x + diameter / 2, -depth, z), v(x + diameter / 2, 0, z), v(1, 0, 0), depth);
            add(v(x - diameter / 2, -depth, z), v(x + diameter / 2, -depth, z), v(0, -1, 0), diameter);
      }

      // ----- camera -----

      #resize() {
            if(!this.#renderer) return;
            const width = this.#holder.clientWidth, height = this.#holder.clientHeight;
            if(!(width > 0 && height > 0)) return;//the 2D drawing is showing instead
            this.#renderer.setSize(width, height, false);
            this.#camera.aspect = width / height;
            this.#camera.updateProjectionMatrix();
            if(this.#model && !this.#hasLooked && this.#bounds) this.lookFrom("front");
            this.#requestDraw();
      }

      /** @param {"front"|"rear"|"straight"|"side"|"above"|"footings"|"apart"} view */
      lookFrom(view) {
            if(!this.#renderer || !this.#bounds) return;
            this.#camera.position.copy(this.#controls.target).add(new this.#THREE.Vector3(...BillboardScene.#LOOKS[view]));
            this.fit({isFootings: view === "footings"});
      }

      /** fits the whole sign and its measures from the way it's being looked at; or just what's in the ground */
      fit({isFootings = false} = {}) {
            if(!this.#renderer || !this.#model) return;
            const THREE = this.#THREE, bounds = new THREE.Box3().setFromObject(this.#built).expandByObject(this.#measures);
            if(bounds.isEmpty()) return;
            if(this.#person.visible && !isFootings) bounds.expandByObject(this.#person);
            if(isFootings) {
                  const deep = this.#model.spec.footing.isOn ? this.#model.spec.footing.depth : 150;
                  bounds.max.y = deep * 0.45;
                  bounds.min.y = -deep * 1.15;
            }
            this.#hasLooked = this.#holder.clientWidth > 0;
            const centre = bounds.getCenter(new THREE.Vector3()), half = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5);
            const direction = this.#camera.position.clone().sub(this.#controls.target).normalize();
            const right = new THREE.Vector3(0, 1, 0).cross(direction).normalize(), up = direction.clone().cross(right);
            const tanY = Math.tan(this.#camera.fov * Math.PI / 360), tanX = tanY * this.#camera.aspect;
            let distance = 0;
            for(let i = 0; i < 8; i++) {
                  const corner = new THREE.Vector3(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z);
                  distance = Math.max(distance, corner.dot(direction) + Math.max(Math.abs(corner.dot(right)) / tanX, Math.abs(corner.dot(up)) / tanY));
            }
            this.#fitDistance = distance * BillboardScene.#ENTRANCE_MARGIN;
            this.#controls.target.copy(centre);
            this.#camera.position.copy(centre).addScaledVector(direction, this.#fitDistance);
            this.#onCameraMove();
      }

      #distance() {return this.#camera.position.distanceTo(this.#controls.target);}

      #onCameraMove() {
            this.#requestDraw();
            const {position} = this.#camera, {target} = this.#controls, distance = this.#distance();
            if(this.#isGroundSolid) {
                  const under = BillboardScene.#LOWEST - position.y;
                  if(under > 0) {
                        position.y += under;
                        target.y += under;
                  }
                  this.#controls.maxPolarAngle = Math.acos(Math.max(-1, Math.min(1, (BillboardScene.#LOWEST - target.y) / distance)));
            } else this.#controls.maxPolarAngle = Math.PI;
            this.#camera.lookAt(target);
            if(this.#bounds) {
                  //as far out as it can be, so parts a millimetre apart don't show through each other, but never cutting into anything in view
                  const {center, radius} = this.#bounds, toCentre = this.#camera.position.distanceTo(center), tan = Math.tan(this.#camera.fov * Math.PI / 360);
                  this.#camera.near = Math.max(1, distance / 100, this.#clearance() / Math.hypot(1, tan, tan * this.#camera.aspect) * 0.98);
                  this.#camera.far = Math.max(this.#camera.near * 2, toCentre + Math.max(radius * 24, 90000));
            }
            this.#camera.updateProjectionMatrix();
            this.#isMoving = true;
            clearTimeout(this.#settleTimer);
            this.#settleTimer = setTimeout(() => {
                  this.#isMoving = false;
                  if(this.isReady && !this.#isPicturing) this.#setSharpness(this.#sharpness);
            }, 220);
            this.#events.onMove();
      }

      /** from under solid grass there's only the back of the lawn to see, so the camera stays above it */
      get #isGroundSolid() {return this.#ground.visible && this.#view.grass > 0.5;}

      /** how far the camera is from the nearest thing drawn: the sign, the lawn, the person or a tree */
      #clearance() {
            const {position} = this.#camera, away = [this.#box.distanceToPoint(position)];
            if(this.#ground.visible) away.push(Math.abs(position.y) - 150);//the grass is up to this tall
            if(this.#person.visible) away.push(position.distanceTo(this.#person.position) - 1900);
            if(this.#trees.visible) this.#trees.userData.spots.forEach(([x, z, scale]) => away.push(Math.hypot(Math.max(0, Math.hypot(position.x - x, position.z - z) - 2700 * scale), Math.max(0, position.y - 7000 * scale))));
            return Math.max(0, Math.min(...away));
      }

      zoomBy(factor) {
            if(!this.isReady || !(factor > 0)) return;
            this.#zoomPick = null;
            this.#zoomAt(factor, 0, 0);
            this.#zoomPick = null;
      }

      #onWheel(event) {
            event.preventDefault();
            if(!this.isReady || this.#isPicturing) return;
            const delta = event.deltaMode ? event.deltaY * 100 : event.deltaY, rect = this.#canvas.getBoundingClientRect();
            this.#zoomAt(Math.exp(-delta * BillboardScene.#ZOOM.perDelta), (event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
      }

      /**
       * The same as the lightbox viewer's: towards what's under the mouse (x, y from -1 to 1) by a share of the distance to it, and never less than a share of
       * the whole sign's, so it carries on through a surface at the same pace. Off the sign it goes by the sign's distance, not the lawn's or a tree's:
       * near the horizon the lawn is 200 m away, and one notch flew past the sign. It doesn't go into solid ground
       */
      #zoomAt(factor, x, y) {
            const THREE = this.#THREE, least = BillboardScene.#ZOOM.least * (this.#fitDistance || 1000), camera = this.#camera, target = this.#controls.target, now = performance.now(), ray = new THREE.Raycaster();
            camera.updateMatrixWorld();
            ray.setFromCamera(new THREE.Vector2(x, y), camera);
            let pick = this.#zoomPick;
            if(!pick || now - pick.time > 250 || Math.hypot(pick.x - x, pick.y - y) > 0.01 || !(pick.distance > 0)) {
                  const hit = ray.intersectObject(this.#built, true).find(({object, point}) => !object.material.transparent && !(this.#isGroundSolid && point.y < 0)), forward = camera.getWorldDirection(new THREE.Vector3());
                  pick = {x, y, distance: hit?.distance ?? this.#distance() / Math.max(0.1, ray.ray.direction.dot(forward))};
            }
            const move = Math.max(least, pick.distance) * (1 - 1 / factor), turning = Math.max(Math.min(least, 60), this.#distance() / factor);
            this.#zoomPick = {...pick, time: now, distance: pick.distance - move};
            const forward = target.clone().sub(camera.position).normalize();
            camera.position.addScaledVector(ray.ray.direction, move);
            if(this.#isGroundSolid) camera.position.y = Math.max(BillboardScene.#LOWEST, camera.position.y);
            target.copy(camera.position).addScaledVector(forward, turning);
            this.#onCameraMove();
      }

      // ----- pictures for the PDF -----

      /**
       * @param {{title: string, note: string, view: object, look: string, width?: number, height?: number}[]} pictures
       * @returns {Promise<object[]|null>} each with its url (JPEG), or null if the scene was closed
       */
      async takePictures(pictures) {
            if(!this.isReady || this.#isPicturing) return null;
            this.#isPicturing = true;
            const before = {view: this.#view, position: this.#camera.position.clone(), target: this.#controls.target.clone(), fitDistance: this.#fitDistance, ratio: this.#renderer.getPixelRatio()}, taken = [];
            try {
                  this.#renderer.setPixelRatio(1);
                  for(const {title, note, view, look, width = 2400, height = 1500} of pictures) {
                        this.#view = {...before.view, ...view, hidden: new Set(view.hidden ?? [])};
                        this.#renderer.setSize(width, height, false);
                        this.#camera.aspect = width / height;
                        this.#camera.updateProjectionMatrix();
                        this.#rebuild();
                        this.lookFrom(look);
                        await this.#renderer.compileAsync(this.#scene, this.#camera);
                        if(this.#isClosed) return null;
                        this.#render();
                        taken.push({title, note, width, height, url: this.#canvas.toDataURL("image/jpeg", 0.9)});
                  }
                  return taken;
            } finally {
                  this.#isPicturing = false;
                  if(this.#isClosed) this.#free();
                  else {
                        this.#view = before.view;
                        this.#renderer.setPixelRatio(before.ratio);
                        this.#hasLooked = true;
                        this.#resize();
                        this.#rebuild();
                        this.#fitDistance = before.fitDistance;
                        this.#controls.target.copy(before.target);
                        this.#camera.position.copy(before.position);
                        this.#onCameraMove();
                  }
            }
      }
}
