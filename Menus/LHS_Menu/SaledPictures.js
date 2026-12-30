/**
 * Our own drawing of each type of SA-LED product, for the SA-LED menu's cards: their website refuses to show its photos on other sites. What the product's name says is drawn too: how many LEDs
 * and which colour, volts and amps, a connector's ways, an extrusion's finish. SaledPictures.of(product) = its SVG code; types go by category and name (#KINDS, the first that fits).
 */
class SaledPictures {
      static #LIGHTS = [
            [/rgb/i, ["#ff4d4d", "#3ddc6b", "#4d8dff"]], [/\bcct\b/i, ["#ffb45c", "#fff3dc", "#cfe4ff"]], [/deep pink|rose/i, ["#ff2e93"]], [/light pink/i, ["#ffa8cf"]], [/pink/i, ["#ff6fb5"]], [/light yellow/i, ["#ffe98a"]],
            [/yellow/i, ["#ffd21f"]], [/orange/i, ["#ff8a1f"]], [/\bred\b(?! *&)/i, ["#ff3535"]], [/green/i, ["#2fd05f"]], [/cyan|ice blue/i, ["#27d8e6"]], [/blue/i, ["#3b78ff"]], [/purple/i, ["#a04dff"]],
            [/2[2-9]00K/i, ["#ffb45c"]], [/3000K|warm/i, ["#ffc97f"]], [/4000K/i, ["#ffe6bf"]], [/5000K/i, ["#fff6e6"]], [/10000K/i, ["#bcd6ff"]]
      ];
      static #WHITE = ["#e6f0ff"];

      static #KINDS = [
            [/wire stripper|chisel|iec 3 pin|battery/i, "fitting"], [/router bit.*collet/i, "collet"], [/router bit.*holder/i, "collet"], [/router bit/i, "bit"],
            [/machine/i, "machine"], [/soldering/i, "soldering"], [/shrink/i, "shrink"], [/glue|3m tape|tape &/i, "glue"],
            [/wago/i, "wago"], [/led wire >/i, "wire"], [/controller|repeater/i, "controller"], [/power supplies/i, "supply"],
            [/sheet/i, "sheet"], [/flat roll|coil rolls|steel rolls/i, "coil"], [/bracket|connector|end cap|accessories|power supply/i, "fitting"], [/extrusion/i, "extrusion"],
            [/neon/i, "neon"], [/strip/i, "strip"], [/led module/i, "module"], [/bulb/i, "bulb"], [/lighting/i, "tube"]
      ];

      /** @param {object} product one of the catalogue's */
      static of(product) {
            const words = [product.category, product.sub, product.name, product.option].filter(Boolean).join(" ");
            const kind = SaledPictures.#KINDS.find(([pattern]) => pattern.test(words))?.[1] ?? "fitting";
            const own = [product.name, product.option].filter(Boolean).join(" ");
            const light = SaledPictures.#LIGHTS.find(([pattern]) => pattern.test(own))?.[1] ?? SaledPictures.#WHITE;
            return `<svg viewBox="0 0 200 118" aria-hidden="true">${SaledPictures.#draw[kind]({product, words, own, light: (i) => light[i % light.length]})}</svg>`;
      }

      static #times(count, draw) {return Array.from({length: count}, (_, i) => draw(i)).join("");}

      /** something that shines: a soft halo and a bright middle */
      static #lamp(x, y, r, colour) {return `<circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="${colour}" opacity=".3"/><circle cx="${x}" cy="${y}" r="${r}" fill="${colour}" stroke="#8b949e" stroke-width=".8"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.35}" fill="#fff" opacity=".9"/>`;}

      static #wires(y, from, to) {return `<path d="M${from} ${y - 3}H${to}" stroke="#d8342f" stroke-width="3.4" fill="none"/><path d="M${from} ${y + 3}H${to}" stroke="#fff" stroke-width="3.4" fill="none"/><path d="M${from} ${y + 5}H${to}" stroke="#a9b1ba" stroke-width=".7"/>`;}

      static #label(x, y, words, size = 11, colour = "#30363d") {return words ? `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${colour}">${String(words).replace(/[<&]/g, "")}</text>` : "";}

      static #metalOf(words) {return /black/i.test(words) && !/mill|white/i.test(words) ? ["#3a3d42", "#22252a", "#55595f"] : /white/i.test(words) && !/mill/i.test(words) ? ["#fbfbfc", "#d3d8de", "#fff"] : ["#c5ccd4", "#98a2ad", "#e2e7ec"];}

      static #draw = {
            module: ({own, light}) => {
                  const count = Math.min(6, Number(own.match(/(\d)\s*LED/i)?.[1]) || 1), wide = 26 + count * 20, left = 100 - wide / 2;
                  return SaledPictures.#wires(59, 6, 194) + `<rect x="${left}" y="38" width="${wide}" height="42" rx="7" fill="#f7f8fa" stroke="#98a2ad" stroke-width="1.4"/><path d="M${left + 5} 75H${left + wide - 5}" stroke="#cfd5dc" stroke-width="3"/>`
                        + SaledPictures.#times(count, i => SaledPictures.#lamp(left + 23 + i * 20, 58, 7.5, light(i)));
            },
            strip: ({words, light}) => {
                  const isCob = /cob/i.test(words), isZigzag = /zigzag/i.test(words), at = (i) => [82 + i * 13.5, 88 + (isZigzag ? (i % 2 ? 3 : -3) : 0)];
                  return `<circle cx="58" cy="56" r="42" fill="#f7f8fa" stroke="#98a2ad" stroke-width="1.4"/>` + [36, 30, 24].map((r, i) => `<circle cx="58" cy="56" r="${r}" fill="none" stroke="${light(i)}" stroke-width="3.4"/><circle cx="58" cy="56" r="${r - 2.6}" fill="none" stroke="#aab3bd" stroke-width=".8"/>`).join("")
                        + `<circle cx="58" cy="56" r="13" fill="#d9dee4" stroke="#98a2ad"/><path d="M58 98H194V78H92" fill="#fff" stroke="#98a2ad" stroke-width="1.2"/>`
                        + (isCob ? `<path d="M68 88H190" stroke="${light(0)}" stroke-width="13" opacity=".35"/>` + SaledPictures.#times(9, i => `<path d="M${68 + i * 13.6} 88h13.6" stroke="${light(i)}" stroke-width="6"/>`)
                              : SaledPictures.#times(9, i => `<rect x="${at(i)[0] - 7}" y="${at(i)[1] - 6}" width="12" height="12" rx="3" fill="${light(i)}" opacity=".45"/><rect x="${at(i)[0] - 4}" y="${at(i)[1] - 3}" width="6" height="6" rx="1" fill="${light(i)}" stroke="#7d8792" stroke-width=".7"/>`));
            },
            neon: ({light}) => {
                  const path = "M14 92C40 92 44 24 72 24S98 92 126 92S152 34 188 34";
                  return `<path d="${path}" stroke="${light(0)}" stroke-width="27" opacity=".25" fill="none" stroke-linecap="round"/><path d="${path}" stroke="#aeb7c1" stroke-width="15" fill="none" stroke-linecap="round"/><path d="${path}" stroke="${light(1)}" stroke-width="12.5" fill="none" stroke-linecap="round"/><path d="${path}" stroke="#fff" stroke-width="3.5" opacity=".75" fill="none" stroke-linecap="round" transform="translate(-1 -2)"/>`;
            },
            supply: ({product, own}) => {
                  const volts = own.match(/\d+(?:\.\d+)?V\b/i)?.[0] ?? (product.volts ? product.volts + "V" : ""), amps = own.match(/\d+(?:\.\d+)?A\b/i)?.[0] ?? (product.amps ? product.amps + "A" : "");
                  return `<path d="M4 59H42" stroke="#2b2f35" stroke-width="7"/>` + SaledPictures.#wires(59, 158, 196) + `<path d="M36 34H164V84H36Z" fill="#b9c1ca" stroke="#79838e" stroke-width="1.4"/><path d="M36 34l7-9H171l-7 9Z" fill="#dde2e8" stroke="#79838e" stroke-width="1.2"/><path d="M164 34l7-9V75l-7 9Z" fill="#98a2ad" stroke="#79838e" stroke-width="1.2"/><rect x="50" y="42" width="100" height="34" rx="2" fill="#fff"/>`
                        + SaledPictures.#label(100, 57, [volts, amps].filter(Boolean).join(" · ") || "LED driver", 14) + `<path d="M62 67H138" stroke="#c5ccd4" stroke-width="2.5"/>`;
            },
            controller: ({light}) => `<rect x="26" y="30" width="86" height="58" rx="6" fill="#f7f8fa" stroke="#98a2ad" stroke-width="1.4"/><circle cx="69" cy="59" r="18" fill="#dfe4ea" stroke="#98a2ad"/><path d="M69 59V44" stroke="#30363d" stroke-width="3" stroke-linecap="round"/><rect x="136" y="16" width="36" height="86" rx="8" fill="#30353c"/><circle cx="154" cy="38" r="11" fill="#e8ecf0"/><circle cx="154" cy="38" r="6" fill="${light(0)}"/>`
                  + SaledPictures.#times(6, i => `<circle cx="${147 + i % 2 * 14}" cy="${62 + Math.floor(i / 2) * 13}" r="4" fill="#7d8792"/>`),
            wire: () => `<path d="M118 74C150 74 150 98 192 98" stroke="#d8342f" stroke-width="5" fill="none"/><path d="M118 80C146 80 146 104 192 104" stroke="#fff" stroke-width="5" fill="none"/><rect x="62" y="28" width="56" height="62" fill="#d8342f"/>`
                  + SaledPictures.#times(6, i => `<path d="M62 ${33 + i * 10.4}H118" stroke="#fff" stroke-width="4.6"/>`) + [54, 118].map(x => `<rect x="${x}" y="14" width="9" height="90" rx="3" fill="#aab3bd" stroke="#79838e"/>`).join(""),
            wago: ({words}) => {
                  const ways = Math.min(10, Number(words.match(/(\d+)\s*wago/i)?.[1]) || 2), pitch = ways > 5 ? 15 : 22, left = 100 - ways * pitch / 2;
                  return `<rect x="${left - 4}" y="34" width="${ways * pitch + 8}" height="62" rx="5" fill="#eef4f8" fill-opacity=".9" stroke="#8b98a5" stroke-width="1.5"/><path d="M${left} 82H${left + ways * pitch}" stroke="#b7bfc8" stroke-width="7"/>`
                        + SaledPictures.#times(ways, i => `<rect x="${left + i * pitch + 2}" y="22" width="${pitch - 4}" height="40" rx="3" fill="#f58220" stroke="#c4610c"/><circle cx="${left + (i + 0.5) * pitch}" cy="82" r="${pitch * 0.27}" fill="#4a5058"/>`);
            },
            bit: ({words}) => {
                  const isV = /v-groove|engrav/i.test(words);
                  return `<g transform="rotate(-24 100 59)"><rect x="16" y="50" width="92" height="18" rx="2" fill="#c5ccd4" stroke="#79838e" stroke-width="1.2"/><path d="M18 54H106" stroke="#fff" stroke-width="3"/>` + (isV ? `<path d="M108 50H142L166 59L142 68H108Z" fill="#aab3bd" stroke="#79838e" stroke-width="1.2"/><path d="M116 66L160 59" stroke="#5f6974" stroke-width="2"/>`
                        : `<path d="M108 51H182V67H108Z" fill="#aab3bd" stroke="#79838e" stroke-width="1.2"/>` + SaledPictures.#times(4, i => `<path d="M${112 + i * 17} 67C${120 + i * 17} 64 ${120 + i * 17} 54 ${128 + i * 17} 51" stroke="#4f5964" stroke-width="4.5" fill="none"/>`)) + "</g>";
            },
            collet: () => `<path d="M58 32H142L132 100H68Z" fill="#c5ccd4" stroke="#79838e" stroke-width="1.4"/><rect x="54" y="24" width="92" height="13" rx="3" fill="#aab3bd" stroke="#79838e" stroke-width="1.4"/><ellipse cx="100" cy="24" rx="46" ry="9" fill="#e2e7ec" stroke="#79838e" stroke-width="1.4"/><ellipse cx="100" cy="24" rx="16" ry="4" fill="#3b424a"/>`
                  + [[76, 80], [92, 93], [108, 107], [124, 120]].map(([from, to]) => `<path d="M${from} 42L${to} 100" stroke="#5f6974" stroke-width="2.2"/>`).join(""),
            extrusion: ({own}) => {
                  const [face, dark, lit] = SaledPictures.#metalOf(own);
                  return `<g stroke="#6b7580" stroke-width="1.1" stroke-linejoin="round"><path d="M34 44L144 12H186L76 44Z" fill="${lit}"/><path d="M76 44L186 12V22L86 52V98L76 98Z" fill="${dark}"/><path d="M34 44H76V54H44V88H76V98H34Z" fill="${face}"/><path d="M44 54H76L44 64Z" fill="${dark}"/><path d="M76 88L186 56V66L76 98Z" fill="${face}"/><path d="M58 88V72H64V88Z" fill="${face}"/></g>`;
            },
            coil: ({own}) => {
                  const [face, dark, lit] = SaledPictures.#metalOf(own);
                  return `<path d="M84 100H192V84" stroke="#6b7580" fill="none"/><path d="M84 100L108 86H196L172 100Z" fill="${lit}" stroke="#6b7580"/><circle cx="96" cy="50" r="42" fill="${dark}" stroke="#6b7580"/><path d="M84 16L96 8A42 42 0 0 1 96 92L84 100Z" fill="${dark}"/><circle cx="84" cy="58" r="42" fill="${face}" stroke="#6b7580" stroke-width="1.2"/>`
                        + [37, 32, 27, 22].map(r => `<circle cx="84" cy="58" r="${r}" fill="none" stroke="#6b7580" stroke-width=".9"/>`).join("") + `<circle cx="84" cy="58" r="16" fill="#e9ecef" stroke="#6b7580"/>`;
            },
            sheet: ({own}) => {
                  const fill = /pvc|white|opal/i.test(own) ? "#fff" : "#dbe9f3";
                  return SaledPictures.#times(4, i => `<path d="M24 ${88 - i * 9}L78 ${54 - i * 9}H180L126 ${88 - i * 9}Z" fill="${fill}" stroke="#8b98a5" stroke-width="1.2"/><path d="M24 ${88 - i * 9}v5H126L180 ${59 - i * 9}v-5" fill="#c5ccd4" stroke="#8b98a5"/>`);
            },
            machine: () => `<rect x="24" y="64" width="150" height="36" rx="4" fill="#dfe4ea" stroke="#79838e" stroke-width="1.4"/><path d="M34 100v8M164 100v8" stroke="#4a5058" stroke-width="7"/><rect x="24" y="22" width="46" height="42" rx="4" fill="#30353c"/><rect x="30" y="28" width="34" height="22" rx="2" fill="#5aa9e6"/><path d="M96 22H156V34H96Z" fill="#aab3bd" stroke="#79838e"/><path d="M118 34H136V52L127 60L118 52Z" fill="#d8342f"/><path d="M84 64C96 48 104 78 118 64S140 50 158 64" stroke="#79838e" stroke-width="4" fill="none"/>`,
            soldering: () => `<rect x="20" y="44" width="76" height="54" rx="6" fill="#30353c"/><rect x="30" y="52" width="34" height="16" rx="2" fill="#7fe3a0"/><circle cx="80" cy="60" r="7" fill="#c5ccd4"/><path d="M96 84C120 100 116 60 134 62" stroke="#22252a" stroke-width="4" fill="none"/><g transform="rotate(-38 150 48)"><rect x="126" y="42" width="34" height="13" rx="5" fill="#d8342f"/><path d="M160 45H184L192 48.5L184 52H160Z" fill="#c5ccd4" stroke="#79838e"/></g>`,
            shrink: () => ["#22252a", "#d8342f", "#f7f8fa", "#3b78ff"].map((colour, i) => `<rect x="22" y="${18 + i * 22}" width="150" height="14" rx="7" fill="${colour}" stroke="#79838e"/><ellipse cx="172" cy="${25 + i * 22}" rx="4.5" ry="7" fill="#4a5058" stroke="#79838e"/>`).join(""),
            glue: ({words}) => /tape(?!.*glue$)/i.test(words) && !/glue_|adhesive/i.test(words)
                  ? `<path d="M100 98H188V88H120" fill="#d8342f" stroke="#a82420"/><circle cx="84" cy="56" r="44" fill="#d8342f" stroke="#a82420"/><circle cx="84" cy="56" r="30" fill="#f1e6cf" stroke="#b9a77f"/><circle cx="84" cy="56" r="22" fill="#e9ecef" stroke="#b9a77f"/>`
                  : `<path d="M88 34H112L124 50V102H76V50Z" fill="#f7f8fa" stroke="#79838e" stroke-width="1.4"/><path d="M96 10H104L108 34H92Z" fill="#d8342f"/><rect x="76" y="62" width="48" height="24" fill="#3b78ff"/>`,
            fitting: ({own}) => /bracket/i.test(own) ? `<path d="M56 16H82V74H144V100H56Z" fill="#c5ccd4" stroke="#79838e" stroke-width="1.4"/>` + [[69, 30], [69, 54], [90, 87], [126, 87]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#5f6974"/>`).join("")
                  : `<rect x="66" y="36" width="68" height="46" rx="8" fill="#f7f8fa" stroke="#79838e" stroke-width="1.5"/><path d="M66 50H134M66 68H134" stroke="#c5ccd4" stroke-width="2"/><rect x="80" y="26" width="40" height="12" rx="3" fill="#aab3bd" stroke="#79838e"/>` + SaledPictures.#wires(59, 134, 194) + `<rect x="24" y="50" width="42" height="18" rx="2" fill="#e2e7ec" stroke="#79838e"/><path d="M28 55H62M28 63H62" stroke="#d99a2b" stroke-width="3"/>`,
            bulb: ({light}) => SaledPictures.#lamp(100, 46, 27, light(0)) + `<path d="M86 70H114L111 88H89Z" fill="#f7f8fa" stroke="#79838e"/><path d="M90 88H110V100L104 108H96L90 100Z" fill="#aab3bd" stroke="#79838e"/><path d="M90 93H110M90 98H110" stroke="#5f6974"/>`,
            tube: ({light}) => `<rect x="14" y="38" width="172" height="44" rx="22" fill="${light(0)}" opacity=".35"/><rect x="28" y="49" width="144" height="22" rx="4" fill="${light(0)}" stroke="#98a2ad"/><path d="M30 54H170" stroke="#fff" stroke-width="4"/>` + [18, 170].map(x => `<rect x="${x}" y="47" width="12" height="26" rx="3" fill="#aab3bd" stroke="#79838e"/>`).join("")
      };
}
