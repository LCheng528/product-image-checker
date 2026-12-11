// node pages.js : writes the rule pages (EN + ZH), sitemap.xml and robots.txt. Facts only from RULES.md sources.
const fs = require("fs");
const BASE = "https://imagecheck.forgelab.com.au/";
const T = {
  en: { cta: "Check your images free →", cta2: "Check and fix your images →", rules: "The rules", mistakes: "Common mistakes", other: "中文",
    foot: "Summarised from the marketplace's own seller documentation, checked December 2026. Rules change; this is a pre-check, not a guarantee of approval." },
  zh: { cta: "免费检查你的图片 →", cta2: "检查并一键修复 →", rules: "规则", mistakes: "常见错误", other: "English",
    foot: "根据平台官方卖家文档整理，2026年12月核对。平台规则会变化；本工具是上架前自查，不保证一定通过审核。" },
};

const P = [
  { slug: "amazon-main-image-requirements", zh: "zh-amazon-main-image-requirements", rule: "amazon",
    en: ["Amazon Main Image Requirements (2026): white background, 85% fill, size | Free checker",
      "Amazon main image rules in plain words: pure white RGB 255 background, product fills 85% of the frame, 1000px+ for zoom. Check and fix your photos free.",
      "Amazon main image requirements (2026)",
      "Your main image is the first photo shoppers see in search. If it breaks the rules, Amazon can reject it or suppress the listing from search. Here is what it must meet.",
      [["Background", "Pure white: RGB 255, 255, 255. Values below 255 count as non-white, so a background that looks white (like 250) can still fail."],
       ["Product fill", "The product should fill at least 85% of the image."],
       ["Size", "At least 500px on the longest side; 1000px+ enables zoom; 1600px+ recommended. Maximum 10,000px."],
       ["File type", "JPEG (preferred), PNG, TIFF or non-animated GIF."],
       ["Content", "Only the product for sale: no text, logos, borders, colour blocks, watermarks, props that aren't included, or multiple views. Show the whole product."]],
      ["Near-white backgrounds from lighting or editing (looks white, isn't 255).", "Too much empty space, so the product fills less than 85%.", "Small images under 1000px, which lose zoom.", "Grey halos left around the edges after cutting out the background.", "Badges, text or \"best seller\" graphics on the main image."]],
    zhc: ["亚马逊主图要求（2026）：纯白背景、85%占比、尺寸 | 免费检测工具",
      "亚马逊主图规则一次讲清：纯白 RGB 255 背景、产品占画面85%以上、1000像素以上才能放大。免费检测并一键修复。",
      "亚马逊主图要求（2026）",
      "主图是买家在搜索结果里看到的第一张图。不符合规则的主图可能被拒，Listing 也可能被搜索屏蔽。以下是必须满足的要求。",
      [["背景", "纯白：RGB 255, 255, 255。低于255都算非白色，所以看起来是白色（比如250）也可能不合格。"],
       ["产品占比", "产品应占图片的85%以上。"],
       ["尺寸", "最长边至少500像素；1000像素以上才能放大；建议1600像素以上；最大10,000像素。"],
       ["文件格式", "JPEG（首选）、PNG、TIFF 或非动态 GIF。"],
       ["内容", "只展示所售商品：不能有文字、Logo、边框、色块、水印、不包含在内的道具，也不能多角度拼图。要展示完整商品。"]],
      ["灯光或修图造成的“近白色”背景（看着白，但不是255）。", "留白太多，产品占比不到85%。", "图片小于1000像素，无法放大。", "抠图后边缘残留灰边。", "主图上加了角标、文字或“热卖”之类的图形。"]] },
  { slug: "tiktok-shop-image-requirements", zh: "zh-tiktok-shop-image-requirements", rule: "tiktok",
    en: ["TikTok Shop Product Image Requirements (2026): size, background, 60% fill | Free checker",
      "TikTok Shop main image rules: at least 600x600px, solid background (white recommended), product fills 60%, JPG/PNG up to 10MB. Check your photos free.",
      "TikTok Shop product image requirements (2026)",
      "TikTok Shop reviews listings, and low-quality or rule-breaking images can get a product rejected. These are the rules for the primary (first) image.",
      [["Size", "At least 600 × 600 px. Square (1:1) recommended; 3:4 to 4:3 is accepted."],
       ["Background", "One solid colour; white is recommended."],
       ["Product fill", "The product should take up at least 60% of the frame."],
       ["File", "JPG, JPEG or PNG, up to 10 MB each, up to 9 images."],
       ["Content", "Front view of the whole product. No added text, graphics, watermarks or promotion stickers; colour images only, no mosaics or filters."]],
      ["Busy lifestyle backgrounds on the first image.", "Promo stickers or \"sale\" text added to the photo.", "Images below 600px.", "Product cropped at the edges instead of shown whole."]],
    zhc: ["TikTok Shop 商品图片要求（2026）：尺寸、背景、60%占比 | 免费检测",
      "TikTok Shop 主图规则：至少600×600像素，纯色背景（建议白色），产品占画面60%以上，JPG/PNG 不超过10MB。免费检测你的图片。",
      "TikTok Shop 商品图片要求（2026）",
      "TikTok Shop 会审核商品，图片质量差或不合规可能导致商品被拒。以下是主图（第一张图）的规则。",
      [["尺寸", "至少 600 × 600 像素。建议正方形（1:1）；3:4 到 4:3 之间也可以。"],
       ["背景", "单一纯色，建议白色。"],
       ["产品占比", "产品应占画面的60%以上。"],
       ["文件", "JPG、JPEG 或 PNG，每张不超过10MB，最多9张。"],
       ["内容", "展示商品正面且完整。不要添加文字、图形、水印或促销贴纸；必须是彩色图片，不要马赛克或滤镜。"]],
      ["主图用了杂乱的场景背景。", "图片上加了促销贴纸或“特价”文字。", "图片小于600像素。", "商品边缘被裁掉，没有完整展示。"]] },
  { slug: "temu-product-image-requirements", zh: "zh-temu-product-image-requirements", rule: "temu",
    en: ["Temu Product Image Requirements (2026): 800x800, 1:1, 3MB | Free checker",
      "Temu carousel image rules: non-apparel 1:1 at least 800x800px, apparel 3:4 at least 1340x1785px, JPG/PNG up to 3MB. Check your photos free.",
      "Temu product image requirements (2026)",
      "Temu checks image size and shape when you upload. These are the numbers from Temu's own partner documentation.",
      [["Non-apparel carousel", "Square 1:1, at least 800 × 800 px, 3 to 10 images."],
       ["Apparel carousel", "3:4, at least 1340 × 1785 px, 3 to 10 images."],
       ["Detail images", "At least 480 × 480 px, up to 50 images."],
       ["File", "JPEG, JPG or PNG, up to 3 MB each."]],
      ["Exporting non-square images for non-apparel products.", "Files over 3 MB straight from a camera.", "Using the same small image for every marketplace."]],
    zhc: ["Temu 商品图片要求（2026）：800×800、1:1、3MB | 免费检测",
      "Temu 轮播图规则：非服装类1:1且至少800×800像素，服装类3:4且至少1340×1785像素，JPG/PNG 不超过3MB。免费检测你的图片。",
      "Temu 商品图片要求（2026）",
      "Temu 上传时会检查图片尺寸和比例。以下数字来自 Temu 官方合作伙伴文档。",
      [["非服装类轮播图", "正方形 1:1，至少 800 × 800 像素，3到10张。"],
       ["服装类轮播图", "3:4，至少 1340 × 1785 像素，3到10张。"],
       ["详情图", "至少 480 × 480 像素，最多50张。"],
       ["文件", "JPEG、JPG 或 PNG，每张不超过3MB。"]],
      ["非服装类商品导出了非正方形图片。", "相机直出的文件超过3MB。", "所有平台都用同一张小图。"]] },
  { slug: "walmart-image-requirements", zh: "zh-walmart-image-requirements", rule: "walmart",
    en: ["Walmart Marketplace Image Requirements (2026): white 255, 1500px, 1:1 | Free checker",
      "Walmart main image rules: seamless white RGB 255 background, square 1:1, at least 1500x1500px for zoom (2200px recommended), 5MB max. Check your photos free.",
      "Walmart Marketplace image requirements (2026)",
      "Walmart reserves the right to reject or remove images that don't meet its standards. These are the rules for the main image.",
      [["Background", "Seamless white: RGB 255, 255, 255."],
       ["Size", "2200 × 2200 px recommended; at least 1500 × 1500 px for zoom."],
       ["Aspect", "Square 1:1."],
       ["File", "JPEG, JPG, PNG or BMP (no GIF), RGB, 5 MB or less."],
       ["Content", "No watermarks, seller names or logos, promotional language, or accessories that aren't included. Crop close: avoid excess background. Don't enlarge small images to fill space."]],
      ["Off-white backgrounds.", "Images under 1500px, which lose zoom.", "Lots of empty space around the product.", "Logos or promo text on the main image."]],
    zhc: ["沃尔玛 Walmart 图片要求（2026）：纯白255、1500像素、1:1 | 免费检测",
      "Walmart 主图规则：无缝纯白 RGB 255 背景，正方形1:1，至少1500×1500像素才能放大（建议2200像素），最大5MB。免费检测你的图片。",
      "沃尔玛 Walmart 商品图片要求（2026）",
      "Walmart 有权拒绝或下架不符合标准的图片。以下是主图规则。",
      [["背景", "无缝纯白：RGB 255, 255, 255。"],
       ["尺寸", "建议 2200 × 2200 像素；至少 1500 × 1500 像素才能放大。"],
       ["比例", "正方形 1:1。"],
       ["文件", "JPEG、JPG、PNG 或 BMP（不支持 GIF），RGB，不超过5MB。"],
       ["内容", "不能有水印、卖家名称或 Logo、促销语，也不能展示不包含在内的配件。产品要裁得紧凑，避免大面积留白。不要把小图放大来凑尺寸。"]],
      ["背景不是纯白。", "图片小于1500像素，无法放大。", "产品周围留白太多。", "主图上有 Logo 或促销文字。"]] },
  { slug: "ebay-photo-requirements", rule: "ebay",
    en: ["eBay Photo Requirements (2026): 500px minimum, 1600px recommended | Free checker",
      "eBay picture policy in plain words: at least 500px on the longest side, 1600x1600 recommended, no borders, text or watermarks, up to 12MB. Check your photos free.",
      "eBay photo requirements (2026)",
      "eBay's picture policy applies to every listing. Breaking it can get a listing removed; graphics and watermarks can also hurt placement in search.",
      [["Size", "At least 500px on the longest side; about 1600 × 1600 recommended."],
       ["Background", "Not required, but an uncluttered white or neutral background is recommended."],
       ["File", "JPEG, PNG, GIF, TIFF, BMP, WEBP, HEIC or AVIF, up to 12 MB each, up to 24 photos."],
       ["Not allowed", "Borders, added text, artwork or marketing material, and watermarks of any kind. Stock photos can't be used for used items."]],
      ["Adding a shop logo or watermark.", "Borders or \"free shipping\" text on photos.", "Tiny images that blur when zoomed."]] },
  { slug: "etsy-photo-requirements", rule: "etsy",
    en: ["Etsy Listing Photo Requirements (2026): 2000px recommended, 635px minimum | Free checker",
      "Etsy listing photo rules: at least 2000px recommended, first photo at least 635px wide and tall, landscape or square, one unedited photo required. Check your photos free.",
      "Etsy listing photo requirements (2026)",
      "Etsy's photo rules are about size and honesty: photos must show exactly what the buyer gets.",
      [["Size", "At least 2000px wide and tall recommended. The first photo should be at least 635px in both directions, or it may show lower in search."],
       ["Shape", "First photo landscape or square; leave room so it can be cropped to square, portrait and landscape thumbnails."],
       ["File", "JPG, GIF, PNG, SVG or HEIC. Transparent PNGs show black; files over 1MB may upload slowly."],
       ["Authenticity", "Each listing needs at least one unedited photo of the real item. Editing (including AI) is fine for lighting or backgrounds, but not to hide flaws or change how the item looks."]],
      ["Transparent PNGs that turn black on Etsy.", "First photo under 635px.", "Tight square crops that get cut off in thumbnails."]] },
  { slug: "pure-white-background", zh: "zh-pure-white-background", rule: "amazon",
    en: ["How to Make a Product Photo Background Pure White (RGB 255) | Free tool",
      "Why your 'white' background fails Amazon and Walmart, and how to make it exactly RGB 255 in one click, free, in your browser.",
      "How to make a product photo background pure white (255)",
      "Amazon and Walmart require the main image background to be exactly RGB 255, 255, 255. Most \"white\" backgrounds from a studio, phone or background remover are really 245–254, which the eye can't see but the marketplace can.",
      [["1. Check it", "Drop your photo into the checker. It reports the darkest background value and paints off-white pixels red, so you can see the problem."],
       ["2. Fix it", "Press \"Fix it\". The light background around the product is set to exactly 255, the image is padded to a square, and the product is scaled to fill the frame."],
       ["3. Verify it", "The fixed file is re-checked after saving, because JPEG compression can shift whites. Download one image or all of them as a ZIP."],
       ["In Photoshop instead", "Select the background, fill it with #FFFFFF, then check the corners with the colour picker before exporting."]],
      ["Trusting your eyes: 252 and 255 look the same on screen.", "Shadows under the product turning into a grey band.", "Background removers leaving a soft grey halo."]],
    zhc: ["如何把产品图背景变成纯白（RGB 255）| 免费工具",
      "为什么你的“白底”过不了亚马逊和沃尔玛的审核，以及如何在浏览器里一键免费变成正好 RGB 255。",
      "如何把产品图背景变成纯白（255）",
      "亚马逊和沃尔玛要求主图背景正好是 RGB 255, 255, 255。摄影棚、手机或抠图工具出来的“白底”大多其实是245到254，肉眼看不出来，但平台能检测出来。",
      [["1. 检测", "把图片拖进检测工具。它会显示背景最暗的数值，并把不够白的像素标成红色，问题一目了然。"],
       ["2. 修复", "点击“Fix it”。产品周围的浅色背景会被设为正好255，图片补成正方形，产品缩放到合适占比。"],
       ["3. 复查", "保存后会重新检测一次，因为 JPEG 压缩可能让白色变暗。可以单张下载，也可以打包 ZIP 全部下载。"],
       ["用 Photoshop 的话", "选中背景，填充 #FFFFFF，导出前用吸管检查四个角。"]],
      ["相信肉眼：252和255在屏幕上看起来一样。", "产品下方的阴影变成一条灰带。", "抠图工具留下一圈灰边。"]] },
];

const page = (lang, slug, alt, rule, [title, desc, h1, intro, rows, mistakes]) => {
  const t = T[lang], href = `./?rule=${rule}`;
  const altLink = alt ? `<link rel="alternate" hreflang="${lang === "en" ? "zh" : "en"}" href="${BASE}${alt}.html">` : "";
  return `<!DOCTYPE html>
<html lang="${lang === "zh" ? "zh-CN" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><meta name="description" content="${desc}">
<link rel="canonical" href="${BASE}${slug}.html">${altLink}
<style>body{margin:0;font:16px/1.6 system-ui,sans-serif;color:#14171f;background:#f6f7f9}main{max-width:760px;margin:0 auto;padding:40px 20px}
h1{font-size:1.9rem;line-height:1.2;letter-spacing:-.02em}table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e3e6ec}
td,th{padding:10px 12px;border-bottom:1px solid #e3e6ec;text-align:left;vertical-align:top}th{width:32%;color:#5b6475;font-weight:600}
.cta{display:inline-block;margin:18px 0;background:#3b5bfd;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:600}
.muted{color:#5b6475;font-size:.9rem}nav{font-size:.9rem}nav a{color:#3b5bfd}</style></head><body><main>
<nav><a href="./">Product Image Checker</a>${alt ? ` · <a href="${alt}.html">${t.other}</a>` : ""}</nav>
<h1>${h1}</h1><p>${intro}</p>
<a class="cta" href="${href}">${t.cta}</a>
<h2>${t.rules}</h2><table>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join("")}</table>
<h2>${t.mistakes}</h2><ul>${mistakes.map(m => `<li>${m}</li>`).join("")}</ul>
<a class="cta" href="${href}">${t.cta2}</a>
<p class="muted">${t.foot}</p>
</main></body></html>`;
};

const urls = [""];
for (const p of P) {
  fs.writeFileSync(`${p.slug}.html`, page("en", p.slug, p.zh, p.rule, p.en)); urls.push(`${p.slug}.html`);
  if (p.zh) { fs.writeFileSync(`${p.zh}.html`, page("zh", p.zh, p.slug, p.rule, p.zhc)); urls.push(`${p.zh}.html`); }
}
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${BASE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
fs.writeFileSync("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n`);
console.log(`${urls.length - 1} pages written`);
