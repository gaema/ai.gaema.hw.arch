// The comparison pages: throughput and bandwidth across parts, as a table and
// as bars.
//
// Both come from `data/_throughput.js` and the accumulate column comes from
// `data/_dtypes.js`, so nothing on these pages is a number typed into chart
// code. The table is the data; the bars are a second reading of the same rows
// and are hidden from assistive technology for exactly that reason.
//
// Three separations this file will not collapse:
//
//   * one chart per SPARSITY basis, never a mixed one;
//   * one chart per THROUGHPUT CLASS, because a vector FLOP and a systolic
//     FLOP are different units of work;
//   * an absence the silicon has no path for is drawn differently from an
//     absence nobody published a number for.
import { loadAll, pageHref } from "../data/index.js";
import {
  FORMATS, FORMAT_ORDER, FIGURES, UNSTATED, BANDWIDTH, BANDWIDTH_UNIT,
  CLASSES, SPARSITY, SRC_CLASS,
} from "../data/_throughput.js";
import {
  fmtNum, accFor, levelFor, gapText, throughputTitle, throughputLede,
  THROUGHPUT_HEAD, BANDWIDTH_HEAD, UNSTATED_HEAD, BANDWIDTH_LEDE, UNSTATED_LEDE,
  perWattFormats, PER_WATT_TITLE, PER_WATT_LEDE, PER_WATT_HEAD,
} from "./compare-rows.js";

export { fmtNum };

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const base = document.body.dataset.base || "";

function fail(err) {
  const box = document.getElementById("view") || document.body;
  const p = el("p", "load-error");
  p.append(el("strong", null, "This page could not load its data. "));
  p.append(document.createTextNode(
    "The tables and the bars are both built in the browser from the same ES "
    + "modules; if something between you and the site is blocking or rewriting "
    + "JavaScript, the page comes up empty. Error: "
    + (err && err.message ? err.message : String(err))));
  box.append(p);
}

// The row's part name, linked to the part's own page.
function nameCell(sku) {
  const th = el("th");
  const a = el("a", null, sku.name);
  a.href = base + pageHref(sku);
  th.append(a);
  return th;
}

// A source cell. `site` points at the part's own page here, which lists where
// the figure came from; `vendor` points at the vendor; `derived` shows its
// arithmetic and points at the page the inputs are on.
function srcCell(src, sku) {
  const td = el("td", "src");
  if (src.cls === "site") {
    const a = el("a", null, "on this site");
    a.href = base + pageHref(sku);
    td.append(a);
    td.append(el("small", "src-cls", " · " + SRC_CLASS.site));
    return td;
  }
  const a = el("a", null, src.text);
  a.href = src.href;
  a.rel = "noopener";
  td.append(a);
  if (src.cls === "derived") {
    td.append(el("small", "src-cls", " · " + src.formula + " — " + SRC_CLASS.derived));
  } else {
    td.append(el("small", "src-cls", " · " + SRC_CLASS.vendor));
  }
  return td;
}

// ---------------------------------------------------------------------------
// Bars. One chart is one basis and one class, always, and its caption says so.
function chart(caption, rows) {
  const fig = el("figure", "chart");
  fig.append(el("figcaption", null, caption));
  rows = [...rows].sort((x, y) => y.value - x.value);   // every chart reads largest first
  const max = Math.max(...rows.map((r) => r.value));
  const ol = el("ol", "bars");
  ol.setAttribute("aria-hidden", "true");
  for (const r of rows) {
    const li = el("li");
    li.style.setProperty("--bar-ink", `var(--v-${r.vendorKey})`);
    const lab = el("span", "bar-label");
    lab.append(el("span", "bar-name", r.name));
    if (r.sub) lab.append(el("small", "bar-sub", r.sub));
    li.append(lab);
    const track = el("span", "bar-track");
    const bar = el("span", "bar");
    bar.style.setProperty("--w", (100 * r.value / max).toFixed(2) + "%");
    track.append(bar);
    li.append(track);
    li.append(el("span", "bar-value", fmtNum(r.value) + " " + r.unit));
    ol.append(li);
  }
  fig.append(ol);
  return fig;
}

function table(head, rows) {
  const wrap = el("div", "scroll-x");
  const t = el("table", "matrix");
  const thead = el("thead");
  const hr = el("tr");
  for (const h of head) hr.append(el("th", null, h));
  thead.append(hr);
  t.append(thead);
  const tb = el("tbody");
  for (const r of rows) tb.append(r);
  t.append(tb);
  wrap.append(t);
  return wrap;
}

function section(title, lede) {
  const s = el("section", "block");
  s.append(el("h2", null, title));
  if (lede) s.append(el("p", "lede", lede));
  return s;
}

// ---------------------------------------------------------------------------
// One throughput class, for one format or for everything in that class.
function throughputBlock(skus, cls, formats, headingPrefix) {
  const byId = new Map(skus.map((s) => [s.id, s]));
  const out = [];

  for (const fk of formats) {
    const figs = FIGURES.filter((f) => f.cls === cls && f.format === fk);
    const bases = ["dense", "sparse", "unstated"].filter(
      (b) => figs.some((f) => f.sparsity === b));

    const s = section(
      throughputTitle(cls, fk, headingPrefix),
      throughputLede(cls, fk, figs.length > 0));

    // One chart per basis. Never one chart across two.
    for (const b of bases) {
      if (b === "unstated") continue;      // no basis, no bar — see the table
      const rows = figs.filter((f) => f.sparsity === b).map((f) => {
        const sku = byId.get(f.sku);
        const acc = f.acc || accFor(f.sku, fk);
        return {
          name: sku.name, vendorKey: sku.vendorKey, value: f.value, unit: f.unit,
          sub: acc ? "→ " + acc : (cls === "vector" ? "vector lanes" : null),
        };
      });
      s.append(chart(
        `${FORMATS[fk].label} ${cls === "vector" ? "vector" : "matrix"} peak — `
        + `${SPARSITY[b].label} only (${SPARSITY[b].note}). `
        + `Bars are labelled with what the architecture accumulates into; `
        + `the same figures are in the table below.`,
        rows));
    }

    // The table: every part, including the ones with nothing to draw, because
    // the two kinds of empty cell are half of what this page is for. The parts
    // with no figure are folded into one row per reason, after the figures, so
    // a page where most parts are empty is not mostly empty rows.
    const trs = [];
    const gaps = new Map();
    for (const sku of skus) {
      const mine = figs.filter((f) => f.sku === sku.id);
      const acc = accFor(sku.id, fk);
      if (mine.length === 0) {
        const why = gapText(cls, levelFor(sku.id, fk));
        if (!gaps.has(why)) gaps.set(why, []);
        gaps.get(why).push(sku);
        continue;
      }
      for (const f of mine) {
        const tr = el("tr");
        tr.append(nameCell(sku));
        tr.append(el("td", null, sku.vendor));
        tr.append(el("td", null, f.quoted || FORMATS[fk].label));
        tr.append(el("td", "acc", f.acc || acc || (cls === "vector" ? "vector lanes" : "—")));
        tr.append(el("td", "basis-" + f.sparsity, SPARSITY[f.sparsity].label));
        tr.append(el("td", "num", fmtNum(f.value) + " " + f.unit));
        tr.append(srcCell(f.src, sku));
        trs.push(tr);

        const nt = el("tr", "basis-row");
        const ntd = el("td", null, f.basis);
        ntd.colSpan = 7;
        nt.append(ntd);
        trs.push(nt);
      }
    }
    for (const [why, parts] of gaps) {
      // One cell across the table, reason first: a list of names in the Part
      // column would set that column's width for every row above it.
      const tr = el("tr", "is-empty gap-fold");
      const th = el("th");
      th.colSpan = 7;
      th.scope = "row";
      th.append(el("span", "gap", why), " — ");
      parts.forEach((sku, i) => {
        if (i) th.append(", ");
        const a = el("a", null, sku.name);
        a.href = base + pageHref(sku);
        th.append(a);
      });
      tr.append(th);
      trs.push(tr);
    }
    s.append(table(THROUGHPUT_HEAD, trs));
    out.push(s);
  }
  return out;
}

// ---------------------------------------------------------------------------
function bandwidthView(skus) {
  const byId = new Map(skus.map((s) => [s.id, s]));
  const s = section("Memory bandwidth", BANDWIDTH_LEDE);

  const rows = BANDWIDTH.map((b) => {
    const sku = byId.get(b.sku);
    return {
      name: sku.name, vendorKey: sku.vendorKey, value: b.value,
      unit: BANDWIDTH_UNIT,
      sub: b.scope === "whole card" ? null : b.scope,
    };
  }).sort((a, x) => x.value - a.value);

  s.append(chart(
    "Peak memory bandwidth, as published. A bar marked “per ASIC” is one ASIC "
    + "of a two-ASIC card, not the card; the same figures are in the table below.",
    rows));

  const trs = [];
  for (const b of BANDWIDTH) {
    const sku = byId.get(b.sku);
    const tr = el("tr");
    tr.append(nameCell(sku));
    tr.append(el("td", null, sku.vendor));
    tr.append(el("td", null, sku.compare["Memory"] || "—"));
    tr.append(el("td", "scope", b.scope));
    tr.append(el("td", "num", fmtNum(b.value) + " " + BANDWIDTH_UNIT));
    tr.append(srcCell(b.src, sku));
    trs.push(tr);
    const nt = el("tr", "basis-row");
    const ntd = el("td", null, b.basis);
    ntd.colSpan = 6;
    nt.append(ntd);
    trs.push(nt);
  }
  s.append(table(BANDWIDTH_HEAD, trs));
  return [s];
}

// The figures with no stated basis, quoted and kept out of every chart.
// Per board watt: one chart and one table per format, dense only.
function perWattBlock(skus) {
  const groups = perWattFormats(skus);
  if (!groups.length) return [];
  const s = section(PER_WATT_TITLE, PER_WATT_LEDE);
  for (const { format, rows } of groups) {
    const label = FORMATS[format].label;
    s.append(el("h3", null, label));
    s.append(chart(`${label} dense matrix peak per board watt. Bars are labelled with what the `
      + `architecture accumulates into; the division is in the table below.`,
      rows.map((r) => ({ name: r.sku.name, vendorKey: r.sku.vendorKey, value: r.value, unit: r.unit,
        sub: "→ " + (r.f.acc || accFor(r.sku.id, format) || "—") }))));
    const trs = rows.map((r) => {
      const tr = el("tr");
      tr.append(nameCell(r.sku));
      tr.append(el("td", null, r.sku.vendor));
      tr.append(el("td", "acc", r.f.acc || accFor(r.sku.id, format) || "—"));
      tr.append(el("td", "num", fmtNum(r.f.value) + " " + r.f.unit));
      tr.append(el("td", "num", r.watts + " W"));
      tr.append(el("td", "num", fmtNum(r.value) + " " + r.unit));
      return tr;
    });
    s.append(table(PER_WATT_HEAD, trs));
  }
  return [s];
}

function unstatedBlock(skus) {
  if (!UNSTATED.length) return [];
  const byId = new Map(skus.map((s) => [s.id, s]));
  const s = section("Quoted with no stated basis", UNSTATED_LEDE);
  const trs = [];
  for (const u of UNSTATED) {
    const sku = byId.get(u.sku);
    const tr = el("tr");
    tr.append(nameCell(sku));
    tr.append(el("td", null, u.quoted));
    tr.append(el("td", "num", fmtNum(u.value) + " " + u.unit));
    tr.append(srcCell(u.src, sku));
    trs.push(tr);
    const nt = el("tr", "basis-row");
    const ntd = el("td", null, u.why);
    ntd.colSpan = 4;
    nt.append(ntd);
    trs.push(nt);
  }
  s.append(table(UNSTATED_HEAD, trs));
  return [s];
}

// How to read any of these pages. Stated once, on every page, because a bar
// without its basis is not a fact.
function basisBlock(cls) {
  const s = section("The comparison basis", null);
  const ul = el("ul", "basis-list");
  const items = [
    ["Dense and sparse are separate charts.",
     "A 2:4-sparse figure skips half the operands and is roughly twice its own "
     + "dense figure. Two vendors here publish sparse rates and three do not, so a "
     + "single chart mixing them would rank parts by which vendor quotes which "
     + "number. Each chart states its basis in the caption."],
    ["Every peak names its clock, or says the vendor did not.",
     "A peak is lanes × operations per lane × clock. Where the clock is "
     + "published the basis row under each figure names it and shows the "
     + "arithmetic; where it is not, the basis row says so. A boost bin is a "
     + "ceiling, not an operating point — a part running a sustained matrix "
     + "workload need not be at it."],
    ["The operand is not the accumulator.",
     "The rate is quoted for what goes IN. What the engine adds into is a "
     + "separate axis, and it changes the number: on RDNA 4 and on Tensix a "
     + "16-bit float product can land in 16 bits or in 32, and none of the "
     + "published rates says which it was measured for. The accumulate column "
     + "comes from the numeric-format table, which is keyed by architecture."],
    ["Vector and systolic are different units of work.",
     "A vector FLOP is one lane's multiply-add on any shape of problem; a "
     + "systolic FLOP is one cell of a matrix array, and only on a matrix "
     + "multiply the engine's shape accepts. They are never on one axis here."],
    ["Three kinds of empty cell.",
     "“∅ no hardware path” means the architecture has no route to that format "
     + "at all. “— supported, no rate published” means the silicon does it and "
     + "the vendor has not said how fast. “— support not published” means "
     + "nobody has said whether it does it at all. They are different facts and "
     + "they are drawn differently."],
  ];
  for (const [strong, rest] of items) {
    const li = el("li");
    li.append(el("strong", null, strong + " "));
    li.append(document.createTextNode(rest));
    ul.append(li);
  }
  s.append(ul);
  if (cls) s.append(el("p", "lede", CLASSES[cls].lede));
  return s;
}

// ---------------------------------------------------------------------------
loadAll().then((skus) => {
  const view = document.body.dataset.view || "";
  const format = document.body.dataset.format || "";
  const root = document.getElementById("view");
  if (!root) return;
  // The HTML ships the same tables as plain markup for readers without
  // scripting (written by tools/gen-static.mjs); the built view replaces it.
  document.getElementById("static-page")?.remove();

  if (format) {
    const f = FORMATS[format];
    document.getElementById("page-title").textContent = f.label + " — throughput across parts";
    document.getElementById("page-lede").textContent = f.lede;
    for (const s of throughputBlock(skus, "vector", [format], "")) root.append(s);
    for (const s of throughputBlock(skus, "systolic", [format], "")) root.append(s);
    root.append(basisBlock(null));
  } else if (view === "bandwidth") {
    for (const s of bandwidthView(skus)) root.append(s);
    root.append(basisBlock(null));
  } else if (view === "vector" || view === "systolic") {
    const present = FORMAT_ORDER.filter(
      (k) => FIGURES.some((f) => f.cls === view && f.format === k));
    for (const s of throughputBlock(skus, view, present, "")) root.append(s);
    if (view === "systolic") for (const s of [...unstatedBlock(skus), ...perWattBlock(skus)]) root.append(s);
    root.append(basisBlock(view));
  }
}).catch(fail);
