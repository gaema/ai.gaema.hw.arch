// Peak throughput figures, and the basis each one was quoted at.
//
// This is the one home for every rate on the site: the comparison pages and the
// per-format pages read it, and both the tables and the bar charts are built
// from these same records, so a chart can never disagree with the table beside
// it.
//
// Three rules this file exists to enforce, because a cross-vendor throughput
// chart is easy to get quietly wrong:
//
//   1. DENSE AND SPARSE ARE NOT THE SAME NUMBER. Vendors quote the sparse
//      figure in marketing — NVIDIA's headline petaFLOP is a 2:4-sparse figure,
//      and its own footnote says so. Every record carries `sparsity`, and a
//      chart draws one of them at a time.
//   2. A PEAK NAMES ITS CLOCK, or says the vendor did not. `basis` is the
//      sentence a reader needs to reconstruct the bar; where it can be checked
//      against the part's own structure the check is written out.
//   3. THE OPERAND IS NOT THE ACCUMULATOR. The rate is quoted for an operand
//      format; what the engine adds into is a separate axis, and it lives in
//      `_dtypes.js` keyed by architecture. The pages join the two rather than
//      collapsing them, because on most of these architectures one operand
//      has two accumulate widths. Where the vendor prints one rate per
//      accumulator (NVIDIA does) the record carries `acc`; otherwise the
//      quoted rate does not say which it is for.
//
// Where a figure has no published source it is simply absent, and the pages
// distinguish that from a format the silicon has no path for at all.

// Source classes. `site` means the figure is already on this site's own page
// for that part, which lists where it came from; `vendor` is a vendor page
// named here; `derived` is arithmetic over two figures on one vendor page, and
// the arithmetic is printed rather than the answer alone.
export const SRC_CLASS = {
  site: "already on this site's page for the part",
  vendor: "vendor-published",
  derived: "derived from vendor figures, arithmetic shown",
};

const AMD_R9700 = ["AMD — Radeon AI PRO R9700 specifications",
  "https://www.amd.com/en/products/graphics/workstations/radeon-ai-pro/ai-9000-series/amd-radeon-ai-pro-r9700.html"];
const NV_PRO_6000 = ["NVIDIA — RTX PRO 6000 Blackwell Workstation Edition",
  "https://www.nvidia.com/en-us/products/workstations/professional-desktop-gpus/rtx-pro-6000/"];
const NV_5090 = ["NVIDIA — GeForce RTX 5090 specifications",
  "https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/"];
const TT_BLACKHOLE = ["Tenstorrent — Blackhole cards",
  "https://tenstorrent.com/hardware/blackhole"];
const INTEL_A370M = ["Intel — Arc A370M product specifications (SKU 228342)",
  "https://www.intel.com/content/www/us/en/products/sku/228342/specifications.html"];
const INTEL_288V = ["Intel — Core Ultra 9 288V specifications (Arc 140V)",
  "https://www.intel.com/content/www/us/en/products/sku/240961/intel-core-ultra-9-processor-288v-12m-cache-up-to-5-10-ghz/specifications.html"];
const INTEL_B50 = ["Intel — Arc Pro B50 specifications (SKU 242615)",
  "https://www.intel.com/content/www/us/en/products/sku/242615/intel-arc-pro-b50-graphics/specifications.html"];
const INTEL_B70 = ["Intel — Arc Pro B70 specifications (SKU 245797)",
  "https://www.intel.com/content/www/us/en/products/sku/245797/intel-arc-pro-b70-graphics/specifications.html"];

const RK_DS = ["Rockchip — RK1820/RK1828 Datasheet, Rev 1.4 (PDF)",
  "https://www.rockchip.fr/RK182X%20datasheet%20V1.4.pdf"];

const NV_PRO_WP = ["NVIDIA — RTX Blackwell PRO GPU Architecture whitepaper, Appendix A (PDF)",
  "https://www.nvidia.com/content/dam/en-zz/Solutions/design-visualization/quadro-product-literature/NVIDIA-RTX-Blackwell-PRO-GPU-Architecture-v1.0.pdf"];
const NV_GF_WP = ["NVIDIA — RTX Blackwell GPU Architecture whitepaper, Appendix A (PDF)",
  "https://images.nvidia.com/aem-dam/Solutions/geforce/blackwell/nvidia-rtx-blackwell-gpu-architecture.pdf"];
const NV_GB10_HC = ["NVIDIA — GB10, Hot Chips 2025 (PDF)",
  "https://hc2025.hotchips.org/assets/program/conference/day2/21_nvidia_skende_final.pdf"];
const NV_GB10_WP = ["NVIDIA — GB10 Superchip whitepaper (PDF)",
  "https://www.nvidia.com/content/dam/en-zz/Solutions/dgx-spark/nvidia-gb10-superchip-whitepaper.pdf"];

const vendor = (s) => ({ cls: "vendor", text: s[0], href: s[1] });
const site = { cls: "site" };
const derived = (formula, s) => ({ cls: "derived", formula, text: s[0], href: s[1] });

// A dense rate and NVIDIA's sparse figure for it, which is exactly twice the
// dense one in every row of these tables. Two records, never one.
const nvPair = (sku, format, dense, unit, acc, src, basis) => [
  { sku, cls: "systolic", format, sparsity: "dense", value: dense, unit, acc,
    basis: "Dense. " + basis, src: vendor(src) },
  { sku, cls: "systolic", format, sparsity: "sparse", value: Math.round(dense * 20) / 10, unit, acc,
    basis: "2:4 sparse — twice the dense figure, as NVIDIA prints it. " + basis, src: vendor(src) },
];

// How a figure was qualified. `unstated` is a real answer and is kept out of
// the charts: a bar whose basis nobody published cannot be compared with one
// whose basis is known, and putting them side by side would invent the
// comparison.
export const SPARSITY = {
  dense: { label: "dense", note: "every element multiplied" },
  sparse: { label: "2:4 sparse", note: "structured sparsity, half the operands skipped" },
  unstated: { label: "basis not stated", note: "the vendor quotes the figure without saying dense or sparse" },
};

// The two throughput classes. They measure different work and never share an
// axis: the vector rate counts the lanes' multiply-adds, the matrix rate the
// matrix engine's, and the second only counts if the problem is a matrix
// multiply in the first place. Every rate counts a multiply-add as 2 FLOPs.
export const CLASSES = {
  vector: {
    label: "Vector throughput",
    unitWork: "one multiply-add (2 FLOPs) per lane per clock, on any shape of problem",
    lede:
      "What the general-purpose lanes do — the rate that applies to elementwise "
      + "work, normalisation, activation and anything that is not a matrix "
      + "multiply. It is the smaller number on every part here, and it is the "
      + "one a kernel falls back to when its shape does not fit the matrix "
      + "engine.",
  },
  systolic: {
    label: "Matrix-engine throughput",
    unitWork: "multiply-adds (2 FLOPs each) in the matrix engine, on a matrix multiply only",
    lede:
      "What the matrix engine does — a tensor core, an XMX array, an AI "
      + "accelerator, a Tensix FPU. It is several times the vector rate — about "
      + "4× at the same 16-bit precision where a part prints both — and it is unreachable by anything that is not a matrix multiply of "
      + "the shape the engine takes, so the two numbers answer different "
      + "questions and are drawn as two charts rather than one.",
  },
};

// Formats a detail page exists for, and which rows of the numeric-format table
// send the reader to it. A row is linked only where more than one part has a
// published rate for that operand; the rest are left as plain labels, because a
// comparison page with one bar on it is not a comparison.
export const FORMATS = {
  fp32: {
    label: "FP32",
    rows: ["fp32"],
    lede:
      "The widest operand here, and on every one of these architectures it is a "
      + "VECTOR type rather than a matrix one. That is the whole shape of this "
      + "page: six parts have a published FP32 rate and none of them has a "
      + "matrix-engine FP32 rate, because none of these matrix engines takes FP32 as "
      + "an operand — it is what several of them accumulate INTO.",
  },
  fp16: {
    label: "FP16",
    rows: ["fp16"],
    lede:
      "The operand with both a published vector rate and a published matrix "
      + "rate on the same part — three parts here print both — which makes it "
      + "the clearest illustration of the gap between the two classes. It is also "
      + "where the accumulate axis bites hardest: five of the six architectures "
      + "here that own a matrix engine will add an FP16 product into either "
      + "FP16 or FP32. NVIDIA prints a rate for each, and on the GeForce part "
      + "the FP32-accumulate rate is half the FP16 one; the other published "
      + "rates do not say which accumulator they are for.",
  },
  fp8: {
    label: "FP8",
    rows: ["fp8e4m3", "fp8e5m2"],
    lede:
      "Two encodings, E4M3 and E5M2, and the vendors who publish a rate publish "
      + "one rate for both — AMD names the pair in the row label, NVIDIA and "
      + "Tenstorrent name neither. Both rows of the format table therefore point here, "
      + "because there is one published number and it belongs to both of them.",
  },
  int8: {
    label: "INT8",
    rows: ["int8"],
    lede:
      "The most widely published operand of the set: five of the seven "
      + "architectures quote a whole-part INT8 matrix rate, and it is the format "
      + "on which the Intel parts are quoted at all — Xe2 has no 8-bit float "
      + "matrix path, so low precision on those parts means integer.",
  },
  fp4: {
    label: "4-bit float",
    rows: ["fp4e2m1", "nvfp4"],
    lede:
      "Only one architecture here has a 4-bit FLOAT matrix path, and its "
      + "published rates are the largest numbers on this site. They are also the "
      + "most easily misread: the headline 4-bit figures are 2:4-SPARSE — twice "
      + "the dense rate on the two RTX cards — and GB10's petaFLOP is sparse. "
      + "The two charts below keep them apart. One 4-bit rate covers both "
      + "encodings, so the FP4 E2M1 and NVFP4 rows of the format table both "
      + "point here.",
  },
  bfp8: {
    label: "block float 8",
    rows: ["bfp8"],
    lede:
      "Block float, abbreviated BFP. A block of values shares one exponent, "
      + "and Tenstorrent prints the 8-bit form as BLOCKFP8. It is a different "
      + "format from FP8, which has its own page. It is also the only format "
      + "on this site where the empty cells mean something stronger than "
      + "“unpublished”. Of the six architectures that own a matrix engine, "
      + "only Tensix takes it and four have no path for it; the Rockchip NPU's "
      + "support is unpublished.",
  },
};

// Order the format pages appear in, and the order parts appear along an axis.
export const FORMAT_ORDER = ["fp4", "bfp8", "fp8", "int8", "fp16", "fp32"];

// One record per published rate.
//   sku       the part, by registry id
//   cls       "vector" | "systolic"
//   format    a key of FORMATS
//   sparsity  a key of SPARSITY
//   value     in `unit`, as published
//   quoted    the vendor's own words for the row, where they carry a caveat
//   basis     what the figure was quoted at; a reader reconstructs the bar
//             from this, or reads that nobody published enough to
//   src       site | vendor(...) | derived(...)
//   acc       optional: the accumulator this rate is quoted for, where the
//             vendor prints one rate per accumulator
export const FIGURES = [
  // --- AMD, RDNA 4 -------------------------------------------------------
  { sku: "r9700", cls: "vector", format: "fp32", sparsity: "dense",
    value: 47.8, unit: "TFLOPS",
    quoted: "Peak Single Precision (FP32 Vector) Performance",
    basis: "AMD quotes 47.8 TFLOPS. 4,096 × 2 × 2 × 2.92 GHz = 47.84 TFLOPS, from 4,096 stream processors, dual-issue, and a boost of up to 2,920 MHz on the same page.",
    src: vendor(AMD_R9700) },
  { sku: "r9700", cls: "vector", format: "fp16", sparsity: "dense",
    value: 47.8, unit: "TFLOPS",
    quoted: "Peak Half Precision (FP16 Vector) Performance",
    basis: "AMD prints 47.8 TFLOPS for the FP16 vector rate, the same figure as the FP32 vector rate on this page.",
    src: vendor(AMD_R9700) },
  { sku: "r9700", cls: "systolic", format: "fp16", sparsity: "dense",
    value: 191, unit: "TFLOPS",
    quoted: "Peak Half Precision (FP16 Matrix) Performance",
    basis: "AMD quotes 191 TFLOPS. 64 × 1,024 × 2.92 GHz = 191.37 TFLOPS, from 64 compute units and a boost of up to 2,920 MHz on the same page.",
    src: vendor(AMD_R9700) },
  { sku: "r9700", cls: "systolic", format: "fp16", sparsity: "sparse",
    value: 383, unit: "TFLOPS",
    quoted: "Peak Half Precision (FP16 Matrix) Performance with Structured Sparsity",
    basis: "AMD quotes 383 TFLOPS. Twice the dense FP16 matrix quote is 2 × 191 = 382. Twice the unrounded dense product is 2 × 64 × 1,024 × 2.92 GHz = 382.73 TFLOPS.",
    src: vendor(AMD_R9700) },
  { sku: "r9700", cls: "systolic", format: "fp8", sparsity: "dense",
    value: 383, unit: "TFLOPS",
    quoted: "Peak 8-bit Precision (FP8 Matrix) Performance (E5M2, E4M3)",
    basis: "AMD quotes 383 TFLOPS for both 8-bit float encodings together. Twice the FP16 matrix quote is 2 × 191 = 382. Twice the unrounded FP16 matrix product is 2 × 64 × 1,024 × 2.92 GHz = 382.73 TFLOPS.",
    src: vendor(AMD_R9700) },
  { sku: "r9700", cls: "systolic", format: "fp8", sparsity: "sparse",
    value: 766, unit: "TFLOPS",
    quoted: "Peak 8-bit Precision (FP8 Matrix) Performance with Structured Sparsity (E5M2, E4M3)",
    basis: "AMD quotes 766 TFLOPS. The dense FP8 quote doubled is 2 × 383 = 766.",
    src: vendor(AMD_R9700) },
  { sku: "r9700", cls: "systolic", format: "int8", sparsity: "dense",
    value: 383, unit: "TOPS",
    quoted: "Peak 8-bit Precision (INT8 Matrix) Performance",
    basis: "AMD quotes 383 TOPS. 64 × 2,048 × 2.92 GHz = 382.73 TOPS, from 64 compute units and a boost of up to 2,920 MHz on the same page.",
    src: vendor(AMD_R9700) },
  { sku: "r9700", cls: "systolic", format: "int8", sparsity: "sparse",
    value: 766, unit: "TOPS",
    quoted: "Peak 8-bit Precision (INT8 Matrix) Performance with Structured Sparsity",
    basis: "AMD quotes 766 TOPS. The dense INT8 quote doubled is 2 × 383 = 766.",
    src: vendor(AMD_R9700) },

  // --- Intel, Xe2 --------------------------------------------------------
  { sku: "b50", cls: "vector", format: "fp32", sparsity: "dense",
    value: 10.65, unit: "TFLOPS",
    basis: "Intel prints 10.65 TFLOPS at a graphics max dynamic frequency of 2,600 MHz. 16 × 256 × 2.6 GHz = 10.65 TFLOPS.",
    src: vendor(INTEL_B50) },
  { sku: "b50", cls: "systolic", format: "int8", sparsity: "dense",
    value: 170, unit: "TOPS",
    basis: "Intel prints 170 TOPS at 2,600 MHz max dynamic frequency, with 128 XMX engines. That rate sits within a quarter of a percent of 4,096 ops per Xe-core per clock, the same per-core rate the B70 reconstructs exactly.",
    src: vendor(INTEL_B50) },
  { sku: "b70", cls: "vector", format: "fp32", sparsity: "dense",
    value: 22.94, unit: "TFLOPS",
    basis: "Intel prints 22.94 TFLOPS at a graphics max dynamic frequency of 2,800 MHz. 32 × 256 × 2.8 GHz = 22.94 TFLOPS. The graphics clock on the same page is 2,280 MHz and is not this peak.",
    src: vendor(INTEL_B70) },
  { sku: "b70", cls: "systolic", format: "int8", sparsity: "dense",
    value: 367, unit: "TOPS",
    basis: "Intel prints 367 TOPS. 32 × 4,096 × 2.8 GHz = 367 TOPS, at the 2,800 MHz max dynamic frequency.",
    src: vendor(INTEL_B70) },
  { sku: "lnl-arc140v", cls: "systolic", format: "int8", sparsity: "dense",
    value: 67, unit: "TOPS",
    basis: "Intel prints 67 GPU peak TOPS (INT8) for the top bin, with a 2.05 GHz graphics max dynamic frequency. 8 × 4,096 × 2.05 GHz = 67.2 TOPS.",
    src: vendor(INTEL_288V) },

  // --- Intel, Xe-HPG -----------------------------------------------------
  { sku: "a370m", cls: "systolic", format: "int8", sparsity: "dense",
    value: 56, unit: "TOPS",
    basis: "Intel prints 56 GPU peak TOPS (INT8) beside a 1,550 MHz graphics clock, with no clock stated for the peak. At 8 × 4,096 = 32,768 INT8 ops per clock, 56 TOPS corresponds to 1.71 GHz; the 1,550 MHz graphics clock gives 50.8.",
    src: vendor(INTEL_A370M) },

  // --- NVIDIA, Blackwell -------------------------------------------------
  // Every rate below is from the appendix tables of NVIDIA's two RTX Blackwell
  // whitepapers, footnoted "Peak rates are based on GPU Boost Clock" and, for
  // the second figure of each pair, "Effective TOPS / TFLOPS using the Sparsity
  // Feature". The GeForce part quotes FP8 and FP16 at a separate rate per
  // accumulator, so those records carry their own `acc`.
  { sku: "rtx-pro-6000", cls: "vector", format: "fp32", sparsity: "dense",
    value: 126.0, unit: "TFLOPS",
    basis: "24,064 CUDA cores × 2 × 2.617 GHz = 126.0 TFLOPS, at the 2,617 MHz boost clock.",
    src: vendor(NV_PRO_WP) },
  ...nvPair("rtx-pro-6000", "fp4", 2015.2, "TFLOPS", "FP32", NV_PRO_WP, "752 Tensor Cores × 1,024 FLOP per clock × 2.617 GHz = 2,015.2."),
  ...nvPair("rtx-pro-6000", "fp8", 1007.6, "TFLOPS", "FP16 / FP32", NV_PRO_WP, "752 × 512 FLOP per clock × 2.617 GHz = 1,007.6. The same rate is printed for FP16 and for FP32 accumulate."),
  ...nvPair("rtx-pro-6000", "fp16", 503.8, "TFLOPS", "FP16 / FP32", NV_PRO_WP, "752 × 256 FLOP per clock × 2.617 GHz = 503.8. The same rate is printed for FP16 and for FP32 accumulate."),
  ...nvPair("rtx-pro-6000", "int8", 1007.6, "TOPS", "INT32", NV_PRO_WP, "752 × 512 ops per clock × 2.617 GHz = 1,007.6."),
  { sku: "rtx-pro-6000", cls: "vector", format: "fp16", sparsity: "dense",
    value: 126.0, unit: "TFLOPS",
    basis: "Non-tensor FP16, the same rate as FP32: 24,064 × 2 × 2.617 GHz = 126.0.",
    src: vendor(NV_PRO_WP) },
  { sku: "rtx-5090", cls: "vector", format: "fp32", sparsity: "dense",
    value: 104.8, unit: "TFLOPS",
    basis: "21,760 CUDA cores × 2 × 2.407 GHz = 104.8 TFLOPS, at the 2,407 MHz boost clock.",
    src: vendor(NV_GF_WP) },
  ...nvPair("rtx-5090", "fp4", 1676, "TFLOPS", "FP32", NV_GF_WP, "680 Tensor Cores × 1,024 FLOP per clock × 2.407 GHz = 1,676."),
  ...nvPair("rtx-5090", "fp8", 838, "TFLOPS", "FP16", NV_GF_WP, "680 × 512 FLOP per clock × 2.407 GHz = 838, FP16 accumulate."),
  ...nvPair("rtx-5090", "fp8", 419, "TFLOPS", "FP32", NV_GF_WP, "680 × 256 FLOP per clock × 2.407 GHz = 419, FP32 accumulate — half the FP16-accumulate rate on this part."),
  ...nvPair("rtx-5090", "fp16", 419, "TFLOPS", "FP16", NV_GF_WP, "680 × 256 FLOP per clock × 2.407 GHz = 419, FP16 accumulate."),
  ...nvPair("rtx-5090", "fp16", 209.5, "TFLOPS", "FP32", NV_GF_WP, "680 × 128 FLOP per clock × 2.407 GHz = 209.5, FP32 accumulate — half the FP16-accumulate rate on this part."),
  ...nvPair("rtx-5090", "int8", 838, "TOPS", "INT32", NV_GF_WP, "680 × 512 ops per clock × 2.407 GHz = 838."),
  { sku: "rtx-5090", cls: "vector", format: "fp16", sparsity: "dense",
    value: 104.8, unit: "TFLOPS",
    basis: "Non-tensor FP16, the same rate as FP32: 21,760 × 2 × 2.407 GHz = 104.8.",
    src: vendor(NV_GF_WP) },
  { sku: "dgx-spark", cls: "vector", format: "fp32", sparsity: "dense",
    value: 31, unit: "TFLOPS",
    basis: "NVIDIA prints 31 TFLOPS FP32 for GB10's CUDA cores. 6,144 × 2 × 2.4 GHz (the whitepaper's boost clock) = 29.5; 31 corresponds to 2.52 GHz.",
    src: vendor(NV_GB10_HC) },
  { sku: "dgx-spark", cls: "systolic", format: "fp4", sparsity: "sparse",
    value: 1000, unit: "TFLOPS",
    quoted: "AI TOPS performance — 1 PFLOP NVFP4 Sparse", acc: "FP32",
    basis: "2:4 sparse, NVFP4. Dense: —.",
    src: vendor(NV_GB10_WP) },

  // --- Tenstorrent, Tensix ----------------------------------------------
  { sku: "n150d", cls: "systolic", format: "fp8", sparsity: "dense",
    value: 262, unit: "TFLOPS",
    quoted: "FP8 — the encoding is not named",
    basis: "72 Tensix enabled at the 1 GHz AI clock. Tenstorrent does not publish a per-tile rate, and this figure does not land on a round one.",
    src: site },
  { sku: "n150d", cls: "systolic", format: "bfp8", sparsity: "dense",
    value: 148, unit: "TFLOPS",
    quoted: "BLOCKFP8 — block float",
    basis: "Block float, the vendor's BLOCKFP8 row: a shared exponent across a block, distinct from the FP8 figure on the same card. 72 Tensix at the 1 GHz AI clock, which puts it within half a percent of 2,048 FLOP per tile per clock.",
    src: site },
  { sku: "n150d", cls: "systolic", format: "fp16", sparsity: "dense",
    value: 74, unit: "TFLOPS",
    basis: "72 Tensix at the 1 GHz AI clock — half the block-float rate on the same engines.",
    src: site },
  { sku: "n300d", cls: "systolic", format: "fp8", sparsity: "dense",
    value: 466, unit: "TFLOPS",
    quoted: "FP8 — the encoding is not named",
    basis: "128 Tensix across the card's two ASICs at the 1 GHz AI clock. Whole-card, not per ASIC.",
    src: site },
  { sku: "n300d", cls: "systolic", format: "bfp8", sparsity: "dense",
    value: 262, unit: "TFLOPS",
    quoted: "BLOCKFP8 — block float",
    basis: "Block float, the vendor's BLOCKFP8 row, distinct from the FP8 row on the same card. 128 Tensix across two ASICs at the 1 GHz AI clock. Whole-card.",
    src: site },
  { sku: "n300d", cls: "systolic", format: "fp16", sparsity: "dense",
    value: 131, unit: "TFLOPS",
    basis: "128 Tensix across two ASICs at the 1 GHz AI clock. Whole-card.",
    src: site },
  { sku: "p150a", cls: "systolic", format: "bfp8", sparsity: "dense",
    value: 664, unit: "TFLOPS",
    quoted: "TeraFLOPS (BLOCKFP8) — 664, block float",
    basis: "Block float, the vendor's BLOCKFP8 row, which is the matrix rate published for this card. FP8 is a separate format. 120 Tensix at the 1.35 GHz AI clock, which puts it within a tenth of a percent of 4,096 FLOP per tile per clock.",
    src: vendor(TT_BLACKHOLE) },

  // --- Rockchip, RKNPU3 ---------------------------------------------------
  // One figure for both chips: the two differ in memory, not in NPU.
  { sku: "rk1820", cls: "systolic", format: "int8", sparsity: "unstated",
    value: 20, unit: "TOPS",
    quoted: "NPU — “up to 20 TOPS for INT8”",
    basis: "Eight RKNN cores. No clock is published, and the figure is not qualified as dense or sparse, so it is tabled and not drawn.",
    src: vendor(RK_DS) },
  { sku: "rk1828", cls: "systolic", format: "int8", sparsity: "unstated",
    value: 20, unit: "TOPS",
    quoted: "NPU — “up to 20 TOPS for INT8”",
    basis: "Eight RKNN cores — the same NPU as the RK1820. No clock is published, and the figure is not qualified as dense or sparse, so it is tabled and not drawn.",
    src: vendor(RK_DS) },
];

// Headline figures a vendor publishes with no stated format, accumulate or
// sparsity basis. They are real and they are quoted here, and they are kept out
// of every chart: a bar that cannot be reconstructed cannot be compared, and
// drawing it beside bars that can would manufacture the comparison.
export const UNSTATED = [
];

// Per board watt: which parts the per-watt charts may use. Only a discrete card
// whose board power is ONE published figure, read from the leading "<N> W" of
// its spec card's "Board power" -- the one home for that number. Left out, and
// why: a laptop GPU (A370M: a 35-50 W range the laptop sets), the integrated
// GPUs and the DGX Spark SoC (a package or SoC budget, not a board's), the
// RK182x (a chip, not a card), and p300c (no matrix peak published). The B70's
// figure is its 230 W reference board; partner boards run 160-290 W.
export const PER_WATT_PARTS = ["r9700", "b50", "b70", "rtx-pro-6000", "rtx-5090", "n150d", "n300d", "p150a"];

// Memory bandwidth in GB/s. Eleven of the fifteen parts publish one. The
// Radeon 610M publishes none, and neither Rockchip chip publishes a number. Arc 140V publishes up to LPDDR5X 8533 MT/s and
// no GB/s, so it is not a row here. `scope` is load-bearing: two of these
// cards are two ASICs, and the vendor quotes the figure PER ASIC.
export const BANDWIDTH = [
  { sku: "r9700", value: 640, scope: "whole card", src: vendor(AMD_R9700),
    basis: "AMD prints a 256-bit interface and 640 GB/s. That pair is 20 Gbps exactly: 640 × 8 / 256 = 20." },
  { sku: "b50", value: 224, scope: "whole card", src: vendor(INTEL_B50),
    basis: "Intel prints 128-bit, 14 Gbps and 224 GB/s. 128 × 14 / 8 = 224." },
  { sku: "b70", value: 608, scope: "whole card", src: vendor(INTEL_B70),
    basis: "Intel prints a 256-bit interface and 608 GB/s. That pair is 19 Gbps exactly: 608 × 8 / 256 = 19." },
  { sku: "a370m", value: 112, scope: "whole card", src: vendor(INTEL_A370M),
    basis: "64 × 14 / 8 = 112. Half the B50's bus width and a quarter of the B70's." },
  { sku: "rtx-pro-6000", value: 1792, scope: "whole card", src: vendor(NV_PRO_6000),
    basis: "512-bit GDDR7 at 28 Gbps: 512 × 28 / 8 = 1,792." },
  { sku: "rtx-5090", value: 1792, scope: "whole card", src: vendor(NV_GF_WP),
    basis: "512-bit GDDR7 at 28 Gbps: 512 × 28 / 8 = 1,792." },
  { sku: "dgx-spark", value: 273, scope: "shared with the CPU", src: site,
    basis: "256-bit LPDDR5X at 8,533 MT/s: 256 × 8.533 / 8 = 273. This is system memory, not a frame buffer: the twenty Arm cores on the package are drawing from the same figure." },
  { sku: "n150d", value: 288, scope: "whole card", src: site, basis: "GDDR6, one ASIC on the card." },
  { sku: "n300d", value: 288, scope: "per ASIC", src: site,
    basis: "GDDR6. Tenstorrent quotes this per ASIC and the card carries two, each with its own pool — it is not one 576 GB/s pool and is not drawn as one." },
  { sku: "p150a", value: 512, scope: "whole card", src: vendor(TT_BLACKHOLE),
    basis: "GDDR6, one ASIC on the card." },
  { sku: "p300c", value: 512, scope: "per ASIC", src: site,
    basis: "GDDR6, quoted per ASIC; the card carries two, each with its own pool." },
];

export const BANDWIDTH_UNIT = "GB/s";

// Helpers the pages share, so the filtering rule lives in one place.
export const figuresFor = (format, cls) =>
  FIGURES.filter((f) => f.format === format && f.cls === cls);

export const figuresIn = (cls) => FIGURES.filter((f) => f.cls === cls);

// Which format keys a numeric-format-table row links to, if any.
export const ROW_FORMAT = (() => {
  const m = {};
  for (const [key, f] of Object.entries(FORMATS)) for (const r of f.rows) m[r] = key;
  return m;
})();
