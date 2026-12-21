# Board proof PDF renderer

Mozilla PDF.js 5.6.205 (ada343803), Apache-2.0, sourced from the published
pdfjs-dist package. The upstream bundled browser renderer and worker are
wrapped as classic scripts so Tampermonkey can cache them via @require instead
of importing a Blob module, which may be blocked by CSP. The renderer points at
the sandbox-local fake worker; both bundles run in the userscript realm.
Browser-only wrappers substitute location.href for import.meta.url.
The proof feature disables eval and WASM and does not upload proof bytes.
Update these two files together.
