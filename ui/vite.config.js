import { readFileSync } from "node:fs"

// PDF.js resolves decoder names relative to wasmUrl. Keep the allowlist narrow.
const assets = ["jbig2.wasm", "LICENSE_JBIG2", "LICENSE_PDFJS_JBIG2", "LICENSE"].map(name => ({
  fileName: "pdfjs/" + name,
  source: readFileSync("node_modules/pdfjs-dist/" + (name === "LICENSE" ? "" : "wasm/") + name),
}))

export default {
  base: "./",
  plugins: [{
    name: "local-jbig2",
    generateBundle() {
      for (const asset of assets) this.emitFile({ type: "asset", ...asset })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const asset = assets.find(item => req.url === "/" + item.fileName)
        if (!asset) return next()
        res.setHeader("Content-Type", asset.fileName.endsWith(".wasm") ? "application/wasm" : "text/plain")
        res.end(asset.source)
      })
    },
  }],
}
