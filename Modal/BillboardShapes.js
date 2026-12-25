/**
 * The shapes BillboardScene draws that aren't tube or sheet: screws, bevelled caps, a person for scale and low-poly trees.
 * Each is one geometry with its colours in it, so any number of them is one draw. 1 unit = 1 mm.
 */
class BillboardShapes {
      /**
       * several shapes as one geometry with vertex colours
       * @param {{geometry: object, colour: string|((height: number) => object), isFlat?: boolean}[]} parts colour: "#rrggbb", or a colour for each triangle from the height of its middle. isFlat = hard edges between the triangles
       */
      static #merge(THREE, parts) {
            const ready = parts.map(({geometry, colour, isFlat = false}) => {
                  const shape = geometry.index ? geometry.toNonIndexed() : geometry;
                  if(isFlat) shape.computeVertexNormals();
                  return {shape, colour, count: shape.attributes.position.count, isCopy: shape !== geometry, geometry};
            });
            const total = ready.reduce((sum, {count}) => sum + count, 0), points = new Float32Array(total * 3), normals = new Float32Array(total * 3), colours = new Float32Array(total * 3);
            let at = 0;
            ready.forEach(({shape, colour, count, isCopy, geometry}) => {
                  const own = shape.attributes.position.array, fixed = typeof colour === "string" ? new THREE.Color(colour) : null;
                  points.set(own, at * 3);
                  normals.set(shape.attributes.normal.array, at * 3);
                  for(let i = 0; i < count; i += 3) {
                        const {r, g, b} = fixed ?? colour((own[i * 3 + 1] + own[i * 3 + 4] + own[i * 3 + 7]) / 3);
                        colours.set([r, g, b, r, g, b, r, g, b], (at + i) * 3);
                  }
                  at += count;
                  shape.dispose();
                  if(isCopy) geometry.dispose();
            });
            const merged = new THREE.BufferGeometry();
            [["position", points], ["normal", normals], ["color", colours]].forEach(([name, values]) => merged.setAttribute(name, new THREE.BufferAttribute(values, 3)));
            return merged;
      }

      // ----- screws: their head's underside is at y = 0, and they go in towards -y -----

      /** a hex-flange tek screw driven with a 5/16" socket: 7.94 mm across the flats, on a 11 mm flange, 5.5 mm thread with a drill point */
      static hexScrew(THREE, length = 45) {
            const zinc = "#d5d9de", corner = 7.94 / 2 / Math.cos(Math.PI / 6);
            return BillboardShapes.#merge(THREE, [
                  {geometry: new THREE.CylinderGeometry(4.9, 5.5, 1.1, 28).translate(0, 0.55, 0), colour: zinc},
                  {geometry: new THREE.CylinderGeometry(corner, corner, 3.8, 6).translate(0, 3, 0), colour: zinc, isFlat: true},
                  //the hex's top corners are rounded off, and its middle is dished
                  {geometry: new THREE.CylinderGeometry(corner * 0.84, corner, 0.6, 6).translate(0, 5.2, 0), colour: zinc, isFlat: true},
                  {geometry: new THREE.CylinderGeometry(2.3, 2.3, 0.1, 18).translate(0, 5.5, 0), colour: "#8f969e"},
                  ...BillboardShapes.#thread(THREE, 5.5, length, 6, zinc)
            ]);
      }

      /** a pan-head phillips screw: 8 mm head with a cross in it */
      static phillipsScrew(THREE, length) {
            const steel = "#dfe3e7", dark = "#24272b", profile = [[0, 2.3], [2, 2.3], [3.1, 1.8], [3.8, 0.9], [4, 0]].map(([x, y]) => new THREE.Vector2(x, y));
            return BillboardShapes.#merge(THREE, [
                  {geometry: new THREE.LatheGeometry(profile.reverse(), 20), colour: steel},
                  ...[[3.9, 0.9], [0.9, 3.9]].map(([x, z]) => ({geometry: new THREE.BoxGeometry(x, 0.7, z).translate(0, 1.98, 0), colour: dark})),
                  ...BillboardShapes.#thread(THREE, 4.2, length, 4, steel)
            ]);
      }

      static #thread(THREE, width, length, point, colour) {
            const straight = Math.max(2, length - point), ridges = Math.min(24, Math.floor(straight / 1.8));
            return [
                  {geometry: new THREE.CylinderGeometry(width * 0.4, width * 0.4, straight, 10, 1, true).translate(0, -straight / 2, 0), colour},
                  ...Array.from({length: ridges}, (_, i) => ({geometry: new THREE.CylinderGeometry(width * 0.4, width / 2, 0.8, 10, 1, true).rotateZ(0.12).translate(0, -(i + 0.6) * straight / ridges, 0), colour})),
                  {geometry: new THREE.ConeGeometry(width * 0.4, point, 10).rotateX(Math.PI).translate(0, -straight - point / 2, 0), colour}
            ];
      }

      /** a hex bolt head with its washer, for a baseplate's hole */
      static boltHead(THREE, hole) {
            const zinc = "#d5d9de";
            return BillboardShapes.#merge(THREE, [
                  {geometry: new THREE.CylinderGeometry(hole, hole, 2.5, 24).translate(0, 1.25, 0), colour: zinc},
                  {geometry: new THREE.CylinderGeometry(hole * 0.8, hole * 0.8, hole * 0.6, 6).translate(0, 2.5 + hole * 0.3, 0), colour: zinc, isFlat: true},
                  {geometry: new THREE.CylinderGeometry(hole * 0.68, hole * 0.8, hole * 0.1, 6).translate(0, 2.5 + hole * 0.65, 0), colour: zinc, isFlat: true}
            ]);
      }

      /** a post's cap: straight sides, then a bevel all round the top. Its underside is at y = 0 */
      static cap(THREE, width, depth, height, bevel) {
            const ring = (inset, y) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => [x * (width / 2 - inset), y, z * (depth / 2 - inset)]);
            const rings = [ring(0, 0), ring(0, height - bevel), ring(bevel, height)], points = [];
            const face = (a, b, c, d) => points.push(...a, ...b, ...c, ...a, ...c, ...d);
            rings.slice(1).forEach((upper, k) => upper.forEach((corner, i) => face(rings[k][i], rings[k][(i + 1) % 4], upper[(i + 1) % 4], corner)));
            face(...rings[2]);
            face(...[...rings[0]].reverse());
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
            geometry.computeVertexNormals();
            return geometry;
      }

      // ----- surroundings -----

      /** someone from the workshop, 1750 mm tall in a hard hat, facing +z with their feet at y = 0 */
      static person(THREE) {
            const skin = "#b98563", shirt = "#f26a1b", band = "#e6ecd2", trousers = "#1f2b45", boots = "#4a3526", hat = "#f3f4f4", v = (x, y, z) => new THREE.Vector3(x, y, z), up = v(0, 1, 0);
            /** a tapered limb between two places */
            const limb = (from, to, fromRadius, toRadius, colour) => {
                  const way = to.clone().sub(from), geometry = new THREE.CylinderGeometry(toRadius, fromRadius, way.length(), 12);
                  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.clone().normalize()));
                  return {geometry: geometry.translate(...from.clone().add(to).multiplyScalar(0.5).toArray()), colour};
            };
            const ball = (at, radius, colour, [x, y, z] = [1, 1, 1]) => ({geometry: new THREE.SphereGeometry(radius, 14, 10).scale(x, y, z).translate(...at), colour});
            const body = (profile, colour, thin = 0.62) => ({geometry: new THREE.LatheGeometry(profile.map(([radius, y]) => new THREE.Vector2(radius, y)), 18).scale(1, 1, thin), colour});
            return BillboardShapes.#merge(THREE, [
                  ...[-1, 1].flatMap(side => [
                        ball([side * 100, 45, 62], 60, boots, [0.85, 0.85, 2]),
                        limb(v(side * 98, 30, 0), v(side * 98, 180, 0), 54, 56, boots),
                        limb(v(side * 98, 150, 0), v(side * 94, 480, 8), 62, 66, trousers),
                        ball([side * 94, 480, 8], 66, trousers),
                        limb(v(side * 94, 480, 8), v(side * 84, 880, 0), 66, 88, trousers),
                        ball([side * 192, 1385, 0], 66, shirt),
                        limb(v(side * 192, 1385, 0), v(side * 240, 1200, -8), 60, 52, shirt),
                        limb(v(side * 238, 1206, -8), v(side * 254, 1105, 0), 42, 38, skin),
                        ball([side * 254, 1105, 0], 38, skin),
                        limb(v(side * 254, 1105, 0), v(side * 258, 885, 60), 38, 28, skin),
                        ball([side * 258, 840, 72], 42, skin, [0.65, 1.25, 0.9])
                  ]),
                  body([[0, 800], [120, 806], [172, 860], [166, 940], [160, 985]], trousers, 0.68),
                  body([[163, 965], [160, 1060], [176, 1200], [196, 1330], [186, 1410], [120, 1462], [60, 1480], [0, 1482]], shirt),
                  //the reflective bands on a hi-vis shirt
                  body([[169, 1085], [174, 1135]], band, 0.64),
                  body([[185, 1215], [192, 1265]], band, 0.64),
                  limb(v(0, 1450, 0), v(0, 1560, 12), 56, 52, skin),
                  ball([0, 1615, 18], 92, skin, [0.84, 1.18, 1]),
                  ball([0, 1606, 112], 15, "#a87552", [0.8, 1.4, 1]),
                  ...[-1, 1].map(side => ball([side * 30, 1628, 101], 9, "#22201e")),
                  {geometry: new THREE.BoxGeometry(44, 6, 8).translate(0, 1566, 100), colour: "#7d4c39"},
                  {geometry: new THREE.SphereGeometry(112, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.92, 0.88, 1.12).translate(0, 1652, 12), colour: hat},
                  {geometry: new THREE.CylinderGeometry(122, 126, 10, 24).scale(0.92, 1, 1.22).translate(0, 1652, 24), colour: hat}
            ]);
      }

      /** a low-poly gum tree about 5.5 m tall: a trunk and rough clumps of leaves, lighter towards the top. which = a different one for each number */
      static tree(THREE, which = 0) {
            let seed = 101 + which * 7919;
            const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, trunk = new THREE.Color("#7b6a58"), low = new THREE.Color("#22371a"), high = new THREE.Color("#5f7f36");
            const clump = ([x, y, z], radius) => {
                  const geometry = new THREE.IcosahedronGeometry(radius, 1), points = geometry.attributes.position, moved = new Map();
                  for(let i = 0; i < points.count; i++) {
                        //triangles share their corners, so a corner moves the same way in each
                        const key = [points.getX(i), points.getY(i), points.getZ(i)].map(value => Math.round(value)).join();
                        if(!moved.has(key)) moved.set(key, 0.8 + random() * 0.36);
                        const scale = moved.get(key);
                        points.setXYZ(i, x + points.getX(i) * scale, y + points.getY(i) * scale * 0.82, z + points.getZ(i) * scale);
                  }
                  return {geometry, isFlat: true, colour: (height) => low.clone().lerp(high, Math.min(1, Math.max(0, (height - 2000) / 3300) * 0.8 + random() * 0.25))};
            };
            const lean = (random() - 0.5) * 300;
            return BillboardShapes.#merge(THREE, [
                  {geometry: new THREE.CylinderGeometry(85, 165, 2900, 6).translate(0, 1450, 0), colour: () => trunk, isFlat: true},
                  clump([lean, 3350, 0], 1450), clump([900 + lean, 2850, 350], 950), clump([-850, 2950, -300], 1000), clump([150, 4400, 100], 1050)
            ]);
      }
}
