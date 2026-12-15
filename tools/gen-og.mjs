// The share image of a part page: a 1200 x 630 card with the part's name and
// its die map, drawn from the same data as the page.
//
//   import { ogSvg } from "./gen-og.mjs"   -- gen-static.mjs writes og/<id>.svg
//   node tools/gen-og.mjs --png             -- render every og/<id>.svg to
//                                              og/<id>.png (headless Chromium)
//
// The SVG is the source and is checked like every generated file; the PNG is
// what og:image points at, because link previews do not read SVG. Re-render
// the PNGs whenever gen-static rewrites an SVG.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const OG_W = 1200, OG_H = 630;

// Light-theme tokens, read from the site's own theme.css (first value wins).
const css = readFileSync(join(ROOT, "assets/theme.css"), "utf8");
const tok = (name, fallback) => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  return m ? m[1] : fallback;
};
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const svgHash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);

export function ogSvg(part) {
  const map = part.dieMap || (part.dieMaps && part.dieMaps[0]);
  const vendorInk = tok(`v-${part.vendorKey}`, "#1f6feb");
  const ground = tok("n1", "#f7f8f9"), ink = tok("n14", "#1a1d21"), dim = tok("n8", "#586069"), line = tok("n3", "#e3e6ea");
  const sub = part.die && part.die !== part.arch ? `${part.arch} · ${part.die}` : part.arch;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_W}" height="${OG_H}" viewBox="0 0 ${OG_W} ${OG_H}">`,
    `<rect width="${OG_W}" height="${OG_H}" fill="${ground}"/>`,
    `<rect x="0" y="0" width="${OG_W}" height="10" fill="${vendorInk}"/>`,
    `<g font-family="Liberation Sans, Arial, Helvetica, DejaVu Sans, sans-serif">`,
    `<text x="60" y="78" font-size="24" font-weight="700" fill="${vendorInk}" letter-spacing="2">${esc(part.vendor.toUpperCase())}</text>`,
    `<text x="60" y="140" font-size="${part.name.length > 26 ? 50 : 60}" font-weight="700" fill="${ink}">${esc(part.name)}</text>`,
    `<text x="60" y="186" font-size="28" fill="${dim}">${esc(sub)}</text>`,
  ];
  // The die map, scaled into the lower band and centred.
  if (map) {
    const box = { x: 60, y: 220, w: OG_W - 120, h: 330 };
    const cw = map.cell || 46, ch = map.cellH || cw;
    const s = Math.min(box.w / (map.cols * cw), box.h / (map.rows * ch));
    const ox = box.x + (box.w - map.cols * cw * s) / 2, oy = box.y + (box.h - map.rows * ch * s) / 2;
    const gap = Math.max(1, 3 * s);
    out.push(`<rect x="${box.x - 12}" y="${box.y - 12}" width="${box.w + 24}" height="${box.h + 24}" rx="14" fill="#ffffff" stroke="${line}"/>`);
    for (const g of map.groups || []) {
      out.push(`<rect x="${(ox + (g.x0 - 0.1) * cw * s).toFixed(1)}" y="${(oy + (g.y0 - 0.1) * ch * s).toFixed(1)}" `
        + `width="${((g.x1 - g.x0 + 1.2) * cw * s).toFixed(1)}" height="${((g.y1 - g.y0 + 1.2) * ch * s).toFixed(1)}" `
        + `rx="6" fill="none" stroke="${dim}" stroke-dasharray="6 4"/>`);
    }
    for (const t of map.tiles) {
      const x = ox + t.x * cw * s + gap / 2, y = oy + t.y * ch * s + gap / 2;
      const w = (t.w || 1) * cw * s - gap, h = (t.h || 1) * ch * s - gap;
      if (w <= 0 || h <= 0) continue;
      out.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(4, w / 4).toFixed(1)}" `
        + `fill="${tok(`k-${t.kind}-bg`, "#eef0f4")}" stroke="${tok(`k-${t.kind}-ink`, "#4a525e")}" stroke-width="${Math.max(1, 1.6 * s).toFixed(1)}"/>`);
    }
  }
  out.push(
    `<text x="60" y="${OG_H - 26}" font-size="22" fill="${dim}">Logical floorplan, not a die photo</text>`,
    `<text x="${OG_W - 60}" y="${OG_H - 26}" font-size="22" font-weight="700" fill="${ink}" text-anchor="end">arch.hw.gaema.ai</text>`,
    `</g>`, `</svg>`, "");
  return out.join("\n");
}

// --png: every og/*.svg whose PNG is missing or older, rendered at 1200 x 630.
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  if (!process.argv.includes("--png")) { console.error("usage: gen-og.mjs --png [--all]"); process.exit(2); }
  const all = process.argv.includes("--all");
  const dir = join(ROOT, "og");
  mkdirSync(dir, { recursive: true });
  const browser = process.env.CHROMIUM || "chromium";
  let n = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".svg")).sort()) {
    const svg = join(dir, f), png = svg.replace(/\.svg$/, ".png");
    if (!all && existsSync(png) && statSync(png).mtimeMs >= statSync(svg).mtimeMs) continue;
    execFileSync(browser, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
      "--default-background-color=00000000", `--window-size=${OG_W},${OG_H}`, `--screenshot=${png}`,
      pathToFileURL(svg).href], { stdio: "ignore", timeout: 60000 });
    if (!existsSync(png)) throw new Error(`no PNG written for ${f}`);
    n++;
    console.log(`wrote og/${f.replace(/\.svg$/, ".png")} (${statSync(png).size} bytes)`);
  }
  // What each PNG was rendered from, so gen-static --check can tell a stale one.
  const manifest = Object.fromEntries(readdirSync(dir).filter((x) => x.endsWith(".svg")).sort()
    .filter((x) => existsSync(join(dir, x.replace(/\.svg$/, ".png"))))
    .map((x) => [`og/${x}`, svgHash(readFileSync(join(dir, x), "utf8"))]));
  writeFileSync(join(dir, "rendered.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`${n} rendered`);
}
