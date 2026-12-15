// Writes the files a reader without JavaScript depends on, from the same
// registry the pages read, so they cannot drift from the site:
//
//   index.html   the card list between the sku-index markers (landing.js
//                replaces it with the full cards once it runs), and the
//                site's WebSite JSON-LD between the page-meta markers
//   sitemap.xml  every page with its own URL; redirect stubs are left out
//   models/      each part's 3D model (<id>.gltf, text) and cad.place tour
//                (<id>.cadtour.json), from tools/gen-3d.mjs
//   llms.txt     a short plain-text index of the site
//   <page>/index.html, for every sitemap page but the home page:
//                a canonical link (and a description if the shell has none)
//                and the page's JSON-LD (TechArticle; a part page's names the
//                accelerator) between the page-meta markers, and its content as
//                plain HTML between the page-static markers -- a part's spec
//                card, or a comparison page's tables. explorer.js and
//                compare.js remove that block once they have built the page.
//                On a shell with no markers yet, the block takes the place of
//                the shell's <noscript> note.
//
// robots.txt is static and is not written here.
//
//   node tools/gen-static.mjs          rewrite the files
//   node tools/gen-static.mjs --check  exit 1 if any of them is out of date
//   node tools/gen-static.mjs --touch  also set every sitemap lastmod to today
//
// A sitemap URL's lastmod moves to today when this run rewrites that page (its
// data or its shell changed); otherwise it keeps the date it has. A new URL
// gets today's date.
// Run with Node 22 or later, from anywhere.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://arch.hw.gaema.ai/";
const START = "<!-- sku-index:start -->";
const END = "<!-- sku-index:end -->";

const args = new Set(process.argv.slice(2));
const CHECK = args.has("--check");
const TOUCH = args.has("--touch");
const TODAY = new Date().toISOString().slice(0, 10);

const META_START = "<!-- page-meta:start -->";
const META_END = "<!-- page-meta:end -->";
const BODY_START = "<!-- page-static:start -->";
const BODY_END = "<!-- page-static:end -->";

const mod = (rel) => import(pathToFileURL(join(ROOT, rel)).href);
const { loadAll, pageHref, specRows, KINDS } = await mod("data/index.js");
const {
  FORMATS, FORMAT_ORDER, FIGURES, UNSTATED, BANDWIDTH, BANDWIDTH_UNIT, SPARSITY, SRC_CLASS,
} = await mod("data/_throughput.js");
const {
  fmtNum, accFor, levelFor, gapText, throughputTitle, throughputLede,
  THROUGHPUT_HEAD, BANDWIDTH_HEAD, UNSTATED_HEAD, BANDWIDTH_LEDE, UNSTATED_LEDE,
  perWattFormats, PER_WATT_TITLE, PER_WATT_LEDE, PER_WATT_HEAD,
} = await mod("assets/compare-rows.js");
const skus = await loadAll();
const { build3d } = await mod("tools/gen-3d.mjs");
const { ogSvg, svgHash, OG_W, OG_H } = await mod("tools/gen-og.mjs");

const esc = (s) => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The first sentence of a card's tagline: one plain line per part.
function firstSentence(text) {
  const m = /^(.*?[.!?])\s+(?=[A-Z])/.exec(text);
  return (m ? m[1] : text).trim();
}

// The same subtitle landing.js puts on a card.
const subtitle = (s) => (s.die && s.die !== s.arch ? s.arch + " · " + s.die : s.arch);

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
  "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
  "seventeen", "eighteen", "nineteen", "twenty"];
const count = (n) => WORDS[n] || String(n);

// Every page with its own URL: an index.html one or two directories down that
// is not a redirect stub (stubs carry robots noindex).
function pages() {
  const found = [];
  const walk = (rel, depth) => {
    for (const ent of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
      if (!ent.isDirectory() || ent.name.startsWith(".")) continue;
      const sub = rel ? `${rel}/${ent.name}` : ent.name;
      const file = join(ROOT, sub, "index.html");
      if (existsSync(file)) {
        const html = readFileSync(file, "utf8");
        if (!/<meta name="robots" content="noindex">/.test(html)) {
          const title = (/<title>(.*?)<\/title>/.exec(html) || [, sub])[1]
            .replace(/ — (arch\.hw\.gaema\.ai|[A-Za-z ]*architecture explorer)$/, "");
          found.push({ path: sub + "/", title });
        }
      }
      if (depth < 2) walk(sub, depth + 1);
    }
  };
  walk("", 1);
  return found;
}

const all = pages();
const skuPaths = new Set(skus.map(pageHref));
const others = all.filter((p) => !skuPaths.has(p.path)).sort((a, b) => a.path.localeCompare(b.path));
for (const s of skus) {
  if (!all.some((p) => p.path === pageHref(s))) throw new Error(`no page shell for ${s.id} at ${pageHref(s)}`);
}

// index.html: the static card list.
function cardsHtml() {
  const lines = skus.map((s) =>
    `    <a class="card" href="${esc(pageHref(s))}" style="--card-accent: var(--v-${esc(s.vendorKey)})">`
    + `<span class="vendor">${esc(s.vendor)}</span>`
    + `<h3>${esc(s.name)}</h3>`
    + `<p class="arch">${esc(subtitle(s))}</p>`
    + `<p class="blurb">${esc(firstSentence(s.tagline))}</p></a>`);
  return `${START}\n${lines.join("\n")}\n    ${END}`;
}

// The landing page's counts and vendor list follow the registry, so adding a
// part never leaves "fifteen" or a missing vendor in hand-written prose.
const cap = (w) => w[0].toUpperCase() + w.slice(1);
function listWords(xs) {
  return xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " or " + xs[xs.length - 1];
}
const VENDORS = [...new Set(skus.map((s) => s.vendor))].sort((x, y) => x.localeCompare(y));
const affiliation = (html, vendors, file) => {
  const re = /not affiliated with [^.<]+\./;
  if (!re.test(html)) throw new Error(`${file}: footer vendor list not found`);
  return html.replace(re, `not affiliated with ${listWords(vendors)}.`);
};
function landingCounts(html) {
  const w = count(skus.length);
  const sub = (h, re, to, what) => {
    if (!re.test(h)) throw new Error(`index.html: ${what} not found`);
    return h.replace(re, to);
  };
  html = sub(html, /<h1>[A-Za-z-]+ AI accelerators, drawn the same way<\/h1>/,
    `<h1>${cap(w)} AI accelerators, drawn the same way</h1>`, "hero heading");
  html = sub(html, /These [a-z-]+ are drawn to one/, `These ${w} are drawn to one`, "hero count");
  html = sub(html, /block diagrams of [a-z-]+ AI accelerators/, `block diagrams of ${w} AI accelerators`, "description count");
  return affiliation(html, VENDORS, "index.html");
}

function indexHtml(current) {
  const a = current.indexOf(START);
  const b = current.indexOf(END);
  if (a < 0 || b < a) throw new Error("index.html: sku-index markers not found");
  const html = landingCounts(current.slice(0, a) + cardsHtml() + current.slice(b + END.length));
  const unmarked = html.replace(new RegExp(`${META_START}[\\s\\S]*?${META_END}`), "");
  const metaRegion = `${META_START}\n${ogTags(unmarked, shellDescription(unmarked), ORIGIN, "website")}\n`
    + `${ldScript(homeLd())}\n${META_END}`;
  return splice(html, META_START, META_END, metaRegion,
    (h) => h.replace(/(\n)(<link rel="stylesheet")/, `$1${metaRegion}\n$2`), "index.html");
}

// sitemap.xml
function sitemap(current, changed) {
  const prior = new Map();
  for (const m of current.matchAll(/<loc>(.*?)<\/loc>\s*<lastmod>(.*?)<\/lastmod>/g)) prior.set(m[1], m[2]);
  const locs = [ORIGIN, ...skus.map((s) => ORIGIN + pageHref(s)), ...others.map((p) => ORIGIN + p.path)];
  const body = locs.map((loc) => {
    const lastmod = (!TOUCH && !changed.has(loc) && prior.get(loc)) || TODAY;
    return `  <url>\n    <loc>${esc(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n`
    + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body.join("\n")}\n</urlset>\n`;
}

// llms.txt
function llms() {
  const vendors = [...new Set(skus.map((s) => s.vendor))];
  const vendorList = vendors.slice(0, -1).join(", ") + " and " + vendors[vendors.length - 1];
  const out = [
    "# arch.hw.gaema.ai",
    "",
    `> Interactive architecture diagrams of ${count(skus.length)} AI accelerators from ${vendorList}, `
      + "each drawn to the same structure: a die map showing where every block sits, and a hierarchy "
      + "that opens from the card down to the unit that does the multiply. Comparison pages set the "
      + "published throughput, memory bandwidth and numeric formats of every part side by side. "
      + "Every figure comes from published specifications; no measurements of our own appear here.",
    "",
    "The diagrams need JavaScript; every page also carries its spec rows, blocks and hierarchy, or "
      + `its tables, as plain HTML. The whole catalogue as one text file: ${ORIGIN}llms-full.txt. `
      + "Part of gaema (https://gaema.ai/llms.txt).",
    "",
    "## Accelerators",
    "",
    ...skus.map((s) => `- [${s.vendor} ${s.name}](${ORIGIN}${pageHref(s)}): ${firstSentence(s.tagline)}`),
    "",
    "## Comparisons",
    "",
    ...others.map((p) => {
      const desc = firstSentence(shellDescription(read(p.path + "index.html")));
      return `- [${capital(p.title)}](${ORIGIN}${p.path})` + (desc ? `: ${desc}` : "");
    }),
    "",
  ];
  return out.join("\n");
}

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// llms-full.txt: every part as plain text -- spec card, specifics, the
// hierarchy as an outline (repeated siblings folded, as on the pages), sources.
function llmsFull() {
  const out = [
    "# arch.hw.gaema.ai — full text",
    "",
    "> Every accelerator on the site: its published spec card and the hierarchy of blocks from the "
      + "card down to the unit that does the multiply. Figures are from published specifications; "
      + "no measurements of our own appear here. A value of — is not published.",
    "",
  ];
  const line = (n) => [n.label, n.count && `— ${n.count}`, n.note && `: ${n.note}`].filter(Boolean).join(" ")
    + (n.specs && n.specs.length ? ` (${n.specs.map(([k, v]) => `${k}: ${v}`).join("; ")})` : "");
  const outline = (node, depth) => {
    for (const { first, rest } of foldRuns(node.children || [], shapeOf)) {
      out.push(`${"  ".repeat(depth)}- ${line(first)}`);
      outline(first, depth + 1);
      if (rest.length) out.push(`${"  ".repeat(depth)}- and ${rest.length} more like it: ${nameList(rest.map((r) => r.label))}`);
    }
  };
  for (const s of skus) {
    out.push(`## ${s.vendor} ${s.name}`, "", `${ORIGIN}${pageHref(s)}`, "", s.tagline, "");
    for (const [k, v] of specRows(s)) out.push(`- ${k}: ${v}`);
    if (s.extra && s.extra.length) {
      out.push("", `${s.arch} specifics:`, "");
      for (const [k, v] of s.extra) out.push(`- ${k}: ${v}`);
    }
    if (s.root) {
      out.push("", "Hierarchy:", "", `- ${line(s.root)}`);
      outline(s.root, 1);
    }
    if (s.sources && s.sources.length) {
      out.push("", "Sources:", "");
      for (const [label, url] of s.sources) out.push(`- ${label}: ${url}`);
    }
    out.push("");
  }
  return out.join("\n");
}

// ---------------------------------------------------------------------------
// Deep pages: the same content the page scripts build, as plain HTML.

const byId = new Map(skus.map((s) => [s.id, s]));
const NOSCRIPT_TAIL = " There is no tracking here and no third-party code &mdash; everything is "
  + "served from this domain.";
// A part page has one exception: its optional 3D view, which opens in cad.place.
const NOSCRIPT_TAIL_PART = " There is no tracking here, and nothing is loaded from another site "
  + "unless you open the 3D view, which is cad.place.";
const VIEWER = "https://cad.place/";
const viewerLink = (s) => `${VIEWER}?src=${encodeURIComponent(`${ORIGIN}models/${s.id}.gltf`)}`
  + `&tour=${encodeURIComponent(`${ORIGIN}models/${s.id}.cadtour.json`)}`;

const dl = (rows, id) => `    <dl class="spec-grid"${id ? ` id="${id}"` : ""}>\n`
  + rows.map(([k, v]) => `      <div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("\n")
  + "\n    </dl>";

// The spec card explorer.js renders: name, tagline, the spine, the
// vendor-specific rows and the sources.
// ---------------------------------------------------------------------------
// The hierarchy and the die map as plain markup, for a reader (or a crawler)
// without scripting. Both repeat heavily -- R9700 is 1,184 nodes, most of them
// the same WGP -- so a run of siblings with the same shape is written once,
// followed by "and N more like it" with their names.
const shapeOf = (n) => JSON.stringify([n.kind, n.note, n.specs, n.count,
  (n.children || []).map(shapeOf)]);
function foldRuns(items, shape) {
  const runs = [];
  for (const it of items) {
    const k = shape(it);
    const last = runs[runs.length - 1];
    if (last && last.k === k) last.rest.push(it);
    else runs.push({ k, first: it, rest: [] });
  }
  return runs;
}
const nameList = (xs, max = 12) => xs.length <= max ? xs.join(", ")
  : `${xs.slice(0, max).join(", ")} … ${xs[xs.length - 1]}`;
function nodeText(n) {
  const bits = [`<strong>${esc(n.label)}</strong>`];
  if (n.kind && KINDS[n.kind]) bits.push(`<small>${esc(KINDS[n.kind])}</small>`);
  let s = bits.join(" ");
  if (n.count) s += ` — ${esc(n.count)}`;
  if (n.note) s += `: ${esc(n.note)}`;
  if (n.specs && n.specs.length) s += ` <small>(${n.specs.map(([k, v]) => `${esc(k)}: ${esc(v)}`).join("; ")})</small>`;
  return s;
}
function hierHtml(node, depth) {
  const kids = node.children || [];
  if (!kids.length) return "";
  const pad = "    " + "  ".repeat(depth);
  const li = foldRuns(kids, shapeOf).map(({ first, rest }) => {
    let s = `${pad}  <li>${nodeText(first)}`;
    const sub = hierHtml(first, depth + 2);
    if (sub) s += `\n${sub}\n${pad}  `;
    if (rest.length) s += `<p class="fold">and ${rest.length} more like it: ${esc(nameList(rest.map((r) => r.label)))}</p>`;
    return s + "</li>";
  });
  return `${pad}<ul>\n${li.join("\n")}\n${pad}</ul>`;
}
function tilesHtml(map) {
  // Group identical blocks (same label, kind, detail and specs), keep the order
  // of first appearance, and say how many there are.
  const groups = new Map();
  for (const t of map.tiles) {
    const k = JSON.stringify([t.label, t.kind, t.detail, t.specs]);
    if (!groups.has(k)) groups.set(k, { t, subs: [] });
    groups.get(k).subs.push(t.sub || "");
  }
  const li = [...groups.values()].map(({ t, subs }) => {
    let s = `<strong>${esc(t.label)}</strong>`;
    if (subs.length > 1) s += ` ×${subs.length}`;
    else if (t.sub) s += ` · ${esc(t.sub)}`;
    s += ` <small>${esc(KINDS[t.kind] || t.kind)}</small>`;
    if (t.detail) s += `: ${esc(t.detail)}`;
    if (t.specs && t.specs.length) s += ` <small>(${t.specs.map(([k, v]) => `${esc(k)}: ${esc(v)}`).join("; ")})</small>`;
    return `      <li>${s}</li>`;
  });
  const head = `    <h3>${esc(map.title || "Die map")}</h3>`
    + (map.lede ? `\n    <p>${esc(map.lede)}</p>` : "");
  const notes = [map.interconnect, map.note].filter(Boolean).map((p) => `    <p class="note">${esc(p)}</p>`);
  return [head, `    <ul class="tile-list">\n${li.join("\n")}\n    </ul>`, ...notes].join("\n");
}

function skuBlock(s) {
  const out = [
    `    <h1>${esc(s.name)}</h1>`,
    `    <p>${esc(s.vendor)} · ${esc(subtitle(s))}</p>`,
    `    <p>${esc(s.tagline)}</p>`,
    dl(specRows(s)),
  ];
  if (s.extra && s.extra.length) {
    out.push(`    <h2 class="section-h sub">${esc(s.arch)} specifics</h2>`, dl(s.extra));
  }
  if (s.dieNote) out.push(`    <p class="note">${esc(s.dieNote)}</p>`);
  const maps = [].concat(s.dieMap || [], s.dieMaps || []);
  if (maps.length) {
    out.push(`    <h2 class="section-h">${maps.length > 1 ? "Maps" : "Die map"} — the blocks</h2>`, ...maps.map(tilesHtml),
      `    <p><a href="${esc(viewerLink(s))}" rel="noopener">The same floorplan in 3D, with a guided tour, in cad.place</a> `
      + `<small>(a viewer on another site; logical, not a die photo)</small></p>`);
  }
  if (s.root) {
    out.push(`    <h2 class="section-h">Hierarchy — what is inside what</h2>`,
      `    <p>${nodeText(s.root)}</p>`, hierHtml(s.root, 0));
  }
  if (s.sources && s.sources.length) {
    out.push(`    <div class="sources"><h2>Sources</h2><ul>`
      + s.sources.map(([label, url]) => `<li><a href="${esc(url)}" rel="noopener">${esc(label)}</a></li>`).join("")
      + `</ul></div>`);
  }
  return {
    noscript: "<strong>The diagrams need JavaScript.</strong> The die map and the hierarchy "
      + "are drawn in the browser from the same data module as the text below; with "
      + "scripting off, the same blocks are listed instead." + NOSCRIPT_TAIL_PART,
    body: out.join("\n"),
    description: firstSentence(s.tagline),
  };
}

// The source cell compare.js draws, as text and a link.
function srcHtml(src, sku, base) {
  if (src.cls === "site") {
    return `<a href="${esc(base + pageHref(sku))}">on this site</a> <small>· ${esc(SRC_CLASS.site)}</small>`;
  }
  const a = `<a href="${esc(src.href)}" rel="noopener">${esc(src.text)}</a>`;
  if (src.cls === "derived") return `${a} <small>· ${esc(src.formula)} — ${esc(SRC_CLASS.derived)}</small>`;
  return `${a} <small>· ${esc(SRC_CLASS.vendor)}</small>`;
}

const tr = (cells) => "        <tr>" + cells.join("") + "</tr>";
const td = (html, attrs = "") => `<td${attrs}>${html}</td>`;

function tableHtml(head, rows) {
  return `    <div class="scroll-x"><table class="matrix">\n`
    + `      <thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>\n`
    + `      <tbody>\n${rows.join("\n")}\n      </tbody>\n    </table></div>`;
}

const sectionHtml = (title, lede, inner) => `    <section class="block">\n`
  + `    <h2>${esc(title)}</h2>\n`
  + (lede ? `    <p class="lede">${esc(lede)}</p>\n` : "")
  + `${inner}\n    </section>`;

// compare.js throughputBlock, without the bars (the table holds the same rows).
function throughputHtml(cls, formats, base) {
  return formats.map((fk) => {
    const figs = FIGURES.filter((f) => f.cls === cls && f.format === fk);
    const rows = [];
    const gaps = new Map();
    for (const sku of skus) {
      const mine = figs.filter((f) => f.sku === sku.id);
      const acc = accFor(sku.id, fk);
      if (!mine.length) {
        const why = gapText(cls, levelFor(sku.id, fk));
        if (!gaps.has(why)) gaps.set(why, []);
        gaps.get(why).push(sku);
        continue;
      }
      for (const f of mine) {
        rows.push(tr([`<th><a href="${esc(base + pageHref(sku))}">${esc(sku.name)}</a></th>`, td(esc(sku.vendor)),
          td(esc(f.quoted || FORMATS[fk].label)),
          td(esc(f.acc || acc || (cls === "vector" ? "vector lanes" : "—"))),
          td(esc(SPARSITY[f.sparsity].label)),
          td(esc(fmtNum(f.value) + " " + f.unit)),
          td(srcHtml(f.src, sku, base))]));
        rows.push(tr([td(esc(f.basis), ' colspan="7"')]));
      }
    }
    for (const [why, parts] of gaps) {
      rows.push(tr([`<th colspan="7">${esc(why)} — `
        + `${parts.map((s) => `<a href="${esc(base + pageHref(s))}">${esc(s.name)}</a>`).join(", ")}</th>`]));
    }
    return sectionHtml(throughputTitle(cls, fk), throughputLede(cls, fk, figs.length > 0),
      tableHtml(THROUGHPUT_HEAD, rows));
  });
}

function bandwidthHtml(base) {
  const rows = [];
  for (const b of BANDWIDTH) {
    const sku = byId.get(b.sku);
    rows.push(tr([`<th><a href="${esc(base + pageHref(sku))}">${esc(sku.name)}</a></th>`, td(esc(sku.vendor)),
      td(esc(sku.compare["Memory"] || "—")), td(esc(b.scope)),
      td(esc(fmtNum(b.value) + " " + BANDWIDTH_UNIT)), td(srcHtml(b.src, sku, base))]));
    rows.push(tr([td(esc(b.basis), ' colspan="6"')]));
  }
  return [sectionHtml("Memory bandwidth", BANDWIDTH_LEDE, tableHtml(BANDWIDTH_HEAD, rows))];
}

function perWattHtml(base) {
  return perWattFormats(skus).map(({ format, rows }) => sectionHtml(
    `${PER_WATT_TITLE} — ${FORMATS[format].label}`, PER_WATT_LEDE,
    tableHtml(PER_WATT_HEAD, rows.map((r) => tr([
      `<th><a href="${esc(base + pageHref(r.sku))}">${esc(r.sku.name)}</a></th>`, td(esc(r.sku.vendor)),
      td(esc(r.f.acc || accFor(r.sku.id, format) || "—")),
      td(esc(fmtNum(r.f.value) + " " + r.f.unit)), td(esc(r.watts + " W")),
      td(esc(fmtNum(r.value) + " " + r.unit))])))));
}

function unstatedHtml(base) {
  if (!UNSTATED.length) return [];
  const rows = [];
  for (const u of UNSTATED) {
    const sku = byId.get(u.sku);
    rows.push(tr([`<th><a href="${esc(base + pageHref(sku))}">${esc(sku.name)}</a></th>`, td(esc(u.quoted)),
      td(esc(fmtNum(u.value) + " " + u.unit)), td(srcHtml(u.src, sku, base))]));
    rows.push(tr([td(esc(u.why), ' colspan="4"')]));
  }
  return [sectionHtml("Quoted with no stated basis", UNSTATED_LEDE, tableHtml(UNSTATED_HEAD, rows))];
}

// The same branches as compare.js's entry point.
function compareBlock(path, html, base) {
  const view = (/<body[^>]*\sdata-view="([^"]*)"/.exec(html) || [])[1] || "";
  const format = (/<body[^>]*\sdata-format="([^"]*)"/.exec(html) || [])[1] || "";
  const parts = [];
  let description = null;
  if (format) {
    const f = FORMATS[format];
    if (!f) throw new Error(`${path}: unknown data-format "${format}"`);
    parts.push(`    <p>${esc(f.lede)}</p>`);
    parts.push(...throughputHtml("vector", [format], base), ...throughputHtml("systolic", [format], base));
    description = firstSentence(f.lede);
  } else if (view === "bandwidth") {
    parts.push(...bandwidthHtml(base));
  } else if (view === "vector" || view === "systolic") {
    const present = FORMAT_ORDER.filter((k) => FIGURES.some((f) => f.cls === view && f.format === k));
    parts.push(...throughputHtml(view, present, base));
    if (view === "systolic") parts.push(...unstatedHtml(base), ...perWattHtml(base));
  } else {
    throw new Error(`${path}: not a part page and names no data-view or data-format`);
  }
  return {
    noscript: "<strong>The charts need JavaScript.</strong> The bars are drawn in the browser "
      + "from the same data module as the tables below, so with scripting off only the tables "
      + "are shown." + NOSCRIPT_TAIL,
    body: parts.join("\n"),
    description,
  };
}

// Replace the text between two markers, or insert the marked region where
// `fallback` says if the markers are not there yet.
function splice(html, start, end, region, fallback, file) {
  const a = html.indexOf(start);
  const b = html.indexOf(end);
  if (a >= 0 && b > a) return html.slice(0, a) + region + html.slice(b + end.length);
  if (a >= 0 || b >= 0) throw new Error(`${file}: unpaired ${start} / ${end}`);
  const out = fallback(html);
  if (out === html) throw new Error(`${file}: no place to put ${start}`);
  return out;
}

// ---------------------------------------------------------------------------
// JSON-LD: a type for every page, so a crawler knows a part page describes one
// accelerator and a comparison page compares them, and that both belong to one
// site published by gaema.

const PUBLISHER = { "@type": "Organization", name: "gaema", url: "https://gaema.ai/" };
const WEBSITE = { "@type": "WebSite", name: "arch.hw.gaema.ai", url: ORIGIN, publisher: PUBLISHER };

// "<" is escaped so no string in the data can close the script element.
const ldScript = (obj) => `<script type="application/ld+json">`
  + JSON.stringify({ "@context": "https://schema.org", ...obj }).replace(/</g, "\\u003c")
  + `</script>`;

// Open Graph and Twitter card tags: a link shared in a chat or a feed shows the
// page's own title and description, and a part page also its share image
// (og/<id>.png, rendered from og/<id>.svg by tools/gen-og.mjs --png).
function ogTags(html, description, url, type, image) {
  const title = (/<title>(.*?)<\/title>/.exec(html) || [])[1];
  if (!title) throw new Error(`${url}: no <title>`);
  const raw = title.replace(/&amp;/g, "&");
  return [
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:site_name" content="arch.hw.gaema.ai">`,
    `<meta property="og:title" content="${esc(raw)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    ...(image ? [
      `<meta property="og:image" content="${esc(ORIGIN + image.path)}">`,
      `<meta property="og:image:width" content="${OG_W}">`,
      `<meta property="og:image:height" content="${OG_H}">`,
      `<meta property="og:image:alt" content="${esc(image.alt)}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
    ] : [`<meta name="twitter:card" content="summary">`]),
  ].join("\n");
}

const shellDescription = (html) => {
  const m = /<meta name="description" content="([^"]*)"/.exec(html);
  return m ? m[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") : "";
};

function pageLd(page, sku, description) {
  const base = {
    "@type": "TechArticle",
    url: ORIGIN + page.path,
    description,
    inLanguage: "en",
    isAccessibleForFree: true,
    isPartOf: WEBSITE,
    publisher: PUBLISHER,
  };
  if (!sku) return { ...base, headline: page.title };
  return {
    ...base,
    headline: `${sku.vendor} ${sku.name} architecture`,
    about: {
      "@type": "Product",
      name: `${sku.vendor} ${sku.name}`,
      brand: { "@type": "Brand", name: sku.vendor },
      category: "AI accelerator",
    },
  };
}

function homeLd() {
  return {
    ...WEBSITE,
    description: "Interactive architecture diagrams of AI accelerators, each drawn to the same structure.",
    inLanguage: "en",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: skus.map((s, i) => ({
        "@type": "ListItem", position: i + 1, name: `${s.vendor} ${s.name}`, url: ORIGIN + pageHref(s),
      })),
    },
  };
}

function deepPage(page, current) {
  const file = page.path + "index.html";
  const base = "../".repeat(page.path.split("/").filter(Boolean).length);
  const sku = skus.find((s) => pageHref(s) === page.path);
  const block = sku ? skuBlock(sku) : compareBlock(page.path, current, base);

  // Head: canonical, plus a description only when the shell has none of its own,
  // plus the page's JSON-LD.
  const unmarked = current.replace(
    new RegExp(`${META_START}[\\s\\S]*?${META_END}`), "");
  const meta = [`<link rel="canonical" href="${esc(ORIGIN + page.path)}">`];
  const ownDescription = shellDescription(unmarked);
  if (!ownDescription) {
    if (!block.description) throw new Error(`${file}: no description in the shell and none in the registry`);
    meta.push(`<meta name="description" content="${esc(block.description)}">`);
  }
  meta.push(ogTags(unmarked, ownDescription || block.description, ORIGIN + page.path, "article",
    sku ? { path: `og/${sku.id}.png`, alt: `${sku.name}: its logical floorplan, as drawn on this page` } : null));
  meta.push(ldScript(pageLd(page, sku, ownDescription || block.description)));
  const metaRegion = `${META_START}\n${meta.join("\n")}\n${META_END}`;
  let html = splice(current, META_START, META_END, metaRegion,
    (h) => h.replace(/(\n)(<link rel="stylesheet")/, `$1${metaRegion}\n$2`), file);

  // Body: the shell's noscript note plus the static content.
  const bodyRegion = `${BODY_START}\n`
    + `  <noscript>\n    <p class="load-error">${block.noscript}</p>\n  </noscript>\n`
    + `  <div class="static-page" id="static-page">\n${block.body}\n  </div>\n  ${BODY_END}`;
  html = splice(html, BODY_START, BODY_END, bodyRegion,
    (h) => h.replace(/<noscript>[\s\S]*?<\/noscript>/, bodyRegion), file);

  if (sku) {
    const region = `${SEE_START}\n${seeAlsoHtml(sku, base)}\n  ${SEE_END}`;
    html = splice(html, SEE_START, SEE_END, region,
      (h) => h.replace(/\n<\/main>/, `\n  ${region}\n</main>`), file);
  } else {
    html = affiliation(html, VENDORS, file);
  }
  return [file, html];
}

const read = (f) => (existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), "utf8") : "");

// ---------------------------------------------------------------------------
// Cross-part pages (compare/ and formats/), what each one charts, and which
// parts have a figure on it. A part page links to those, and to the parts that
// share its architecture; the header select lists them all.
const SEE_START = "<!-- see-also:start -->";
const SEE_END = "<!-- see-also:end -->";
const crossPages = others
  .filter((p) => /^(compare|formats)\//.test(p.path))
  .map((p) => {
    const html = read(p.path + "index.html");
    const attr = (k) => (new RegExp(`<body[^>]*\\sdata-${k}="([^"]*)"`).exec(html) || [])[1] || "";
    const view = attr("view");
    const format = attr("format");
    const has = (id) => (format ? FIGURES.some((f) => f.sku === id && f.format === format)
      : view === "bandwidth" ? BANDWIDTH.some((b) => b.sku === id)
      : view === "systolic" ? FIGURES.some((f) => f.sku === id && f.cls === view) || UNSTATED.some((u) => u.sku === id)
      : FIGURES.some((f) => f.sku === id && f.cls === view));
    const label = p.title.replace(/ across parts$/, "");
    return { href: p.path, label, group: p.path.startsWith("formats/") ? "Formats" : "Compare", has };
  });

// "Blackwell" is the GPU inside "Grace Blackwell": a part is kin to another when
// one architecture name contains the other.
const kin = (a, b) => a.id !== b.id && (a.arch.includes(b.arch) || b.arch.includes(a.arch));
function seeAlsoHtml(sku, base) {
  const li = [];
  for (const o of skus.filter((o) => kin(sku, o))) {
    const why = o.die === sku.die ? `same ${o.die} die` : `also ${o.arch.length < sku.arch.length ? o.arch : sku.arch}`;
    li.push(`<li><a href="${esc(base + pageHref(o))}">${esc(o.vendor)} ${esc(o.name)}</a> <small>· ${esc(why)}</small></li>`);
  }
  for (const p of crossPages.filter((p) => p.has(sku.id))) {
    li.push(`<li><a href="${esc(base + p.href)}">${esc(p.label)}</a> <small>· this part beside the others</small></li>`);
  }
  li.push(`<li><a href="${esc(base)}#cross-vendor">Cross-vendor matrix</a> <small>· every part, one row each</small></li>`);
  li.push(`<li><a href="${esc(base)}#numeric-formats">Numeric formats</a> <small>· what each matrix engine takes and accumulates into</small></li>`);
  return `  <nav class="see-also" aria-labelledby="see-also-h"><h2 id="see-also-h">See also</h2>\n`
    + `    <ul>\n${li.map((l) => "      " + l).join("\n")}\n    </ul>\n  </nav>`;
}

// data/nav.js: what the header select needs, without loading every part.
function navJs() {
  const parts = skus.map((s) => ({ id: s.id, name: s.name, vendor: s.vendor, href: pageHref(s) }));
  const cross = crossPages.map(({ href, label, group }) => ({ href, label, group }));
  return "// Written by tools/gen-static.mjs from the registry -- do not edit.\n"
    + "// The header select reads this instead of importing every part module.\n"
    + `export const PARTS = [\n${parts.map((r) => "  " + JSON.stringify(r) + ",\n").join("")}];\n`
    + `export const PAGES = [\n${cross.map((r) => "  " + JSON.stringify(r) + ",\n").join("")}];\n`;
}

const deep = [...skus.map((s) => all.find((p) => p.path === pageHref(s))), ...others];
const pageOutputs = {
  "index.html": indexHtml(read("index.html")),
  ...Object.fromEntries(deep.map((p) => deepPage(p, read(p.path + "index.html")))),
};
const changed = new Set(Object.entries(pageOutputs).filter(([f, text]) => read(f) !== text)
  .map(([f]) => ORIGIN + f.replace(/index\.html$/, "")));
const outputs = {
  ...pageOutputs,
  "sitemap.xml": sitemap(read("sitemap.xml"), changed),
  "llms.txt": llms(),
  "llms-full.txt": llmsFull(),
  "data/nav.js": navJs(),
  ...Object.fromEntries(skus.map((s) => [`og/${s.id}.svg`, ogSvg(s)])),
  ...Object.fromEntries(skus.flatMap((s) => {
    const m = build3d(s);
    return m ? [[`models/${s.id}.gltf`, JSON.stringify(m.gltf) + "\n"],
      [`models/${s.id}.cadtour.json`, JSON.stringify(m.tour, null, 2) + "\n"]] : [];
  })),
};

let stale = 0;
for (const [f, text] of Object.entries(outputs)) {
  if (read(f) === text) continue;
  if (CHECK) {
    console.error(`out of date: ${f}`);
    stale++;
  } else {
    mkdirSync(dirname(join(ROOT, f)), { recursive: true });
    writeFileSync(join(ROOT, f), text);
    console.log(`wrote ${f}`);
  }
}
// The PNGs are rendered, not generated here: --check holds each one to the hash
// of the SVG it was rendered from (og/rendered.json, written by gen-og --png).
const rendered = existsSync(join(ROOT, "og/rendered.json")) ? JSON.parse(read("og/rendered.json")) : {};
for (const s of skus) {
  const f = `og/${s.id}.svg`;
  if (rendered[f] === svgHash(outputs[f]) && existsSync(join(ROOT, `og/${s.id}.png`))) continue;
  console.error(`share image not rendered from the current ${f}: run node tools/gen-og.mjs --png`);
  if (CHECK) stale++;
}
if (CHECK) {
  if (stale) {
    console.error("run: node tools/gen-static.mjs");
    process.exit(1);
  }
  console.log(`up to date: ${skus.length} cards, ${1 + skus.length + others.length} sitemap URLs, `
    + `${deep.length} page bodies`);
}
