// Heavy pixel work off the main thread so the page never freezes.
importScripts("checks.js");
async function pixelsOf(blob) {
  const bmp = await createImageBitmap(blob);
  const c = new OffscreenCanvas(bmp.width, bmp.height), ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); // transparency shows as white, like marketplaces
  ctx.drawImage(bmp, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}
const failsOf = res => res.filter(i => i.status === "fail").length;
const meta = blob => ({ type: blob.type, bytes: blob.size });
// ---------- fix: pure white background + square canvas + fill rule ----------
async function fix(e, rule) {
  const src = await pixelsOf(e.blob);
  const white = whiten(src);
  const a = analyze(white);
  if (a.borderWhitePct < 99) return { note: "The background isn't white or near-white, so the free fix can't clean it. Use Remove background (AI) below, or reshoot on white." };
  if (hasBackdrop(src)) return { note: "The product sits on its own coloured backdrop inside the white frame. The free fix only whitens the outer frame, so it can't fix this. Use Remove background (AI) below, or reshoot on white." };
  const box = productBox(white);
  if (!box) return { note: "No product found." };
  const L = layout(box, rule);
  const srcC = new OffscreenCanvas(white.width, white.height);
  srcC.getContext("2d").putImageData(new ImageData(white.data, white.width, white.height), 0, 0);
  const out = new OffscreenCanvas(L.size, L.size), ctx = out.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, L.size, L.size);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(srcC, box.x, box.y, box.w, box.h, L.dx, L.dy, L.dw, L.dh);
  for (const type of ["image/jpeg", "image/png"]) { // verify the exported file itself; fall back to PNG if JPEG drifts off 255
    const blob = await out.convertToBlob({ type, quality: 0.92 });
    const result = checkImage(await pixelsOf(blob), meta(blob), rule);
    if (!failsOf(result) || type === "image/png")
      return { blob, result, note: L.scale > 1.5 ? `Enlarged ${L.scale.toFixed(1)}×: check it still looks sharp.` : "" };
  }
}

// ---------- problem view: off-white background in red, product box in blue ----------
async function problems(e) {
  const img = await pixelsOf(e.blob), { mask } = bgMask(img), d = img.data;
  for (let p = 0; p < mask.length; p++) {
    const i = p * 4;
    if (mask[p] && !(d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255)) d.set([255, 0, 60, 255], i);
  }
  const c = new OffscreenCanvas(img.width, img.height), ctx = c.getContext("2d");
  ctx.putImageData(img, 0, 0);
  const box = productBox(whiten(await pixelsOf(e.blob)));
  if (box) { ctx.strokeStyle = "#3b5bfd"; ctx.lineWidth = Math.max(3, img.width / 300); ctx.strokeRect(box.x, box.y, box.w, box.h); }
  return c.convertToBlob({ type: "image/png" });
}


// ---------- pack: one marketplace's version of a photo ----------
function edgeColour({ width: w, height: h, data: d }) {
  let n = 0, s = [0, 0, 0];
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const i = (y * w + x) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const i = (y * w + x) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
  return s.map(v => Math.round(v / n));
}
async function pack(e, rule) {
  const r = await fix(e, rule);
  if (r.blob || RULES[rule].bg === "white255") return r; // Amazon/Walmart: white or nothing
  // Background isn't white: keep it, fit the whole photo into the marketplace's square, pad with the edge colour.
  const src = await pixelsOf(e.blob), [cr, cg, cb] = edgeColour(src), { size } = FIX[rule];
  const s = Math.min(size / src.width, size / src.height), dw = Math.round(src.width * s), dh = Math.round(src.height * s);
  const srcC = new OffscreenCanvas(src.width, src.height); srcC.getContext("2d").putImageData(src, 0, 0);
  const out = new OffscreenCanvas(size, size), ctx = out.getContext("2d");
  ctx.fillStyle = `rgb(${cr},${cg},${cb})`; ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(srcC, (size - dw) >> 1, (size - dh) >> 1, dw, dh);
  const blob = await out.convertToBlob({ type: "image/jpeg", quality: 0.9 });
  return { blob, result: checkImage(await pixelsOf(blob), meta(blob), rule), note: "Kept the original background; squared and sized." };
}

const jobs = { pack, check: async (e, rule) => checkImage(await pixelsOf(e.blob), meta(e.blob), rule), fix, problems };
onmessage = async ({ data: { id, job, blob, rule } }) => {
  try { postMessage({ id, value: await jobs[job]({ blob }, rule) }); }
  catch (err) { postMessage({ id, error: err.message }); }
};
