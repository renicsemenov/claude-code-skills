# Mode: gallery — screenshots → one HTML evidence page

For UAT sign-off, bug evidence or a demo: someone clicks through the screens without installing anything.

## Build

1. Take a folder of images (png/jpg/webp). Sort by name (prefix `01-`, `02-` to control order); the file name
   minus extension becomes the caption (`03-checkout-error.png` → "checkout error").
2. Write **one self-contained HTML file** with a small script (Node or Python, stdlib only) that inlines every
   image as a base64 data URI — no external files, CDNs or fonts, so it works offline and as an Artifact.
3. Page layout:
   - header: title, date, environment, build, one-line verdict if there is one
   - responsive grid of thumbnails with captions
   - click → fullscreen slideshow: ←/→ keys, Esc to close, counter `3 / 12`, caption visible
   - optional status chip per image (pass / fail / note) from a `captions.json` next to the images
4. Keep it light: if the folder is over ~20 MB, downscale images first (`sips -Z 1600` on macOS) and say so.

## Before sharing

- **Look at every image** for secrets and personal data (emails, tokens in URLs, names) — mask or drop them.
  The gallery is a file people forward.
- Open the HTML yourself once: images load, slideshow keys work, nothing broken.
- Keep the generator script in the project (or scratch) — not the generated HTML in git unless asked.
