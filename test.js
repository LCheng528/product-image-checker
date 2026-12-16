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
console.log("new marketplaces OK");
