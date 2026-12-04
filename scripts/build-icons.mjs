import sharp from "sharp";
import { mkdir } from "node:fs/promises";

// Keep the installed mark inside the central safe zone for maskable icons.
function mark(maskable) {
  const size = maskable ? 280 : 364;
  const side = (512 - size) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="${maskable ? 0 : 92}" fill="#101318"/>
    <rect x="${side}" y="${side}" width="${size}" height="${size}" rx="64" fill="#89e3d3"/>
    <g fill="none" stroke="#0c2421" stroke-width="17" stroke-linecap="round" stroke-linejoin="round">
      <path d="M169 238h174v90a15 15 0 0 1-15 15H184a15 15 0 0 1-15-15z"/>
      <path d="m169 238-5-36 162-37a14 14 0 0 1 17 11l5 25z M202 194l29 30 M261 180l29 31"/>
      <path d="m239 266 43 24-43 24z" fill="#0c2421" stroke-width="9"/>
    </g>
  </svg>`);
}
async function run() {
  await mkdir("public/icons", { recursive: true });
  await Promise.all([
    sharp(mark(false)).resize(192).png().toFile("public/icons/icon-192.png"),
    sharp(mark(false)).resize(512).png().toFile("public/icons/icon-512.png"),
    sharp(mark(false)).resize(180).png().toFile("src/app/apple-icon.png"),
    sharp(mark(false)).resize(96).png().toFile("src/app/icon.png"),
    sharp(mark(true)).resize(512).png().toFile("public/icons/maskable-512.png"),
  ]);
}
run().catch(error => { console.error(error); process.exitCode = 1; });
