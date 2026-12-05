import sharp from "sharp";
import { mkdir, readFile } from "node:fs/promises";

async function run() {
  await mkdir("public/icons", { recursive: true });
  const mark = await readFile("public/brand-mark.svg");
  async function icon(size, maskable, output) {
    const markSize = Math.round(size * (maskable ? .55 : .76));
    const plate = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
      <rect width="${size}" height="${size}" rx="${maskable ? 0 : Math.round(size * .21)}" fill="#14111c"/>
    </svg>`);
    const rendered = await sharp(mark).resize(markSize).png().toBuffer();
    await sharp(plate).composite([{ input: rendered, gravity: "centre" }]).png().toFile(output);
  }
  await Promise.all([
    icon(192, false, "public/icons/icon-192.png"),
    icon(512, false, "public/icons/icon-512.png"),
    icon(512, true, "public/icons/maskable-512.png"),
    icon(180, false, "src/app/apple-icon.png"),
    icon(96, false, "src/app/icon.png"),
  ]);
}

run().catch(error => { console.error(error); process.exitCode = 1; });
