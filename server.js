import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";

app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, must-revalidate");
  next();
});

// Preview-only popup wrapper: injects the chrome.storage.local shim without modifying popup.html on disk.
app.get("/__preview__/popup.html", (_req, res) => {
  const html = fs.readFileSync(path.join(__dirname, "popup.html"), "utf8");
  const patched = html
    .replace('href="popup.css"', 'href="/popup.css"')
    .replace(
      '<script src="popup.js"></script>',
      '<script src="/preview/chrome-shim.js"></script>\n  <script src="/popup.js"></script>'
    );
  res.type("html").send(patched);
});

// Serve the simulated Cita Previa portal pages (uses the real /content.js).
app.get("/__preview__/portal.html", (_req, res) => {
  res.sendFile(path.join(__dirname, "preview", "portal.html"));
});

// Serve extension files and preview assets statically.
app.use("/icons", express.static(path.join(__dirname, "icons")));
app.use("/preview", express.static(path.join(__dirname, "preview")));

app.get("/popup.css", (_req, res) => res.sendFile(path.join(__dirname, "popup.css")));
app.get("/popup.js", (_req, res) => res.sendFile(path.join(__dirname, "popup.js")));
app.get("/popup.html", (_req, res) => res.sendFile(path.join(__dirname, "popup.html")));
app.get("/content.js", (_req, res) => res.sendFile(path.join(__dirname, "content.js")));
app.get("/manifest.json", (_req, res) => res.sendFile(path.join(__dirname, "manifest.json")));

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "preview", "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`Extranjería Auto Select preview server listening on http://${HOST}:${PORT}`);
});
