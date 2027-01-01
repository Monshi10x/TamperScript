class MenuStateSerializer {
      static SCHEMA_VERSION = 1;
      static MAX_STATE_BYTES = 1024 * 1024 * 2;
      static STORAGE_PREFIX = "CB_STATE_V1:";

      static canonicalizeAssetText(text) {
            if(typeof text !== "string") return "";
            return text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim();
      }

      static hashString(value) {
            const input = String(value ?? "");
            let hash = 0x811c9dc5;
            for(let i = 0; i < input.length; i++) {
                  hash ^= input.charCodeAt(i);
                  hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
            }
            return (hash >>> 0).toString(16).padStart(8, "0");
      }

      static encodeUtf8Base64(value) {
            const bytes = new TextEncoder().encode(String(value ?? ""));
            let binary = "";
            for(let i = 0; i < bytes.length; i++) {
                  binary += String.fromCharCode(bytes[i]);
            }
            return btoa(binary);
      }

      static decodeUtf8Base64(value) {
            const binary = atob(String(value ?? ""));
            const bytes = new Uint8Array(binary.length);
            for(let i = 0; i < binary.length; i++) {
                  bytes[i] = binary.charCodeAt(i);
            }
            return new TextDecoder().decode(bytes);
      }

      static createEnvelope(options = {}) {
            const {
                  menuType,
                  payload = {},
                  assets = {},
                  schemaVersion = MenuStateSerializer.SCHEMA_VERSION,
                  scriptVersion = (typeof GM_info !== "undefined" && GM_info?.script?.version) ? GM_info.script.version : "unknown",
                  createdAt = new Date().toISOString(),
                  updatedAt = new Date().toISOString()
            } = options;

            const envelope = {
                  schemaVersion,
                  menuType,
                  createdAt,
                  updatedAt,
                  scriptVersion,
                  payload,
                  assets
            };

            const integritySource = JSON.stringify({schemaVersion, menuType, payload, assets});
            envelope.integrity = {
                  algorithm: "fnv1a32",
                  checksum: MenuStateSerializer.hashString(integritySource)
            };

            return envelope;
      }

      static verifyEnvelopeIntegrity(envelope) {
            if(!envelope || !envelope.integrity) return {valid: false, reason: "missingIntegrity"};
            const integritySource = JSON.stringify({
                  schemaVersion: envelope.schemaVersion,
                  menuType: envelope.menuType,
                  payload: envelope.payload,
                  assets: envelope.assets
            });
            const checksum = MenuStateSerializer.hashString(integritySource);
            if(checksum !== envelope.integrity.checksum) {
                  return {valid: false, reason: "checksumMismatch"};
            }
            return {valid: true};
      }

      static registerAsset(assetStore, options = {}) {
            const {
                  type = "unknown",
                  mime = "text/plain",
                  encoding = "utf8",
                  data = "",
                  sourceUrl = null,
                  fallbackData = null
            } = options;

            if(!assetStore || typeof assetStore !== "object") throw new Error("assetStore must be an object");

            const normalizedData = mime.includes("svg") || mime.startsWith("text/")
                  ? MenuStateSerializer.canonicalizeAssetText(data)
                  : String(data ?? "");

            const assetId = "asset-" + MenuStateSerializer.hashString([type, mime, encoding, normalizedData].join("|"));
            if(!assetStore[assetId]) {
                  assetStore[assetId] = {
                        type,
                        mime,
                        encoding,
                        data: normalizedData,
                        sourceUrl,
                        fallbackData
                  };
            }
            return assetId;
      }

      static chunkBase64(base64Content, options = {}) {
            const {chunkSize = 3500} = options;
            const chunks = [];
            const totalChunks = Math.max(1, Math.ceil(base64Content.length / chunkSize));
            for(let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
                  const start = chunkIndex * chunkSize;
                  const end = start + chunkSize;
                  chunks.push({
                        chunkIndex,
                        totalChunks,
                        body: base64Content.slice(start, end)
                  });
            }
            return chunks;
      }

      static serializeForStorage(envelope, options = {}) {
            const serializedJson = JSON.stringify(envelope);
            const totalBytes = new TextEncoder().encode(serializedJson).length;
            if(totalBytes > MenuStateSerializer.MAX_STATE_BYTES) {
                  throw new Error("Serialized payload exceeds maximum configured size.");
            }

            const encoded = MenuStateSerializer.encodeUtf8Base64(serializedJson);
            const checksum = MenuStateSerializer.hashString(encoded);
            const chunks = MenuStateSerializer.chunkBase64(encoded, options);

            return {
                  manifest: {
                        schemaVersion: envelope.schemaVersion,
                        menuType: envelope.menuType,
                        totalChunks: chunks.length,
                        totalBytes,
                        checksum,
                        createdAt: envelope.createdAt,
                        updatedAt: envelope.updatedAt
                  },
                  chunks
            };
      }

      static reassembleChunks(manifest, chunks = []) {
            if(!manifest || !Array.isArray(chunks)) {
                  throw new Error("manifest and chunks are required for reassembly");
            }

            const ordered = chunks
                  .slice()
                  .sort((a, b) => a.chunkIndex - b.chunkIndex)
                  .map((chunk) => chunk.body)
                  .join("");

            const checksum = MenuStateSerializer.hashString(ordered);
            if(checksum !== manifest.checksum) {
                  throw new Error("Chunk checksum mismatch");
            }

            const jsonString = MenuStateSerializer.decodeUtf8Base64(ordered);
            return JSON.parse(jsonString);
      }

      static captureUiState(rootElement) {
            return MenuStateSerializer.captureUiStateAsync(rootElement);
      }

      static async captureUiStateAsync(rootElement) {
            if(!rootElement) return [];
            const fields = rootElement.querySelectorAll("input, select, textarea");
            const state = [];
            for(let i = 0; i < fields.length; i++) {
                  const field = fields[i];
                  if(field.getAttribute("data-serialization-skip") === "true") continue;
                  const key = field.id || field.name || field.getAttribute("data-serialization-key");
                  const domPath = MenuStateSerializer.getElementPath(field, rootElement);
                  if(!key && !domPath) continue;
                  let value = field.value;
                  let files = null;
                  if(field.type === "checkbox" || field.type === "radio") {
                        value = field.checked;
                  } else if(field.type === "file") {
                        value = "";
                        files = await MenuStateSerializer.captureFileInputState(field);
                  }
                  const itemState = {
                        key,
                        domPath,
                        tag: field.tagName,
                        type: field.type || null,
                        value
                  };
                  if(files) itemState.files = files;
                  if(CalculatedField.of(field)?.isManual) itemState.manual = true;
                  state.push(itemState);
            }
            return state;
      }

      static async captureFileInputState(field) {
            if(!field?.files || field.files.length === 0) return [];
            const files = [];
            for(let i = 0; i < field.files.length; i++) {
                  const file = field.files[i];
                  files.push({
                        name: file.name,
                        type: file.type || "",
                        size: file.size,
                        lastModified: file.lastModified || Date.now(),
                        dataUrl: await MenuStateSerializer.readFileAsDataUrl(file)
                  });
            }
            return files;
      }

      static readFileAsDataUrl(file) {
            return new Promise((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(reader.result);
                  reader.onerror = () => reject(reader.error);
                  reader.readAsDataURL(file);
            });
      }

      static dataUrlToFile(fileState) {
            const dataUrl = String(fileState?.dataUrl || "");
            const parts = dataUrl.split(",");
            const header = parts[0] || "";
            const base64 = parts.slice(1).join(",");
            const mimeMatch = header.match(/data:([^;]*)/);
            const mime = fileState?.type || mimeMatch?.[1] || "application/octet-stream";
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for(let i = 0; i < binary.length; i++) {
                  bytes[i] = binary.charCodeAt(i);
            }
            return new File([bytes], fileState?.name || "restored-file", {
                  type: mime,
                  lastModified: fileState?.lastModified || Date.now()
            });
      }

      /** element -> the path it's saved under, for menus that rearrange their fields after building them */
      static #keptPaths = new WeakMap();
      static #rootsWithKeptPaths = new WeakSet();

      /** Call before moving a menu's fields about: they (and anything added inside their boxes later) go on being saved, and restored from older states, under the paths they have now */
      static keepPaths(rootElement) {
            const paths = [...rootElement.querySelectorAll("div, input, select, textarea")].map(element => [element, MenuStateSerializer.getElementPath(element, rootElement)]);
            paths.forEach(([element, path]) => MenuStateSerializer.#keptPaths.set(element, path));
            MenuStateSerializer.#rootsWithKeptPaths.add(rootElement);
      }

      static getElementPath(element, rootElement) {
            if(!element || !rootElement || !rootElement.contains(element)) return null;
            const steps = [];
            let current = element;
            while(current && current !== rootElement) {
                  const keptPath = MenuStateSerializer.#keptPaths.get(current);
                  if(keptPath) {
                        steps.push(keptPath);
                        break;
                  }
                  const parent = current.parentElement;
                  if(!parent) break;
                  const siblings = parent.children;
                  let index = 1;
                  let count = 0;
                  for(let i = 0; i < siblings.length; i++) {
                        if(siblings[i].tagName === current.tagName) {
                              count++;
                              if(siblings[i] === current) index = count;
                        }
                  }
                  steps.push(current.tagName.toLowerCase() + `:nth-of-type(${index})`);
                  current = parent;
            }
            steps.reverse();
            return steps.join(" > ");
      }

      static applyUiState(rootElement, state = []) {
            if(!rootElement || !Array.isArray(state)) return;
            const hasKeptPaths = MenuStateSerializer.#rootsWithKeptPaths.has(rootElement);
            for(let i = 0; i < state.length; i++) {
                  const item = state[i];
                  let field = null;
                  if(item.domPath && hasKeptPaths) {
                        //looked up each time: restoring a field can rebuild others
                        field = [...rootElement.querySelectorAll("input, select, textarea")].find(candidate => MenuStateSerializer.getElementPath(candidate, rootElement) === item.domPath) ?? null;
                  } else if(item.domPath) {
                        try {
                              field = rootElement.querySelector(item.domPath);
                        } catch(e) {
                              field = null;
                        }
                  }
                  if(!field && item.key) {
                        const selector = `[id="${CSS.escape(item.key)}"],[name="${CSS.escape(item.key)}"],[data-serialization-key="${CSS.escape(item.key)}"]`;
                        const matches = rootElement.querySelectorAll(selector);
                        //many fields share a name, so without its path only a name of its own will do
                        if(!hasKeptPaths || matches.length === 1) field = matches[0] ?? null;
                  }
                  if(!field) continue;
                  if(item.manual) CalculatedField.of(field)?.setManual();
                  if(field.type === "checkbox" || field.type === "radio") {
                        field.checked = !!item.value;
                  } else if(field.type === "file") {
                        MenuStateSerializer.applyFileInputState(field, item.files || []);
                  } else {
                        field.value = item.value;
                  }
                  field.dispatchEvent(new Event("change", {bubbles: true}));
            }
      }

      static applyFileInputState(field, files = []) {
            field.value = "";
            if(!Array.isArray(files) || files.length === 0 || typeof DataTransfer === "undefined") return;
            const transfer = new DataTransfer();
            for(let i = 0; i < files.length; i++) {
                  if(!files[i]?.dataUrl) continue;
                  transfer.items.add(MenuStateSerializer.dataUrlToFile(files[i]));
            }
            field.files = transfer.files;
      }

      static serializeEnvelopeToStorageText(envelope, options = {}) {
            const packed = MenuStateSerializer.serializeForStorage(envelope, options);
            return MenuStateSerializer.STORAGE_PREFIX + JSON.stringify(packed);
      }

      /** The saved state is at the end of the text: what's before it is for people to read */
      static parseEnvelopeFromStorageText(text) {
            const start = typeof text === "string" ? text.indexOf(MenuStateSerializer.STORAGE_PREFIX) : -1;
            if(start < 0) return null;
            const packedJson = text.slice(start + MenuStateSerializer.STORAGE_PREFIX.length);
            const packed = JSON.parse(packedJson);
            return MenuStateSerializer.reassembleChunks(packed.manifest, packed.chunks);
      }
}
