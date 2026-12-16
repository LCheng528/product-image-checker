# Product Image Checker

Checks product photos against marketplace main-image rules (Amazon, Walmart, TikTok Shop, Temu, eBay, Etsy) and fixes the common failures, entirely in the browser.

**Live:** https://imagecheck.forgelab.com.au/

![Product Image Checker: a sweater photo passing Amazon's pure-white background check](docs/screenshot.jpg)

This repo holds the checking and fixing engine. The live product also has a landing page and an optional paid AI background-removal service, which are kept in a private repo.

## What the engine does
- **Check:** reads every pixel. Pure white background (RGB 255), product fill, size, aspect ratio, file size and type, per marketplace.
- **Show:** marks off-white background pixels so the seller sees exactly what fails.
- **Fix:** whitens a near-white background, squares the canvas, scales the product to the target fill, then re-checks.
- **Batch:** zips many fixed images for one download.

## Files
| File | Role |
|---|---|
| `checks.js` | Rule definitions per marketplace and the pixel checks |
| `worker.js` | Web Worker that runs checks and fixes off the main thread |
| `zip.js` | Minimal ZIP writer for batch downloads |
| `test.js` | Node tests for the checks and the fixer |
| `RULES.md` | Each marketplace rule with its official source |

Plain JavaScript. No framework, no dependencies.

## Run the tests
```
node test.js
```

## Limits
- The free fix works on light, near-white backgrounds. Coloured or busy backgrounds need background removal.
- A pre-check of measurable rules, not a guarantee of marketplace approval.
