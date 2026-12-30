/**
 * What makes a sign look real in the 3D viewers: the lights, the paint finishes, what glossy parts reflect, and the shadows. Used by the Lightbox viewer (ModalLightbox3D) and the
 * SVG cutfile's (ModalSVG3DViewer), so change the look of both here. THREE is passed in, because three.js is only fetched when a viewer is opened.
 */
class Studio3D {
      static FINISHES = ["Gloss", "Satin", "Matte"];
      static BACKGROUND = "#17181b";

      /** gives back the memory of everything in a group, and empties it */
      static dispose(group) {
            group.traverse(child => {
                  child.geometry?.dispose();
                  child.material?.map?.dispose();
                  child.material?.dispose();
            });
            group.clear();
      }

      /** @returns {number} how far back from the middle of a box the camera sees all of it, looking from a direction (a unit vector) */
      static fitDistance(THREE, camera, direction, bounds) {
            const half = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5), right = new THREE.Vector3(0, 1, 0).cross(direction).normalize(), up = direction.clone().cross(right);
            const tanY = Math.tan(camera.fov * Math.PI / 360), tanX = tanY * camera.aspect;
            let distance = 0;
            for(let i = 0; i < 8; i++) {
                  const corner = new THREE.Vector3(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z);
                  distance = Math.max(distance, corner.dot(direction) + Math.max(Math.abs(corner.dot(right)) / tanX, Math.abs(corner.dot(up)) / tanY));
            }
            return distance * 1.04;
      }

      // ----- light -----

      /** @returns {{key: object, back: object}} the two that can cast shadows. The one on the camera moves with it, so insides are never black */
      static addLights(THREE, scene, camera) {
            scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9099, 1.2), camera);
            const key = new THREE.DirectionalLight(0xffffff, 1.3), back = new THREE.DirectionalLight(0xffffff, 1.3), head = new THREE.DirectionalLight(0xffffff, 0.8);
            key.position.set(0.5, 1, 0.8);
            back.position.set(-0.7, 0.3, -1);
            head.position.set(0, 0, 1);
            camera.add(head);
            scene.add(key, back, key.target, back.target);
            return {key, back};
      }

      /** Fits the shadows of some lights to what's drawn. @param {{center: object, radius: number}} bounds a sphere round it */
      static fitShadows(lights, {center, radius}) {
            const size = lights.length > 1 ? 3072 : 4096;
            lights.forEach(light => {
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
      }

      // ----- materials: give them to reflective() -----

      /** @param {string} finish one of FINISHES */
      static paint(THREE, colour, finish) {
            const roughness = {Gloss: 0.3, Satin: 0.4, Matte: 0.85}[finish] ?? 0.3;
            //satin is halfway: it reflects, softly
            const [clearcoat, clearcoatRoughness] = {Satin: [0.6, 0.18], Matte: [0, 0]}[finish] ?? [1, 0.05];
            //a near-white paint is toned down, or the lights bleach it and no highlight or join can show on it
            const color = new THREE.Color(colour), brightest = Math.max(color.r, color.g, color.b);
            if(brightest > 0.5) color.multiplyScalar((0.5 + (brightest - 0.5) * 0.24) / brightest);
            return new THREE.MeshPhysicalMaterial({color, roughness, clearcoat, clearcoatRoughness, envMapIntensity: 0.9, side: THREE.DoubleSide});
      }

      /** bare metal */
      static metal(THREE) {return new THREE.MeshStandardMaterial({color: "#c3c8ce", roughness: 0.24, metalness: 0.55, side: THREE.DoubleSide});}

      /**
       * A reflection map is normally treated as infinitely far away, so a flat sheet reflects one flat tone. This finds where each
       * reflection really hits the workshop's walls, so its lights and screens run across the sheet and slide as the view turns.
       * @param {number} half from the middle of the sign to the room's walls, in the scene's units: three quarters of the sign's longest side, plus 1200 mm
       */
      static reflective(THREE, material, half) {
            material.onBeforeCompile = (shader) => {
                  shader.uniforms.roomHalf = {value: half};
                  const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment, line = "reflectVec = inverseTransformDirection( reflectVec, viewMatrix );";
                  if(!chunk.includes(line)) return;//another version of three.js: the plain map still works
                  shader.fragmentShader = "uniform float roomHalf;\n" + shader.fragmentShader.replace("#include <envmap_physical_pars_fragment>", chunk.replace(line, line + `
                        vec3 spot = clamp( cameraPosition + inverseTransformDirection( - vViewPosition, viewMatrix ) * length( vViewPosition ), - roomHalf * 0.95, roomHalf * 0.95 );
                        vec3 ray = reflectVec + vec3( 0.00001 );
                        vec3 toWalls = ( sign( ray ) * roomHalf - spot ) / ray;
                        reflectVec = normalize( spot + ray * min( min( toWalls.x, toWalls.y ), toWalls.z ) );`));
            };
            return material;
      }

      // ----- what's reflected -----

      /**
       * What the glossy parts reflect, as a cubemap: a sign shop's office, with job boards on TVs, computer screens, a few people and a
       * polished floor that mirrors it all, so there's something to reflect looking down as well as up. It's never seen itself. Drawn as if
       * from the middle of the room; reflective() corrects it for where on the sign you're looking
       */
      static makeReflections(THREE, renderer) {
            const scene = new THREE.Scene(), room = new THREE.Group();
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

            const screens = [Studio3D.#drawScreen(THREE, true), Studio3D.#drawScreen(THREE, false)].map(map => new THREE.MeshBasicMaterial({map, color: new THREE.Color("#ffffff").multiplyScalar(3.2)}));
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
            const generator = new THREE.PMREMGenerator(renderer);
            const cube = new THREE.WebGLCubeRenderTarget(512, {type: THREE.HalfFloatType});
            new THREE.CubeCamera(0.1, 100, cube).update(renderer, scene);
            const target = generator.fromCubemap(cube.texture);
            generator.dispose();
            cube.dispose();
            Studio3D.dispose(scene);
            return target;
      }

      /** what's on a screen in the reflected room: a job board, or artwork open in a drawing program */
      static #drawScreen(THREE, isJobBoard) {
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
            const map = new THREE.CanvasTexture(canvas);
            map.colorSpace = THREE.SRGBColorSpace;
            return map;
      }
}
