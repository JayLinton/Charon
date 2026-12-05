// Vendor the exact Google Fonts served to ferry.html so the desktop build is offline
// and rasterizes identically to the prototype.
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const url =
  "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap";
const css = await (await fetch(url, { headers: { "User-Agent": UA } })).text();

const outDir = "src/assets/fonts";
await mkdir(outDir, { recursive: true });

const files = new Map(); // remote url -> local relative url
const blocks = css.match(/\/\*[^*]+\*\/\s*@font-face\s*\{[^}]+\}/g) || [];
let out = "/* Exact Google Fonts files used by ferry.html (vendored for offline parity). */\n\n";

for (const block of blocks) {
  const family = /font-family:\s*'([^']+)'/.exec(block)?.[1] ?? "font";
  const weight = /font-weight:\s*(\d+)/.exec(block)?.[1] ?? "400";
  const subset = /\/\*\s*([^*]+?)\s*\*\//.exec(block)?.[1] ?? "latin";
  const remote = /src:\s*url\((https:[^)]+)\)/.exec(block)?.[1];
  if (!remote) continue;

  if (!files.has(remote)) {
    const slug = `${family.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${subset.replace(/[^a-z0-9]+/g, "-")}-${weight}`;
    const name = `${slug}-${createHash("sha1").update(remote).digest("hex").slice(0, 8)}.woff2`;
    const res = await fetch(remote, { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`${res.status} ${remote}`);
    await writeFile(`${outDir}/${name}`, Buffer.from(await res.arrayBuffer()));
    files.set(remote, `../assets/fonts/${name}`);
  }

  out += block.replace(remote, files.get(remote)) + "\n\n";
}

await writeFile("src/styles/fonts.css", out);
console.log(`wrote ${files.size} font files and src/styles/fonts.css`);
