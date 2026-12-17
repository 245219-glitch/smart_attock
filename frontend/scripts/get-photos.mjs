// Saves every photo to public/photos, so the site works offline and loads faster.
// Run once:  npm run photos      (run again if some were skipped: it only fetches what is missing)
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { HERO, PHOTOS, remoteUrl } from "../src/photos.js";

const folder = new URL("../public/photos/", import.meta.url);
await mkdir(folder, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;

for (const [photo, width] of [[HERO, 1920], ...Object.values(PHOTOS).map((p) => [p, 960])]) {
  const target = new URL(`${photo.slug}.jpg`, folder);
  if (existsSync(target)) continue;
  let saved = false;
  for (let attempt = 1; attempt <= 3 && !saved; attempt++) {
    await wait(attempt === 1 ? 2000 : 20000);              // Wikimedia asks for gentle, unhurried requests
    try {
      const res = await fetch(remoteUrl(photo, width), { headers: { "User-Agent": "SmartAttock/2.1 (student project)" } });
      if (res.ok && res.headers.get("content-type")?.startsWith("image/")) {
        await writeFile(target, Buffer.from(await res.arrayBuffer()));
        saved = true;
      }
    } catch { /* offline or interrupted: try again */ }
  }
  console.log(saved ? "saved  " : "skipped", photo.slug);
  if (!saved) failed++;
}
console.log(failed ? `${failed} skipped. Run "npm run photos" again later.` : "All photos are in public/photos.");
