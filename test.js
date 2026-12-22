// node test.js : synthetic images, no files needed
const assert = require("assert");
const { checkImage } = require("./checks.js");

function img(w, h, bg, box, ring) { // box: fraction of width/height covered by a dark square, centred
  const data = new Uint8ClampedArray(w * h * 4);
  const bw = Math.round(w * box), bh = Math.round(h * box), x0 = (w - bw) >> 1, y0 = (h - bh) >> 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inBox = x >= x0 && x < x0 + bw && y >= y0 && y < y0 + bh;
    const inRing = ring && !inBox && x >= x0 - ring && x < x0 + bw + ring && y >= y0 - ring && y < y0 + bh + ring;
    const c = inBox ? [40, 60, 90] : inRing ? [245, 245, 245] : bg;
    data.set([...c, 255], (y * w + x) * 4);
  }
  return { width: w, height: h, data };
}
const meta = { type: "image/jpeg", bytes: 500e3 };
const statuses = r => r.filter(x => x.status === "fail").map(x => x.msg.split(" ")[0]);

let r = checkImage(img(1600, 1600, [255, 255, 255], 0.9), meta, "amazon");
assert.deepStrictEqual(statuses(r), [], "good image passes Amazon");

r = checkImage(img(1600, 1600, [252, 252, 252], 0.9), meta, "amazon");
assert(r.some(x => x.status === "fail" && x.msg.startsWith("Background looks white")), "near-white bg fails");

r = checkImage(img(1600, 1600, [255, 255, 255], 0.5), meta, "amazon");
assert(r.some(x => x.status === "fail" && x.msg.startsWith("Product fills 50%")), "small product fails fill");

r = checkImage(img(800, 800, [255, 255, 255], 0.9), meta, "amazon");
assert(r.some(x => x.status === "fail" && x.msg.includes("no zoom")), "800px fails zoom");

r = checkImage(img(1600, 1600, [255, 255, 255], 0.8, 12), meta, "amazon");
assert(r.some(x => x.status === "warn" && x.msg.includes("off-white band")), "thick grey ring warns halo");

r = checkImage(img(1200, 800, [255, 255, 255], 0.9), meta, "temu");
assert(r.some(x => x.status === "fail" && x.msg.startsWith("Aspect")), "Temu needs 1:1");

r = checkImage(img(700, 700, [230, 230, 250], 0.7), { type: "image/png", bytes: 11e6 }, "tiktok");
assert(r.some(x => x.status === "fail" && x.msg.includes("MB")), "TikTok 10MB limit");
assert(!r.some(x => x.status === "fail" && x.msg.startsWith("Background")), "TikTok allows solid non-white bg");

console.log("all checks OK");

// fix helpers
const { whiten, productBox, layout } = require("./checks.js");
const off = img(400, 400, [252, 252, 252], 0.5);
const wh = whiten(off);
assert(checkImage(wh, meta, "amazon").some(x => x.status === "pass" && x.msg.startsWith("Background is pure white")), "whiten fixes near-white bg");
assert.strictEqual(wh.data[(200 * 400 + 200) * 4], 40, "whiten leaves the product alone");
const box = productBox(wh);
assert.deepStrictEqual(box, { x: 100, y: 100, w: 200, h: 200 });
const L = layout(box, "amazon");
assert.strictEqual(L.dw, 1800); assert.strictEqual(L.dx, 100);
assert(checkImage(img(400, 400, [255, 255, 255], 0.5, 6), meta, "amazon")); // smoke
console.log("fix helpers OK");

r = checkImage(img(1200, 1200, [255, 255, 255], 0.9), meta, "walmart");
assert(r.some(x => x.status === "fail" && x.msg.includes("minimum 1500")), "Walmart needs 1500px");
r = checkImage(img(2200, 2200, [250, 250, 250], 0.9), meta, "walmart");
assert(r.some(x => x.status === "fail" && x.msg.startsWith("Background looks white")), "Walmart pure white");
r = checkImage(img(600, 400, [200, 100, 100], 0.5), meta, "ebay");
assert.deepStrictEqual(statuses(r), [], "eBay accepts coloured bg at 600px");
r = checkImage(img(600, 600, [255, 255, 255], 0.9), meta, "etsy");
assert(r.some(x => x.status === "fail" && x.msg.includes("minimum 635")), "Etsy 635px");
r = checkImage(img(480, 900, [255, 255, 255], 0.8), meta, "google");
assert(r.some(x => x.status === "fail" && x.msg.includes("minimum 500")), "Google 500px floor on the short side");
assert.deepStrictEqual(statuses(checkImage(img(500, 500, [90, 160, 90], 0.8), meta, "google")), [], "Google accepts 500px, any background");
assert.deepStrictEqual(layout({ x: 0, y: 0, w: 200, h: 100 }, "google"), { size: 500, scale: 1, dx: 150, dy: 200, dw: 200, dh: 100 }, "Google fix pads small photos, never enlarges");
assert.strictEqual(layout({ x: 0, y: 0, w: 3000, h: 3000 }, "google").size, 1500);
console.log("new marketplaces OK");

// Photo on blue cloth pasted onto a white canvas (Mei's ring): must fail, and the free fix must not pass it.
const { hasBackdrop } = require("./checks.js");
function pasted(w, h) {
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 100; y < 700; y++) for (let x = 40; x < 760; x++) {
    const shade = 0.5 + 0.5 * Math.sin(x / 30) * Math.cos(y / 40); // folds: light and dark blue
    const inRing = (x - 400) ** 2 + (y - 400) ** 2 < 150 ** 2;
    data.set(inRing ? [210, 170, 40, 255] : [60 + 50 * shade, 50 + 45 * shade, 120 + 60 * shade, 255], (y * w + x) * 4);
  }
  return { width: w, height: h, data };
}
const ring = pasted(800, 800);
assert(hasBackdrop(ring), "blue backdrop detected");
for (const m of ["amazon", "tiktok", "walmart"])
  assert(checkImage(ring, meta, m).some(x => x.status === "fail" && x.msg.includes("own coloured backdrop")), m + " fails pasted backdrop");
assert(!checkImage(ring, meta, "ebay").some(x => x.msg.includes("backdrop")), "eBay allows any background");
assert(hasBackdrop(whiten(ring)), "whitening the outer frame doesn't remove the backdrop");
assert(!hasBackdrop(img(1600, 1600, [255, 255, 255], 0.9)), "plain one-colour product is not a backdrop");
console.log("backdrop OK");
assert(!checkImage(ring, meta, "tiktok").some(x => x.status === "pass" && x.msg.startsWith("Background")), "no contradictory background pass");
