const $ = (id) => document.getElementById(id);
const htmlInput = $("htmlInput");
const baseUrlInput = $("baseUrl");
const resultsEl = $("results");
const statusEl = $("status");
const countEl = $("count");
const extractBtn = $("extractBtn");
const clearInputBtn = $("clearInputBtn");
const zipBtn = $("zipBtn");
const selectAllBtn = $("selectAllBtn");

let images = [];

htmlInput.addEventListener("input", () => {
  clearInputBtn.disabled = htmlInput.value.length === 0;
});

clearInputBtn.addEventListener("click", () => {
  htmlInput.value = "";
  clearInputBtn.disabled = true;
  htmlInput.focus();
  statusEl.textContent = "HTML input cleared. Previously extracted images are still shown until you extract new HTML.";
});

function decodeCssUrl(value) {
  return value.replace(/^['"]|['"]$/g, "").replace(/\\(["'])/g, "$1").trim();
}

function addSrcset(value, add) {
  if (!value) return;
  // A srcset URL is followed by an optional descriptor (e.g. 2x or 800w).
  // This handles ordinary URLs and data URLs without splitting their internal commas.
  const candidates = value.match(/(?:data:[^,\s]+(?:,[^,\s]*)?|[^,\s]+)(?:\s+[^,]+)?/g) || [];
  for (const candidate of candidates) {
    const url = candidate.trim().split(/\s+/)[0];
    if (url) add(url);
  }
}

function extractUrls(source, base) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(source, "text/html");
  const found = [];
  const seen = new Set();

  const add = (raw, sourceType) => {
    if (!raw) return;
    let value = raw.trim().replace(/^['"]|['"]$/g, "");
    if (!value || value.startsWith("#") || /^javascript:/i.test(value) || /^blob:/i.test(value)) return;
    let resolved = value;
    try {
      if (/^data:image\//i.test(value)) {
        resolved = value;
      } else {
        resolved = new URL(value, base || document.baseURI).href;
      }
    } catch { return; }
    if (!/^https?:\/\//i.test(resolved) && !/^data:image\//i.test(resolved)) return;
    if (seen.has(resolved)) return;
    seen.add(resolved);
    found.push({ url: resolved, source: sourceType });
  };

  doc.querySelectorAll("img").forEach((img) => {
    ["src", "data-src", "data-original", "data-lazy-src", "data-src-large", "data-image"].forEach((attr) => {
      add(img.getAttribute(attr), attr === "src" ? "img src" : "lazy-load");
    });
    addSrcset(img.getAttribute("srcset") || img.getAttribute("data-srcset"), (u) => add(u, "srcset"));
  });

  doc.querySelectorAll("picture source, source[srcset]").forEach((source) => {
    addSrcset(source.getAttribute("srcset"), (u) => add(u, "picture srcset"));
  });

  const scanCss = (css, type) => {
    if (!css) return;
    const re = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi;
    let match;
    while ((match = re.exec(css)) !== null) add(decodeCssUrl(match[1] || match[2] || match[3] || ""), type);
  };

  doc.querySelectorAll("[style]").forEach((el) => scanCss(el.getAttribute("style"), "inline CSS"));
  doc.querySelectorAll("style").forEach((el) => scanCss(el.textContent, "style block"));

  return found;
}

function filenameFromUrl(url, index) {
  if (url.startsWith("data:")) {
    const mime = (url.match(/^data:([^;,]+)/i) || [])[1] || "image";
    const ext = mime.split("/")[1]?.replace("jpeg", "jpg") || "img";
    return `image-${index}.${ext}`;
  }
  try {
    const pathname = new URL(url).pathname;
    let name = decodeURIComponent(pathname.split("/").pop() || "");
    if (!name || !/\.[a-z0-9]{2,5}$/i.test(name)) name = `image-${index}.img`;
    return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").slice(0, 120);
  } catch {
    return `image-${index}.img`;
  }
}

function renderResults() {
  countEl.textContent = images.length;
  zipBtn.disabled = images.length === 0;
  selectAllBtn.disabled = images.length === 0;
  if (!images.length) {
    resultsEl.innerHTML = `<div class="empty"><div class="empty-icon">▧</div><strong>No images found</strong><span>Try pasting the surrounding HTML or adding the page URL if the image paths are relative.</span></div>`;
    return;
  }

  resultsEl.replaceChildren();
  images.forEach((item, index) => {
    const card = document.createElement("article");
    card.className = "image-card";

    const preview = document.createElement("div");
    preview.className = "preview";
    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = `Preview of ${item.filename}`;
    img.src = item.url;
    img.addEventListener("error", () => {
      preview.replaceChildren();
      const broken = document.createElement("span");
      broken.className = "broken";
      broken.textContent = "Preview unavailable";
      preview.append(broken);
    }, { once: true });
    preview.append(img);

    const info = document.createElement("div");
    info.className = "card-info";
    const top = document.createElement("div");
    top.className = "card-top";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = true;
    checkbox.setAttribute("aria-label", `Select ${item.filename}`);
    checkbox.addEventListener("change", () => { item.selected = checkbox.checked; updateZipLabel(); });
    const name = document.createElement("span");
    name.className = "filename";
    name.textContent = item.filename;
    top.append(checkbox, name);

    const url = document.createElement("span");
    url.className = "url";
    url.title = item.url;
    url.textContent = item.url;
    const actions = document.createElement("div");
    actions.className = "card-actions";
    const open = document.createElement("a");
    open.href = item.url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.textContent = "Open image ↗";
    const source = document.createElement("span");
    source.className = "source-tag";
    source.textContent = item.source;
    actions.append(open, source);
    info.append(top, url, actions);
    card.append(preview, info);
    resultsEl.append(card);
  });
  updateZipLabel();
}

function updateZipLabel() {
  const selected = images.filter((item) => item.selected).length;
  zipBtn.textContent = `Download ${selected} selected (.zip)`;
  zipBtn.disabled = selected === 0;
}

extractBtn.addEventListener("click", () => {
  const source = htmlInput.value.trim();
  if (!source) {
    statusEl.textContent = "Paste some HTML first.";
    htmlInput.focus();
    return;
  }
  let base = baseUrlInput.value.trim();
  if (base && !/^https?:\/\//i.test(base)) {
    statusEl.textContent = "The page URL must start with http:// or https://.";
    return;
  }
  if (base && !base.endsWith("/")) {
    // A page URL is treated as a document URL, so relative paths resolve beside its directory.
  }
  const found = extractUrls(source, base || undefined);
  images = found.map((item, index) => ({
    ...item,
    filename: filenameFromUrl(item.url, index + 1),
    selected: true
  }));
  // Keep filenames unique inside the ZIP.
  const used = new Map();
  images.forEach((item) => {
    const count = used.get(item.filename) || 0;
    used.set(item.filename, count + 1);
    if (count) {
      const dot = item.filename.lastIndexOf(".");
      item.filename = dot > 0
        ? `${item.filename.slice(0, dot)}-${count + 1}${item.filename.slice(dot)}`
        : `${item.filename}-${count + 1}`;
    }
  });
  statusEl.textContent = images.length
    ? `Found ${images.length} unique image URL${images.length === 1 ? "" : "s"}.`
    : "No supported image URLs were found in that HTML.";
  renderResults();
});

selectAllBtn.addEventListener("click", () => {
  const shouldSelect = images.some((item) => !item.selected);
  images.forEach((item) => { item.selected = shouldSelect; });
  renderResults();
  selectAllBtn.textContent = shouldSelect ? "Deselect all" : "Select all";
});

zipBtn.addEventListener("click", async () => {
  const selected = images.filter((item) => item.selected);
  if (!selected.length) return;
  if (typeof JSZip === "undefined") {
    statusEl.textContent = "The ZIP library did not load. Check your internet connection and refresh.";
    return;
  }
  zipBtn.disabled = true;
  selectAllBtn.disabled = true;
  let success = 0;
  const failures = [];
  statusEl.textContent = "Downloading images into a ZIP…";
  const zip = new JSZip();
  for (let i = 0; i < selected.length; i++) {
    const item = selected[i];
    statusEl.textContent = `Downloading ${i + 1} of ${selected.length}: ${item.filename}`;
    try {
      const response = await fetch(item.url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (!blob.type.startsWith("image/") && !item.url.startsWith("data:image/")) {
        throw new Error("URL did not return an image");
      }
      zip.file(item.filename, blob);
      success++;
    } catch (error) {
      failures.push(`${item.filename}: ${error.message || "blocked by browser"}`);
    }
  }
  if (success) {
    statusEl.textContent = `Creating ZIP with ${success} image${success === 1 ? "" : "s"}…`;
    try {
      const blob = await zip.generateAsync({ type: "blob" });
      const link = document.createElement("a");
      const objectUrl = URL.createObjectURL(blob);
      link.href = objectUrl;
      link.download = "extracted-images.zip";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
    } catch (error) {
      statusEl.textContent = `Could not create ZIP: ${error.message}`;
      zipBtn.disabled = false;
      selectAllBtn.disabled = false;
      return;
    }
  }
  if (failures.length) {
    statusEl.textContent = `ZIP contains ${success} image(s). ${failures.length} could not be fetched (often due to the source site's CORS restrictions). Use “Open image” on those cards to access them individually.`;
    console.warn("Images not added to ZIP:", failures);
  } else {
    statusEl.textContent = `Done — ${success} image${success === 1 ? "" : "s"} added to extracted-images.zip.`;
  }
  zipBtn.disabled = false;
  selectAllBtn.disabled = false;
  updateZipLabel();
});
