// Prepares the home page's photographs and surface textures for the web.
//
//   node site/scripts/storyline-images.mjs <originals> <draft-assets> [name …]
//
// <originals> holds the full-size photographs (ablage.jpg, siegeln.jpg, tex-ton.jpg, ...);
// <draft-assets> holds the draft's prepared copies of pictures that have no original here
// (action, tools, austausch, einsatz, history, the portrait, the crane cutouts). Neither folder
// is part of the repository. The results go to site/public/storyline/ and are committed:
// a JPEG and an AVIF at every width the page asks for, cut the way the approved draft cuts them.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

// sharp comes with Ardo, which already uses it for its own images.
const ardo = createRequire(import.meta.url).resolve("ardo/package.json");
const sharp = createRequire(ardo)("sharp");

const [originals, draftAssets, ...only] = process.argv.slice(2);
if (!originals || !draftAssets) {
  console.error("usage: storyline-images.mjs <originals> <draft-assets>");
  process.exit(1);
}
const out = resolve(import.meta.dirname, "../public/storyline");
mkdirSync(out, { recursive: true });

/** Crops are in original pixels and match the draft's prepared copies. */
const PHOTOS = [
  {
    name: "ablage",
    src: "ablage.jpg",
    widths: [760],
    crop: { left: 752, top: 0, width: 1744, height: 1664 },
  },
  { name: "anderswo", src: "anderswo.jpg", widths: [1100, 2000] },
  { name: "ankunft", src: "ankunft.jpg", widths: [1100, 2000] },
  { name: "feierabend", src: "feierabend.jpg", widths: [800] },
  { name: "lehrling", src: "lehrling.jpg", widths: [1100] },
  {
    name: "siegeln-haende",
    src: "siegeln.jpg",
    widths: [1100, 1660],
    crop: { left: 692, top: 612, width: 1652, height: 1036 },
  },
  { name: "traeger", src: "traeger.jpg", widths: [1100, 2000] },
  { name: "ueberfahrt", src: "ueberfahrt.jpg", widths: [1100, 2000] },
  { name: "uebergabe", src: "uebergabe.jpg", widths: [1100] },
  // The framework and comparison pages (Nano Banana 3, December 2026).
  { name: "faden", src: "faden.jpg", widths: [1100] },
  {
    name: "pruefung",
    src: "pruefung.jpg",
    widths: [1100],
    crop: { left: 136, top: 0, width: 2448, height: 1530 },
  },
  { name: "waage", src: "waage.jpg", widths: [1100, 2000] },
  { name: "zwei-spindeln", src: "zwei-spindeln.jpg", widths: [1100] },
];
/** Seamless tiles under a color overlay; one size each, as in the draft. */
const TEXTURES = [
  { name: "kalkstein", src: "tex-kalkstein.jpg", width: 1024 },
  { name: "ton", src: "tex-ton.jpg", width: 768 },
  { name: "wachs", src: "tex-wachs.jpg", width: 1024 },
  { name: "gruen", src: "tex-gruen.jpg", width: 640 },
  { name: "papyrus", src: "tex-papyrus.jpg", width: 1024 },
];
/** Pictures that exist only as the draft's prepared copies. */
const PREPARED = [
  "action-1100.jpg",
  "action-2000.jpg",
  "austausch-1100.jpg",
  "einsatz-1100.jpg",
  "einsatz-2000.jpg",
  "history-1100.jpg",
  "sebastian-werner-320.jpg",
  "sebastian-werner-448.jpg",
  "tools-1100.jpg",
];
const CUTOUTS = [
  "crane-1-blue.png",
  "crane-1-light.png",
  "crane-2-blue.png",
  "crane-2-light.png",
  "crane-3-blue.png",
  "crane-4-light.png",
];

async function write(pipeline, base) {
  await pipeline
    .clone()
    .jpeg({ quality: 82, progressive: true, mozjpeg: true })
    .toFile(`${base}.jpg`);
  await pipeline.clone().avif({ quality: 52, effort: 6 }).toFile(`${base}.avif`);
}

/* Names given after the two folders write only those photographs, from <originals>. */
if (only.length > 0) {
  for (const photo of PHOTOS.filter(({ name }) => only.includes(name))) {
    for (const width of photo.widths) {
      let image = sharp(join(originals, photo.src)).rotate();
      if (photo.crop) image = image.extract(photo.crop);
      await write(image.resize({ width }), join(out, `${photo.name}-${width}`));
    }
  }
  console.log(`${only.join(", ")} written to ${out}`);
  process.exit(0);
}

for (const photo of PHOTOS) {
  for (const width of photo.widths) {
    let image = sharp(join(originals, photo.src)).rotate();
    if (photo.crop) image = image.extract(photo.crop);
    await write(image.resize({ width }), join(out, `${photo.name}-${width}`));
  }
}
for (const texture of TEXTURES) {
  const image = sharp(join(originals, texture.src)).resize({ width: texture.width });
  await image.jpeg({ quality: 80, mozjpeg: true }).toFile(join(out, `${texture.name}.jpg`));
}
for (const file of PREPARED) {
  const base = join(out, file.replace(/\.jpg$/u, ""));
  copyFileSync(join(draftAssets, file), `${base}.jpg`);
  await sharp(join(draftAssets, file)).avif({ quality: 52, effort: 6 }).toFile(`${base}.avif`);
}
for (const file of CUTOUTS) copyFileSync(join(draftAssets, file), join(out, file));
console.log(`storyline images written to ${out}`);
