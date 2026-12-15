// Numeric formats each matrix engine accepts as an operand, and what it
// accumulates into. Shared across SKUs the way the other `_`-prefixed modules
// are: this is an ARCHITECTURE property, so the three Blackwell parts answer
// identically and so do the four Tenstorrent cards.
//
// Every figure is from the vendor's own ISA or extension documentation -- the
// per-architecture `source` below names it. Rows run smallest operand first.
//
// Two things a support table usually leaves out and this one carries:
//
//   1. The ACCUMULATOR. A matrix instruction multiplies in one format and adds
//      in another, and the second is almost never the same width as the first.
//      Without it "INT4" looks like 4-bit arithmetic, which it is not.
//   2. The distinction between an operand the MATRIX engine takes and one only
//      the vector ALU takes. Both are "supported"; only the first runs at
//      matrix rate.

export const LEVEL = {
  matrix: "matrix operand",
  vector: "vector ALU only",
  convert: "convert to a wider type first",
  none: "∅",
  unknown: "—",
};

// [key, label, operand width in bits]. TF32 sits at 19 -- its information
// width, 8 exponent + 10 mantissa + sign -- rather than at the 32-bit container
// it travels in, because 19 is what makes it comparable to its neighbours here.
export const ROWS = [
  ["int1", "INT1", 1],
  ["int2", "INT2", 2],
  ["bfp2", "BFP2 block float", 2],
  ["int4", "INT4", 4],
  ["fp4e2m1", "FP4 E2M1", 4],
  ["nvfp4", "NVFP4", 4],
  ["mxfp4", "MXFP4", 4],
  ["bfp4", "BFP4 block float", 4],
  ["fp6e3m2", "FP6 E3M2", 6],
  ["fp6e2m3", "FP6 E2M3", 6],
  ["mxfp6", "MXFP6", 6],
  ["int8", "INT8", 8],
  ["uint8", "UINT8", 8],
  ["fp8e4m3", "FP8 E4M3", 8],
  ["fp8e5m2", "FP8 E5M2", 8],
  ["mxfp8", "MXFP8", 8],
  ["bfp8", "BFP8 block float", 8],
  ["fp16", "FP16", 16],
  ["bf16", "BF16", 16],
  ["tf32", "TF32", 19],
  ["fp32", "FP32", 32],
  ["fp64", "FP64", 64],
];

// m(acc) = a matrix operand accumulating into `acc`.
const m = (acc) => ({ level: "matrix", acc });
const v = { level: "vector" };
const c = { level: "convert" };
const n = { level: "none" };
const u = { level: "unknown" };

export const ARCH = {
  blackwell: {
    label: "Blackwell",
    engine: "5th-generation Tensor Core",
    note:
      "The widest float operand range here: 4-, 6- and 8-bit floats are all "
      + "tensor-core inputs in their own right, and each has a block-scaled form "
      + "with one scale factor per block — an 8-bit exponent for the MX formats, "
      + "an E4M3 scale for NVFP4. The plain 4-, 6- and 8-bit floats and FP16 add "
      + "into FP16 or FP32; the block-scaled forms, BF16 and TF32 into FP32. The "
      + "4-bit path this generation added is float: INT4 and INT1 remain legal "
      + "matrix operands in the PTX ISA but are not listed as Tensor Core input "
      + "types for compute capability 12.x, so their rate is unknown. FP64 runs "
      + "on the CUDA cores; the whitepapers note a very small number of FP64 "
      + "Tensor Cores kept for program correctness.",
    source: [
      ["NVIDIA — CUDA C++ Programming Guide, tensor-core input types by compute capability",
       "https://docs.nvidia.com/cuda/cuda-c-programming-guide/index.html"],
      ["NVIDIA — PTX ISA, warp-level matrix instructions",
       "https://docs.nvidia.com/cuda/parallel-thread-execution/index.html"],
      ["Open Compute Project — OCP Microscaling Formats (MX) specification",
       "https://www.opencompute.org/documents/ocp-microscaling-formats-mx-v1-0-spec-final-pdf"],
    ],
    dtypes: {
      int1: u, int2: c, int4: u,
      fp4e2m1: m("FP16 / FP32"), nvfp4: m("FP32"), mxfp4: m("FP32"), bfp2: n, bfp4: n,
      fp6e3m2: m("FP16 / FP32"), fp6e2m3: m("FP16 / FP32"), mxfp6: m("FP32"),
      int8: m("INT32"), uint8: m("INT32"),
      fp8e4m3: m("FP16 / FP32"), fp8e5m2: m("FP16 / FP32"), mxfp8: m("FP32"), bfp8: n,
      fp16: m("FP16 / FP32"), bf16: m("FP32"), tf32: m("FP32"),
      fp32: v, fp64: v,
    },
  },

  rdna4: {
    label: "RDNA 4",
    engine: "WMMA matrix cores",
    note:
      "The OCP systolic operands are the 8-bit floats, E4M3 and E5M2, "
      + "multiplied into FP32, including the mixed pairing of one against the "
      + "other. FP16 and BF16 each accumulate into their own width as well as "
      + "into FP32, as they do on Xe2. INT4 is a matrix operand "
      + "in two shapes, one packing twice the depth per lane. FP6 (E2M3 and "
      + "E3M2) and FP4 (E2M1) have no instruction on this unit, matrix or "
      + "convert. The scaled matrix instruction that selects those element "
      + "types is not in this ISA, and neither is a block-scaled format.",
    source: [
      ['AMD — "RDNA 4" Instruction Set Architecture Reference Guide',
       "https://gpuopen.com/download/rdna4-instruction-set-architecture.pdf"],
      ["AMD — RDNA 4 architecture, Hot Chips 2025 (PDF)",
       "https://hc2025.hotchips.org/assets/program/conference/day1/8_amd_pomianowski_final.pdf"],
      ["AMD — rocWMMA precision support",
       "https://rocm.docs.amd.com/projects/rocWMMA/en/develop/api-reference/data-type-support.html"],
    ],
    dtypes: {
      int1: c, int2: c, int4: m("INT32"),
      fp4e2m1: n, nvfp4: n, mxfp4: n, bfp2: n, bfp4: n,
      fp6e3m2: n, fp6e2m3: n, mxfp6: n,
      int8: m("INT32"), uint8: m("INT32"),
      fp8e4m3: m("FP32"), fp8e5m2: m("FP32"), mxfp8: n, bfp8: n,
      fp16: m("FP16 / FP32"), bf16: m("BF16 / FP32"), tf32: n,
      fp32: v, fp64: v,
    },
  },

  rdna2: {
    label: "RDNA 2",
    engine: "no matrix engine — vector dots",
    note:
      "The one architecture here whose graphics units have no matrix engine at "
      + "all: WMMA arrives with RDNA 3 and MFMA stayed on CDNA, so RDNA 2 "
      + "multiplies matrices the way CPUs do — short dot products issued on the "
      + "vector lanes. The integer dots are real hardware instructions "
      + "(V_DOT4 over four 8-bit values, V_DOT8 over eight 4-bit ones), the "
      + "fp16 dot pairs two, and everything narrower or float-8 waits for the "
      + "next generations. The matrix column of this table is the matrix rate "
      + "this part does not have; its vector dots still run at ALU rate.",
    source: [
      ["AMD — RDNA 2 “Shader” Instruction Set Architecture Reference Guide",
       "https://docs.amd.com/v/u/en-US/rdna2-shader-instruction-set-architecture"],
    ],
    dtypes: {
      int1: n, int2: n,
      int4: v,
      fp4e2m1: n, nvfp4: n, mxfp4: n, bfp2: n, bfp4: n,
      fp6e3m2: n, fp6e2m3: n, mxfp6: n,
      int8: v, uint8: v,
      fp8e4m3: n, fp8e5m2: n, mxfp8: n, bfp8: n,
      fp16: v, bf16: n, tf32: n,
      fp32: v, fp64: v,
    },
  },

  xehpg: {
    label: "Xe-HPG (Alchemist)",
    engine: "XMX matrix engine (DPAS, SIMD8 sub-group)",
    note:
      "The DPAS matrix path one generation before Xe2, at sub-group size 8 "
      + "rather than 16: half the output columns per instruction, so the same "
      + "GEMM needs twice the dispatches. The published extension list at SIMD8 "
      + "covers 8-bit and 4-bit integers in signed, unsigned and mixed pairings "
      + "plus fp16 and bf16 into FP32; Intel's architecture introduction adds "
      + "2-bit integers and a 16-bit accumulator for the 16-bit floats. TF32 "
      + "is not here, and neither is any 8-bit float. FP64 has no native "
      + "path on this generation.",
    source: [
      ["Khronos — cl_intel_subgroup_matrix_multiply_accumulate",
       "https://registry.khronos.org/OpenCL/extensions/intel/cl_intel_subgroup_matrix_multiply_accumulate.html"],
      ["Intel — Introduction to the Xe-HPG architecture",
       "https://www.intel.com/content/www/us/en/developer/articles/technical/introduction-to-the-xe-hpg-architecture.html"],
      ["Intel — oneAPI GPU optimization guide, Xe GPU architecture",
       "https://www.intel.com/content/www/us/en/docs/oneapi/optimization-guide-gpu/2025-2/intel-xe-gpu-architecture.html"],
    ],
    dtypes: {
      int1: n, int2: m("INT32"), int4: m("INT32"),
      fp4e2m1: n, nvfp4: n, mxfp4: n, bfp2: n, bfp4: n,
      fp6e3m2: n, fp6e2m3: n, mxfp6: n,
      int8: m("INT32"), uint8: m("INT32"),
      fp8e4m3: n, fp8e5m2: n, mxfp8: n, bfp8: n,
      fp16: m("FP16 / FP32"), bf16: m("BF16 / FP32"), tf32: n,
      fp32: v, fp64: n,
    },
  },

  xe2: {
    label: "Xe2 (Battlemage)",
    engine: "XMX systolic array",
    note:
      "The integer specialist: 4- and 8-bit matrix operands in signed, "
      + "unsigned and mixed-sign pairings — signed against unsigned at the same "
      + "width — as separate instructions rather than as a single signed form. At sub-group 16, FP16 and BF16 can also "
      + "accumulate into their own width. Against that, it has no 8-bit float "
      + "matrix path at all, a limit it shares with its predecessor: low "
      + "precision on these parts means integer.",
    source: [
      ["Khronos — cl_intel_subgroup_matrix_multiply_accumulate",
       "https://registry.khronos.org/OpenCL/extensions/intel/cl_intel_subgroup_matrix_multiply_accumulate.html"],
      ["Intel — oneAPI DPC++ joint_matrix extension, supported combinations",
       "https://github.com/intel/llvm/blob/sycl/sycl/doc/extensions/experimental/sycl_ext_matrix/sycl_ext_oneapi_matrix.asciidoc"],
      ["Intel — oneAPI GPU optimization guide, Xe GPU architecture",
       "https://www.intel.com/content/www/us/en/docs/oneapi/optimization-guide-gpu/2025-2/intel-xe-gpu-architecture.html"],
    ],
    dtypes: {
      int1: c, int2: u, int4: m("INT32"),
      fp4e2m1: u, nvfp4: n, mxfp4: n, bfp2: n, bfp4: n,
      fp6e3m2: u, fp6e2m3: u, mxfp6: n,
      int8: m("INT32"), uint8: m("INT32"),
      fp8e4m3: u, fp8e5m2: u, mxfp8: n, bfp8: n,
      fp16: m("FP16 / FP32"), bf16: m("BF16 / FP32"), tf32: m("FP32"),
      fp32: v, fp64: v,
    },
  },

  tensix: {
    label: "Tensix",
    engine: "Tensix matrix unit (FPU)",
    note:
      "The odd one out in two ways. Its native narrow formats are block float, "
      + "abbreviated BFP — a block of values sharing one exponent, each element "
      + "carrying a sign and mantissa. Tenstorrent prints those formats as "
      + "BLOCKFP2, BLOCKFP4 and BLOCKFP8. An element's width is its share of a "
      + "block rather than a standalone number, so the BFP8 and BFP4 rows are "
      + "those shared-exponent formats, and the FP8 row beside them is the "
      + "per-element 8-bit float. And its accumulator is not fixed by the instruction: "
      + "results land in the DEST register file, which holds twice as many "
      + "entries in 16-bit mode as in 32-bit, making accumulator width a "
      + "per-kernel choice with a capacity cost rather than a property of the "
      + "operand.",
    source: [
      ["Tenstorrent — tt-isa-documentation, Blackhole",
       "https://github.com/tenstorrent/tt-isa-documentation/blob/main/BlackholeA0/README.md"],
      ["Tenstorrent — tt-isa-documentation, Wormhole B0",
       "https://github.com/tenstorrent/tt-isa-documentation/blob/main/WormholeB0/README.md"],
      ["Tenstorrent — Blackhole & TT-Metalium, Hot Chips 2024 (PDF)",
       "https://hc2024.hotchips.org/assets/program/conference/day1/88_HC2024.Tenstorrent.Jasmina.Davor.v7.pdf"],
    ],
    dtypes: {
      int1: c, int2: c, int4: c,
      fp4e2m1: n, nvfp4: n, mxfp4: n, bfp2: m("FP16 / FP32"), bfp4: m("FP16 / FP32"),
      fp6e3m2: n, fp6e2m3: n, mxfp6: n,
      int8: m("INT32"), uint8: m("INT32"),
      fp8e4m3: c, fp8e5m2: c, mxfp8: n, bfp8: m("FP16 / FP32"),
      fp16: m("FP16 / FP32"), bf16: m("FP16 / FP32"), tf32: m("FP16 / FP32"),
      fp32: v, fp64: n,
    },
  },

  rknpu3: {
    label: "RKNPU3",
    engine: "RKNN NPU core",
    note:
      "Mixed precision across integer and float: INT4, INT8 and INT16 alongside "
      + "FP8 (E4M3), FP16 and BF16 are NPU operands. INT16 has no row in this "
      + "table. Beside the NPU, the three RISC-V cores carry a scalar FPU with "
      + "half, single and double precision, and two of them a 128-bit vector "
      + "unit; this column is the NPU's.",
    source: [
      ["Rockchip — RK1820/RK1828 Datasheet, Rev 1.4 (PDF)",
       "https://www.rockchip.fr/RK182X%20datasheet%20V1.4.pdf"],
      ["Rockchip — rknn3-toolkit (GitHub)",
       "https://github.com/airockchip/rknn3-toolkit"],
    ],
    dtypes: {
      int1: u, int2: u, int4: m("—"),
      fp4e2m1: u, nvfp4: u, mxfp4: u, bfp2: u, bfp4: u,
      fp6e3m2: u, fp6e2m3: u, mxfp6: u,
      int8: m("—"), uint8: u,
      fp8e4m3: m("—"), fp8e5m2: u, mxfp8: u, bfp8: u,
      fp16: m("—"), bf16: m("—"), tf32: u,
      fp32: u, fp64: u,
    },
  },
};

// Which architecture answers for each SKU. Three parts per architecture on the
// NVIDIA side and four on the Tenstorrent side, and they answer identically --
// and the integrated Xe2-LPG part answers with the two discrete Xe2 cards,
// whose matrix surface it repeats -- that is the point of keying this by
// architecture rather than by part.
export const SKU_ARCH = {
  "r9700": "rdna4",
  "gfx1036": "rdna2",
  "b50": "xe2",
  "b70": "xe2",
  "a370m": "xehpg",
  "lnl-arc140v": "xe2",
  "rtx-pro-6000": "blackwell",
  "rtx-5090": "blackwell",
  "dgx-spark": "blackwell",
  "n150d": "tensix",
  "n300d": "tensix",
  "p150a": "tensix",
  "p300c": "tensix",
  "rk1820": "rknpu3",
  "rk1828": "rknpu3",
};

// Column order for the table: one column per architecture, not per SKU.
export const ARCH_ORDER = ["rdna2", "rdna4", "xehpg", "xe2", "blackwell", "tensix", "rknpu3"];

// Formats whose only path is one architecture, read off the cells above.
// `none` is an empty column. `convert` and `vector` both count as a path, so
// a format another architecture only widens is not private. The landing page
// prints this; it is not a second catalogue.
export function privateFormats() {
  const out = {};
  for (const k of ARCH_ORDER) out[k] = [];
  for (const row of ROWS) {
    const key = row[0];
    const holders = ARCH_ORDER.filter((k) => {
      const d = ARCH[k].dtypes[key] || { level: "none" };
      return d.level !== "none" && d.level !== "unknown";
    });
    if (holders.length === 1) out[holders[0]].push(row);
  }
  return out;
}
