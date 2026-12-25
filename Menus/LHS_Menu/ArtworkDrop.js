/**
 * Drop zones for the customer's artwork, one for each printed face of a sign. Takes pictures, and PDF or Illustrator files a page at a time.
 * Several files dropped together fill the faces in order, starting with the one they're dropped on. Only for the 3D view.
 * Pictures are shrunk, because they're saved with the menu in a part's notes. Styles: .bb-art* in Styles_Sales.css.
 */
class ArtworkDrop {
    static #PICTURE = {longest: 1100, most: 140000};
    static TYPES_TEXT = "JPG, PNG, WebP, GIF, SVG, PDF or AI";
    static #ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/bmp,image/avif,application/pdf,.pdf,.ai";
    static #PDF_JS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";

    element = document.createElement("div");
    /** face -> picture, a data URL. A face is named like "A front" */
    pictures = new Map();
    #zones = document.createElement("div");
    #hint = document.createElement("small");
    #onChange;
    #faces = [];
    #shown = null;
    #isReading = false;

    /** @param {(face: string, url: string|null) => void} onChange */
    constructor(onChange) {
        this.#onChange = onChange;
        this.element.className = "bb-art";
        this.#zones.className = "bb-pictures";
        this.#hint.className = "lb-note";
        this.element.append(this.#zones, this.#hint);
    }

    /** @param {{name: string, label: string, sameAs?: string}[]} faces sameAs = the face whose picture it shows until it has its own */
    setFaces(faces) {
        this.#faces = faces;
        this.#draw();
    }

    set(face, url) {
        if(url) this.pictures.set(face, url);
        else this.pictures.delete(face);
        this.#onChange(face, url);
        this.#draw();
    }

    static hasFiles(event) {return [...(event.dataTransfer?.types ?? [])].includes("Files");}

    /** Files dropped anywhere in box go to the faces without artwork, and are never opened by the browser in place of the quote. */
    static catchDrops(box, getArtwork) {
        box.addEventListener("dragover", (e) => {
            if(!ArtworkDrop.hasFiles(e)) return;
            e.preventDefault();
            const artwork = getArtwork(), isWanted = !!artwork?.isOpen;
            e.dataTransfer.dropEffect = isWanted ? "copy" : "none";
            if(isWanted) artwork.element.classList.add("bb-dragging");
        });
        box.addEventListener("dragleave", (e) => {if(!box.contains(e.relatedTarget)) getArtwork()?.element.classList.remove("bb-dragging");});
        box.addEventListener("drop", (e) => {
            if(!ArtworkDrop.hasFiles(e)) return;
            e.preventDefault();
            const artwork = getArtwork();
            artwork?.element.classList.remove("bb-dragging");
            if(artwork?.isOpen) artwork.addFiles(e.dataTransfer.files);
        });
    }

    /** whether this sign has anywhere for artwork */
    get isOpen() {return this.#faces.length > 0 && !this.element.hidden;}

    #draw() {
        const key = JSON.stringify([this.#isReading, this.#faces.map(({name, label, sameAs}) => [name, label, sameAs, this.pictures.get(name)?.length, this.pictures.get(sameAs)?.length])]);
        if(key === this.#shown) return;
        this.#shown = key;
        this.#zones.replaceChildren(...this.#faces.map(face => this.#zone(face)));
        const count = this.#faces.length;
        this.#hint.textContent = this.#isReading ? "Reading the artwork..." : ArtworkDrop.TYPES_TEXT + "." + (count > 1 ? " Drop up to " + count + " files at once, or a PDF with a page for each side." : "") + " Shown on the 3D sign only.";
    }

    #zone({name, label, sameAs}) {
        const own = this.pictures.get(name), url = own ?? this.pictures.get(sameAs), holder = document.createElement("div"), button = document.createElement("button");
        holder.className = "bb-picture";
        button.type = "button";
        button.className = "bb-picturebtn";
        button.classList.toggle("bb-filled", !!url);
        button.title = "Drop artwork here, or click to choose a file (" + ArtworkDrop.TYPES_TEXT + ")";
        button.innerHTML = (url ? "" : MenuCard.iconHtml("upload")) + "<span><strong></strong><small></small></span>";
        button.querySelector("strong").textContent = label;
        button.querySelector("small").textContent = own ? "Drop another to replace it" : url ? "Same as the front. Drop its own here" : "Drop artwork here, or click";
        if(url) button.style.backgroundImage = "url(" + url + ")";
        button.addEventListener("click", () => this.#choose(name));
        button.addEventListener("dragover", (e) => button.classList.toggle("bb-over", ArtworkDrop.hasFiles(e)));
        button.addEventListener("dragleave", () => button.classList.remove("bb-over"));
        button.addEventListener("drop", (e) => {
            button.classList.remove("bb-over");
            if(!ArtworkDrop.hasFiles(e)) return;
            e.preventDefault();
            e.stopPropagation();
            this.element.classList.remove("bb-dragging");
            this.addFiles(e.dataTransfer.files, name);
        });
        holder.append(button);
        if(own) {
            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "bb-pictureremove";
            remove.textContent = "\u00d7";
            remove.setAttribute("aria-label", "Remove the artwork from " + label);
            remove.addEventListener("click", () => this.set(name, null));
            holder.append(remove);
        }
        return holder;
    }

    #choose(face) {
        const input = document.createElement("input");
        input.type = "file";
        input.multiple = this.#faces.length > 1;
        input.accept = ArtworkDrop.#ACCEPT;
        input.addEventListener("change", () => this.addFiles(input.files, face));
        input.click();
    }

    /** @param {FileList|File[]} files @param {string} [face] the first one to fill. Without it, the faces that have none go first */
    async addFiles(files, face = null) {
        const list = [...files], names = this.#faces.map(({name}) => name), from = names.indexOf(face);
        if(!list.length || !names.length || this.#isReading) return;
        const order = from >= 0 ? [...names.slice(from), ...names.slice(0, from)] : [...names].sort((a, b) => this.pictures.has(a) - this.pictures.has(b));
        const urls = [], failed = [];
        this.#isReading = true;
        this.#draw();
        try {
            for(const file of list) {
                if(urls.length >= order.length) break;
                try {
                    urls.push(...await ArtworkDrop.#read(file, order.length - urls.length));
                } catch(error) {
                    console.warn("[TamperScript] artwork file", error);
                    failed.push(file.name);
                }
            }
        } finally {
            this.#isReading = false;
            this.#draw();
        }
        const still = this.#faces.map(({name}) => name);//the sign may have been changed meanwhile
        urls.forEach((url, i) => {if(still.includes(order[i])) this.set(order[i], url);});
        if(failed.length) Toast.warn("Couldn't read " + failed.join(", ") + ". Use " + ArtworkDrop.TYPES_TEXT + " (saved with PDF compatibility).", 7000, {position: "top-right"});
        else if(list.length > order.length) Toast.warn("This sign has " + order.length + (order.length === 1 ? " side" : " sides") + " for artwork, so the other files weren't used.", 6000, {position: "top-right"});
    }

    /** @returns {Promise<string[]>} a picture for each page wanted */
    static async #read(file, most) {
        //an Illustrator file is a PDF inside, unless that was turned off when it was saved
        if((await file.slice(0, 1024).text()).includes("%PDF-")) return ArtworkDrop.#readPdf(await file.arrayBuffer(), most);
        const url = URL.createObjectURL(file);
        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            return [ArtworkDrop.#shrink(image, image.naturalWidth || 1000, image.naturalHeight || 1000)];
        } finally {
            URL.revokeObjectURL(url);
        }
    }

    static async #readPdf(data, most) {
        const {getDocument, GlobalWorkerOptions} = await import(ArtworkDrop.#PDF_JS + "pdf.min.mjs");//only fetched when it's wanted; pinned
        GlobalWorkerOptions.workerSrc = ArtworkDrop.#PDF_JS + "pdf.worker.min.mjs";
        const task = getDocument({data}), pages = [];
        try {
            const pdf = await task.promise;
            for(let i = 1; i <= Math.min(most, pdf.numPages); i++) {
                const page = await pdf.getPage(i), {width, height} = page.getViewport({scale: 1}), viewport = page.getViewport({scale: 1.5 * ArtworkDrop.#PICTURE.longest / Math.max(width, height)}), canvas = document.createElement("canvas");
                canvas.width = Math.max(1, Math.round(viewport.width));
                canvas.height = Math.max(1, Math.round(viewport.height));
                await page.render({canvasContext: canvas.getContext("2d"), viewport}).promise;
                pages.push(ArtworkDrop.#shrink(canvas, canvas.width, canvas.height));
            }
            return pages;
        } finally {
            task.destroy();
        }
    }

    /** a JPEG small enough to save with the menu */
    static #shrink(picture, width, height) {
        const {longest, most} = ArtworkDrop.#PICTURE, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
        let size = longest;
        for(let quality = 0.85; ; quality -= 0.12) {
            const scale = size / Math.max(width, height);
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
            const url = canvas.toDataURL("image/jpeg", quality);
            if(url.length <= most || size < 300) return url;
            if(quality < 0.5) {
                quality = 0.85;
                size *= 0.75;
            }
        }
    }
}
