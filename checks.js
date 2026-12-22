// Marketplace main-image checks. Pure pixel math on RGBA data, no AI, runs in browser or Node.
// Rule sources (checked 11 Dec 2026), see RULES.md.

const RULES = {
  amazon: {
    name: "Amazon main image", hardMin: 500, minSide: 1000, recSide: 1600, maxSide: 10000,
    bg: "white255", fill: 0.85, maxMB: null, types: ["image/jpeg", "image/png", "image/gif", "image/tiff"],
  },
  tiktok: {
    name: "TikTok Shop main image", minW: 600, minH: 600, ratio: [3 / 4, 4 / 3],
    bg: "solid", fill: 0.60, maxMB: 10, types: ["image/jpeg", "image/png"],
  },
  temu: {
    name: "Temu carousel image (non-apparel)", minW: 800, minH: 800, ratio: [1, 1],
    bg: null, fill: null, maxMB: 3, types: ["image/jpeg", "image/png"],
  },
  walmart: {
    name: "Walmart main image", minW: 1500, minH: 1500, ratio: [1, 1],
    bg: "white255", fill: null, maxMB: 5, types: ["image/jpeg", "image/png", "image/bmp"],
  },
  ebay: {
    name: "eBay photo", hardMin: 500, minSide: 500, recSide: 1600, maxSide: Infinity,
    bg: null, fill: null, maxMB: 12, types: ["image/jpeg", "image/png", "image/gif", "image/tiff", "image/bmp", "image/webp", "image/heic", "image/avif"],
  },
  google: { // Merchant Center: 500px floor for every product image, enforced from 31 Jan 2027
    name: "Google Shopping image", minW: 500, minH: 500, recShort: 1500, maxMP: 64,
    bg: null, fill: null, maxMB: 16, types: ["image/jpeg", "image/png", "image/gif", "image/tiff", "image/bmp", "image/webp"],
  },
  etsy: {
    name: "Etsy first listing photo", minW: 635, minH: 635, recShort: 2000, noPortrait: true,
    bg: null, fill: null, maxMB: null, types: ["image/jpeg", "image/png", "image/gif", "image/svg+xml", "image/heic"],
  },
};

const px = (d, i) => [d[i], d[i + 1], d[i + 2]];
const isWhite = (r, g, b) => r === 255 && g === 255 && b === 255;
const nearWhite = (r, g, b) => Math.min(r, g, b) >= 235 && !isWhite(r, g, b);

// Background = light pixels (min channel >= 235) reachable from the image border.
// White parts inside the product aren't reachable, so they're left alone.
// shortcut: a white product touching a white background can merge with it; fine for a pre-check.
function bgMask({ width: w, height: h, data: d }) {
  const mask = new Uint8Array(w * h), stack = [];
  const light = p => { const i = p * 4; return Math.min(d[i], d[i + 1], d[i + 2]) >= 235; };
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  let offWhite = 0;
  while (stack.length) {
    const p = stack.pop();
    if (mask[p] || !light(p)) continue;
    mask[p] = 1;
    const i = p * 4;
    if (!isWhite(d[i], d[i + 1], d[i + 2])) offWhite++;
    const x = p % w;
    if (x > 0) stack.push(p - 1); if (x < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w); if (p < w * (h - 1)) stack.push(p + w);
  }
  return { mask, offWhite };
}
const haloPixels = img => bgMask(img).offWhite;

// Copy of the image with the background set to exactly 255 white.
function whiten(img) {
  const { mask } = bgMask(img), data = new Uint8ClampedArray(img.data);
  for (let p = 0; p < mask.length; p++) if (mask[p]) data.set([255, 255, 255, 255], p * 4);
  return { width: img.width, height: img.height, data };
}

// Box around everything that isn't pure white.
function productBox({ width: w, height: h, data: d }) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (Math.min(d[i], d[i + 1], d[i + 2]) < 250) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// Where to draw the product on a new square canvas so it meets the marketplace's fill rule.
const FIX = { amazon: { size: 2000, fill: 0.9 }, tiktok: { size: 1200, fill: 0.8 }, temu: { size: 1200, fill: 0.85 },
  walmart: { size: 2200, fill: 0.9 }, ebay: { size: 1600, fill: 0.85 }, etsy: { size: 2000, fill: 0.85 },
  google: { size: 1500, fill: 0.85, min: 500 } }; // min = pad only, never enlarge: Google says not to scale images up
function layout(box, ruleKey) {
  const { size: full, fill, min } = FIX[ruleKey], long = Math.max(box.w, box.h);
  const size = min ? Math.min(full, Math.max(min, Math.ceil(long / fill))) : full;
  const scale = Math.min((size * fill) / long, min ? 1 : Infinity);
  const dw = Math.round(box.w * scale), dh = Math.round(box.h * scale);
  return { size, scale, dx: (size - dw) >> 1, dy: (size - dh) >> 1, dw, dh };
}

// Share of the product box taken up by a coloured backdrop, e.g. a photo on blue cloth pasted onto white.
// Sign: the box's own outline is almost all one non-light colour, and that colour also fills much of the inside.
// "Colour" = hue (or "grey" for unsaturated pixels), so folds and shadows in the cloth still count as the same colour.
// shortcut: a box-shaped product with a wide one-colour border (packaging, a book) can trigger it; the message says so.
function hueSat(d, i) {
  const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
  if (mx === 0 || c / mx < 0.15) return null; // greyish: no reliable hue
  const h = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return (h * 60 + 360) % 360;
}
function backdropShare(img) {
  const box = productBox(whiten(img));
  if (!box || box.w < 40 || box.h < 40) return 0;
  const { width: w, data: d } = img;
  const light = i => Math.min(d[i], d[i + 1], d[i + 2]) >= 235;
  const per = [], x0 = box.x + 2, x1 = box.x + box.w - 3, y0 = box.y + 2, y1 = box.y + box.h - 3;
  for (let x = x0; x <= x1; x++) per.push((y0 * w + x) * 4, (y1 * w + x) * 4);
  for (let y = y0; y <= y1; y++) per.push((y * w + x0) * 4, (y * w + x1) * 4);
  const dark = per.filter(i => !light(i));
  if (dark.length < per.length * 0.95) return 0; // outline is mostly white: a normal cut-out product
  const hues = dark.map(i => hueSat(d, i)), coloured = hues.filter(h => h !== null);
  let close;
  if (coloured.length < dark.length / 2) close = i => !light(i) && hueSat(d, i) === null; // grey backdrop
  else {
    const m = Math.atan2(coloured.reduce((s, h) => s + Math.sin(h * Math.PI / 180), 0), coloured.reduce((s, h) => s + Math.cos(h * Math.PI / 180), 0)) * 180 / Math.PI;
    close = i => { const h = hueSat(d, i); return h !== null && Math.abs(((h - m + 540) % 360) - 180) < 25; };
  }
  if (per.filter(close).length < per.length * 0.8) return 0; // outline isn't one colour
  let n = 0, hit = 0;
  for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) { n++; if (close((y * w + x) * 4)) hit++; }
  return hit / n;
}

// A third or more of the box is one backdrop colour, but not all of it (all = a plain one-colour product).
const hasBackdrop = img => { const s = backdropShare(img); return s >= 0.3 && s <= 0.97; };

// Measures everything once; checks below only read these numbers.
function analyze(img) {
  const { width: w, height: h, data: d } = img;
  const band = Math.max(2, Math.round(Math.min(w, h) * 0.01));
  let n = 0, white = 0, near = 0, minC = 255, sum = [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x >= band && x < w - band && y >= band && y < h - band) continue;
    const [r, g, b] = px(d, (y * w + x) * 4);
    n++; sum[0] += r; sum[1] += g; sum[2] += b;
    if (isWhite(r, g, b)) white++; else if (nearWhite(r, g, b)) near++;
    minC = Math.min(minC, r, g, b);
  }
  const bgColor = sum.map(s => s / n);
  // Product = pixels clearly different from the background colour.
  let x0 = w, y0 = h, x1 = -1, y1 = -1, spread = 0;
  const nearAll = haloPixels(img);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, [r, g, b] = px(d, i);
    const dist = Math.max(Math.abs(r - bgColor[0]), Math.abs(g - bgColor[1]), Math.abs(b - bgColor[2]));
    if (dist > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  for (let y = 0; y < h; y += Math.max(1, Math.floor(h / 50))) for (const x of [0, w - 1]) {
    const [r, g, b] = px(d, (y * w + x) * 4);
    spread = Math.max(spread, Math.abs(r - bgColor[0]), Math.abs(g - bgColor[1]), Math.abs(b - bgColor[2]));
  }
  const found = x1 >= 0;
  const bw = found ? x1 - x0 + 1 : 0, bh = found ? y1 - y0 + 1 : 0;
  return {
    w, h,
    borderWhitePct: (white / n) * 100, borderNearWhitePct: (near / n) * 100, borderMin: minC,
    bgSpread: spread, found,
    fill: found ? Math.max(bw / w, bh / h) : 0,
    touchesEdge: found && (x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1),
    // shortcut: halo = average thickness of the off-white band around the product; real
    // edges are ~1-2 px of anti-aliasing. Upgrade to a proper edge-distance map if it misfires.
    fringe: found ? nearAll / (2 * (bw + bh)) : 0,
  };
}

function checkImage(img, meta, ruleKey) {
  const R = RULES[ruleKey], a = analyze(img), out = [];
  const add = (status, msg, fix = "") => out.push({ status, msg, fix });
  const long = Math.max(a.w, a.h);

  if (meta.type && !R.types.includes(meta.type)) add("fail", `File type ${meta.type} not accepted`, `Use ${R.types.map(t => t.split("/")[1].toUpperCase()).join(", ")}`);
  if (R.maxMB && meta.bytes > R.maxMB * 1e6) add("fail", `File is ${(meta.bytes / 1e6).toFixed(1)} MB, limit ${R.maxMB} MB`, "Export at lower JPEG quality");

  if (R.maxMP && a.w * a.h > R.maxMP * 1e6) add("fail", `Image is ${Math.round(a.w * a.h / 1e6)} megapixels, limit ${R.maxMP}`, "Downscale");
  if (R.hardMin) {
    if (long < R.hardMin) add("fail", `Longest side ${long}px, minimum ${R.hardMin}px`, `Re-export at ${R.recSide}px+`);
    else if (long < R.minSide) add("fail", `Longest side ${long}px: no zoom below ${R.minSide}px`, `Re-export at ${R.recSide}px+`);
    else if (long < R.recSide) add("warn", `Longest side ${long}px; ${R.recSide}px+ recommended for best zoom`);
    else if (long > R.maxSide) add("fail", `Longest side ${long}px, maximum ${R.maxSide}px`, "Downscale");
    else add("pass", `Size ${a.w}×${a.h}px`);
  } else {
    if (a.w < R.minW || a.h < R.minH) add("fail", `Size ${a.w}×${a.h}px, minimum ${R.minW}×${R.minH}px`, "Re-export larger");
    else add("pass", `Size ${a.w}×${a.h}px`);
  }
  if (R.ratio) {
    const r = a.w / a.h, [lo, hi] = R.ratio;
    if (r < lo - 0.01 || r > hi + 0.01) add("fail", `Aspect ratio ${r.toFixed(2)}, needs ${lo === hi ? "1:1" : "between 3:4 and 4:3"}`, "Pad with background to square");
    else add("pass", `Aspect ratio ${r.toFixed(2)}`);
  }

  if (R.bg === "white255") {
    if (a.borderWhitePct >= 99) add("pass", "Background is pure white (255,255,255)");
    else if (a.borderWhitePct + a.borderNearWhitePct >= 95) add("fail", `Background looks white but isn't pure white (darkest edge value ${a.borderMin}; only ${a.borderWhitePct.toFixed(0)}% exactly 255)`, "Set background to exactly RGB 255,255,255. Near-white can get the listing suppressed");
    else add("fail", `Background is not white (${a.borderWhitePct.toFixed(0)}% of edge pixels are pure white)`, "Remove background and place on pure white");
  } else if (R.bg === "solid") {
    if (a.bgSpread <= 12) add("pass", "Background is one solid colour");
    else add("fail", "Background is not one solid colour", "Use a plain background; white recommended");
  }
  if (R.recShort && Math.min(a.w, a.h) < R.recShort) add("warn", `Shortest side ${Math.min(a.w, a.h)}px; ${R.recShort}px+ recommended`, "Fine to list, but larger photos look sharper when zoomed");
  if (R.noPortrait && a.h > a.w * 1.05) add("warn", "Portrait photo: the first photo shows best landscape or square", "Crop to square or 4:3 landscape");
  if (!R.bg) out.push({ status: "info", msg: `${R.name.split(" ")[0]} has no background or fill rule, so only size, shape and file type are checked. A clean, plain background still sells better` });
  if (R.bg && hasBackdrop(img)) {
    const bgPass = out.findIndex(i => i.status === "pass" && i.msg.startsWith("Background")); // the frame passed, but the backdrop doesn't
    if (bgPass >= 0) out.splice(bgPass, 1);
    add("fail", "Product sits on its own coloured backdrop inside the frame (a photo pasted onto white?). The background right behind the product counts too",
      "Remove the background (AI) or reshoot on white. If that coloured rectangle is the product itself (a box, a book), ignore this");
  }

  if (R.fill) {
    if (!a.found) add("fail", "No product found on the background");
    else if (a.fill >= R.fill) add("pass", `Product fills ${(a.fill * 100).toFixed(0)}% of the frame (needs ${R.fill * 100}%)`);
    else add("fail", `Product fills ${(a.fill * 100).toFixed(0)}% of the frame, needs ${R.fill * 100}%`, "Crop closer to the product");
  }
  if (a.touchesEdge && R.bg) add("warn", "Product touches the image edge, may look cropped", "Leave a small margin; show the whole product");
  if (R.bg === "white255" && a.found && a.fringe > 3) add("warn", "Wide off-white band around the product (grey halo, or a soft shadow)", "If it is a cut-out halo, re-cut the edges; a natural shadow is usually fine");
  out.push({ status: "info", msg: "Not checked: text, logos, watermarks and props. Check those by eye" });
  return out;
}

if (typeof module !== "undefined") module.exports = { RULES, FIX, backdropShare, hasBackdrop, analyze, checkImage, bgMask, whiten, productBox, layout };
