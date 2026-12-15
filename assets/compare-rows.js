// The DOM-free half of the comparison pages: number formatting, the accumulate
// and support-level lookups, and the words a row or a section is built from.
//
// compare.js draws the tables and bars from these in the browser, and
// tools/gen-static.mjs writes the same rows as plain HTML for readers without
// scripting, so the two cannot say different things.
import { ARCH, SKU_ARCH } from "../data/_dtypes.js";
import { FORMATS, CLASSES, FIGURES, FORMAT_ORDER, PER_WATT_PARTS } from "../data/_throughput.js";

// Keep a fractional digit below four figures: rounding 104.88 to 105 in the bar
// while the basis line under it shows the arithmetic that gives 104.88 makes the
// page disagree with itself.
export const fmtNum = (v) =>
  v.toLocaleString("en-US", { maximumFractionDigits: v >= 1000 ? 0 : 2 });

// What the architecture behind this part accumulates a given operand into.
// The rate is quoted for the OPERAND; the accumulate is a separate axis and
// this is where it comes from — never from the figure itself.
export function accFor(skuId, format) {
  const arch = ARCH[SKU_ARCH[skuId]];
  if (!arch) return null;
  const levels = FORMATS[format].rows.map((r) => arch.dtypes[r] || { level: "none" });
  const matrix = levels.find((d) => d.level === "matrix");
  if (matrix) return matrix.acc;
  return null;
}

// The strongest support level the architecture has for this format, across the
// rows the format covers. This is what separates "no hardware path" from
// "supported, rate unpublished".
export function levelFor(skuId, format) {
  const arch = ARCH[SKU_ARCH[skuId]];
  if (!arch) return "none";
  const rank = { none: 0, unknown: 0.5, convert: 1, vector: 2, matrix: 3 };
  let best = "none";
  for (const r of FORMATS[format].rows) {
    const d = arch.dtypes[r] || { level: "none" };
    if (rank[d.level] > rank[best]) best = d.level;
  }
  return best;
}

// The cell a part gets when it has no figure for this class and format.
export function gapText(cls, lvl) {
  if (lvl === "none") return "∅  no hardware path";
  if (lvl === "unknown") return "—  support not published";
  if (cls === "systolic" && lvl !== "matrix") return "∅  not a matrix operand — " + lvl;
  if (cls === "vector") return "—  no vector rate published";
  return "—  matrix operand, no rate published";
}

export const throughputTitle = (cls, fk, prefix = "") =>
  `${prefix}${CLASSES[cls].label} — ${FORMATS[fk].label}`;

export const throughputLede = (cls, fk, hasFigures) => (hasFigures
  ? `Peak ${FORMATS[fk].label} rate on the ${cls === "vector" ? "general-purpose lanes" : "matrix engine"}. `
    + `A unit of work here is ${CLASSES[cls].unitWork}.`
  : `No part on this site publishes a ${FORMATS[fk].label} rate for this class.`);

export const THROUGHPUT_HEAD = ["Part", "Vendor", "Operand, as the vendor names it",
  "Accumulates into", "Basis", "Peak", "Source"];

export const BANDWIDTH_HEAD = ["Part", "Vendor", "Memory", "Scope", "Peak bandwidth", "Source"];

export const UNSTATED_HEAD = ["Part", "As printed", "Figure", "Source"];

// ---------------------------------------------------------------------------
// Per board watt: each DENSE matrix peak of a PER_WATT_PARTS card divided by its
// quoted board power. One table per format that at least two vendors publish a
// dense figure for, so no chart is one vendor against itself.
export const boardWatts = (sku) => {
  const m = /^(\d+) W\b/.exec(sku.spec["Board power"] || "");
  if (!m) throw new Error(`${sku.id}: per-watt part without a leading "<N> W" board power`);
  return Number(m[1]);
};
export function perWattFormats(skus) {
  const byId = new Map(skus.map((s) => [s.id, s]));
  const out = [];
  for (const fk of FORMAT_ORDER) {
    const rows = FIGURES
      .filter((f) => f.cls === "systolic" && f.sparsity === "dense" && f.format === fk && PER_WATT_PARTS.includes(f.sku))
      .map((f) => {
        const sku = byId.get(f.sku);
        const watts = boardWatts(sku);
        return { f, sku, watts, value: (f.value * 1000) / watts, unit: f.unit === "TOPS" ? "GOPS/W" : "GFLOPS/W" };
      })
      .sort((a, b) => b.value - a.value);
    if (new Set(rows.map((r) => r.sku.vendor)).size >= 2) out.push({ format: fk, rows });
  }
  return out;
}
export const PER_WATT_TITLE = "Per board watt — dense matrix peak";
export const PER_WATT_LEDE =
  "Each dense matrix peak above, divided by the board power the vendor quotes for that card: a ceiling "
  + "per watt, not a measured efficiency — a card at its peak rate is not necessarily drawing its rated "
  + "power, and a card drawing it is not necessarily at its peak. Only discrete cards whose board power "
  + "is one published figure are here; the B70 is its 230 W reference board. Left out: laptop GPUs, whose "
  + "power the laptop sets; integrated GPUs and SoCs, whose budget is the whole package's; chips sold "
  + "without a board; and cards with no published peak. One table per format that two or more vendors "
  + "publish a dense figure for; 2:4-sparse figures are not divided here.";
export const PER_WATT_HEAD = ["Part", "Vendor", "Accumulates into", "Dense peak", "Board power", "Per board watt"];

export const BANDWIDTH_LEDE =
  "Eleven of the fifteen parts publish a GB/s figure, and that rate sets the "
  + "floor on time per token in a memory-bound decode: every weight is read "
  + "once per token, so this figure divides into the model size to give the "
  + "fastest a part can go regardless of its arithmetic. Eight figures are a "
  + "whole card. Two of these cards are two ASICs and their vendor quotes the "
  + "figure per ASIC — those bars say so, and are not combined into a card "
  + "figure the vendor does not claim. One figure is system memory shared with "
  + "the CPU. The Radeon 610M publishes none, Arc 140V publishes up to "
  + "LPDDR5X 8533 MT/s rather than a GB/s, and the two Rockchip chips "
  + "describe their stacked DRAM only as “several hundred GB/s”, so none of "
  + "those four is a bar here.";

export const UNSTATED_LEDE =
  "A vendor headline figure that names no operand format, no accumulate width "
  + "and no sparsity basis cannot be reconstructed, so it is not drawn as a "
  + "bar beside figures that can be. It is quoted here instead, with what the "
  + "vendor does and does not say about it.";
