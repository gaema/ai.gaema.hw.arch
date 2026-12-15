// NVIDIA DGX Spark -- the GB10 Grace Blackwell Superchip: an Arm CPU die and a
// Blackwell GPU die on one package, sharing one pool of LPDDR5X.
// Every figure here is from a published vendor or press source; see `sources`.
//
// The unusual thing about this part, and the reason it is on this site next to
// nine discrete cards, is that it has NO framebuffer of its own. Every other
// entry here budgets memory as a private pool the host copies into over PCIe;
// on GB10 the GPU's memory IS the system memory, so capacity is shared with the
// operating system and bandwidth is shared with the CPU.

import { band, field, memBand, MAP_NOTE } from "./_floorplan.js";
import { sm, processingBlock } from "./_blackwell.js";

const SM_COUNT = 48;

// GB10's SM, as NVIDIA's GB10 whitepaper counts it: 128 CUDA cores and one
// fifth-generation Tensor Core per SM (48 in all), rather than the GB202 cards'
// four. The processing blocks keep their CUDA cores; the Tensor Core is drawn
// once at SM level.
const gb10Block = {
  ...processingBlock,
  note: "32 CUDA cores with their own scheduler and register file",
  specs: [["Per SM", "4"], ["CUDA cores", "32"]],
  children: processingBlock.children.filter((c) => c.id !== "tc"),
};
const gb10Sm = (() => {
  const base = sm(SM_COUNT);
  return {
    ...base,
    count: SM_COUNT + " on the GPU die",
    note: "the streaming multiprocessor — the unit a CUDA thread block is scheduled onto. Four processing blocks (128 CUDA cores), one fifth-generation Tensor Core, one RT core, and 128 KB of L1 and shared memory",
    specs: [["Processing blocks", "4"], ["CUDA cores", "128"], ["Tensor Cores", "1 (5th gen)"], ["RT core", "1 (4th gen)"]],
    children: [
      ...[0, 1, 2, 3].map((k) => ({ ...gb10Block, id: "pb" + k, label: "Processing block " + k, count: null })),
      { id: "tc", label: "Tensor Core", kind: "matrix", span: 2,
        note: "the matrix unit, fifth generation, one per SM on GB10 — 48 in all. It takes 4-, 6- and 8-bit floats and their block-scaled forms, FP16, BF16, TF32 and INT8",
        specs: [["Per SM", "1"], ["Generation", "5th"]] },
      ...base.children.filter((c) => !c.id.startsWith("pb")),
    ],
  };
})();

export default {
  id: "dgx-spark",
  name: "DGX Spark",
  vendor: "NVIDIA",
  vendorKey: "nvidia",
  arch: "Grace Blackwell",
  die: "GB10",
  tagline:
    "Two 3 nm dies on one package — twenty Arm cores and a 48-SM Blackwell GPU — reading the same 128 GB of LPDDR5X. There is no framebuffer here: the GPU's memory is the system memory.",

  spec: {
    "Architecture": "NVIDIA Grace Blackwell",
    "Die": "GB10 Superchip — an Arm CPU die and a Blackwell GPU die on one package",
    "Process node": "TSMC 3 nm — both dies",
    "Transistors": "—",
    "Die area": "—",
    "Execution unit": "Streaming Multiprocessor (SM)",
    "Units enabled": "48 SMs in 4 GPCs",
    "Matrix engines": "48 Tensor Cores (5th gen, 1 per SM)",
    "On-chip memory": "24 MB GPU L2 · 24 MB CPU L3 (16 MB + 8 MB) · 16 MB system-level cache",
    "Memory": "128 GB LPDDR5X — coherent unified system memory, shared with the CPU",
    "Memory bus": "256-bit",
    "Memory bandwidth": "273 GB/s",
    "Board power": "140 W SoC TDP — 240 W system power supply",
    "Cooling": "Active — integrated in a 150 × 150 × 50.5 mm desktop chassis",
    "Host interface": "None — the CPU is on the package, over NVLink-C2C",
    "Scale-out link": "ConnectX-7 NIC — 200 Gb/s, 2 QSFP ports, on two PCIe 5.0 ×4 links from the SoC",
  },

  extra: [
    ["CUDA cores", "6,144"],
    ["CPU", "20 Arm v9.2 cores — 10 Cortex-X925 + 10 Cortex-A725"],
    ["CPU clusters", "2 × (5 X925 + 5 A725); L3 16 MB and 8 MB"],
    ["GPU boost clock", "2.4 GHz"],
    ["Die-to-die link", "NVLink-C2C"],
    ["FP4 (NVFP4)", "Up to 1 PFLOP, 2:4 sparse"],
    ["FP32", "31 TFLOPS"],
    ["NVLink-C2C bandwidth", "~600 GB/s aggregate"],
    ["Compute capability", "12.1 (sm_121)"],
    ["Architecture-specific target", "sm_121a — the `a` suffix is what enables the complete architecture-specific feature set; a family target (`f`) gets a superset of the baseline but a subset of those"],
    ["Storage", "Up to 4 TB self-encrypting NVMe"],
    ["Display", "1 × HDMI 2.1a, up to 3 × DisplayPort over USB-C"],
  ],

  compare: {
    "Execution unit": "Streaming Multiprocessor (SM)",
    "Units on die": "48 SM",
    "SIMD width": "4 × 32-wide processing blocks per SM",
    "Matrix engine": "Tensor Core (5th gen), 1 per SM",
    "Matrix engines total": "48",
    "Last-level cache": "24 MB L2 (GPU die)",
    "Memory": "128 GB LPDDR5X, unified with the CPU",
    "Bandwidth": "273 GB/s",
    "Board power": "140 W (SoC)",
    "Host link": "None — CPU on package, NVLink-C2C",
  },

  dieMap: {
    title: "Die map — GB10 Superchip",
    cols: 12, rows: 11, cell: 62, cellH: 40,
    lede:
      "Two dies, drawn one above the other with the die-to-die link between "
      + "them: twenty Arm cores in two clusters on top, forty-eight "
      + "Blackwell SMs below. Both reach the same 128 GB of LPDDR5X through the "
      + "same coherent fabric, which is why this map has no PCIe host link and "
      + "no separate frame buffer to draw.",
    hint: "Hover a block for detail. Every block opens at its own place in the hierarchy below.",
    interconnect:
      "NVLink-C2C joins the two dies, and the memory controllers are on the CPU "
      + "die, so a GPU read of the LPDDR5X crosses the link. Off the box, the only path is the "
      + "ConnectX-7 NIC, joined to the SoC by two independent PCIe 5.0 ×4 links "
      + "rather than one ×8.",
    dataflow: {
      label: "Traced read",
      title: "One read: SM → L2 → NVLink-C2C → memory fabric → LPDDR5X",
      kind: "stops",
      stops: [[5, 7], [5, 6], [5, 5], [5, 2], [5, 1]],
      note:
        "Five stops, and the last one is system memory, behind the memory "
        + "controllers on the CPU die. On every discrete card "
        + "on this site the equivalent read ends in DRAM the GPU owns, and "
        + "anything the host holds has to be copied across PCIe first. Here "
        + "the CPU wrote that address into the same coherent pool the SM is "
        + "reading it from, so no copy is needed. The cost moves rather than "
        + "disappearing — capacity is shared with the operating system, and the "
        + "273 GB/s is shared with the CPU rather than being the GPU's alone.",
    },
    tiles: [
      ...band(0, [
        { w: 4, kind: "io", label: "ConnectX-7 NIC", sub: "2 × QSFP · 2 × PCIe 5.0 ×4", path: "nic",
          detail: "The scale-out link, and the only high-rate path off the box: a 200 Gb/s ConnectX-7 NIC with two QSFP ports, attached to the SoC over two PCIe 5.0 ×4 links. One cable presents four 100G interfaces, which software can aggregate.",
          specs: [["NIC", "ConnectX-7, 200 Gb/s"], ["Ports", "2 × QSFP"], ["Host side", "2 × PCIe 5.0 ×4"], ["Host-side ceiling", "≈ 252 Gb/s per direction for the whole NIC"]] },
        { w: 4, kind: "io", label: "NVMe storage", sub: "up to 4 TB, self-encrypting", path: "nvme",
          detail: "Up to 4 TB of self-encrypting NVMe. A model larger than the 128 GB of memory starts here." },
        { w: 4, kind: "io", label: "Display + USB-C", sub: "HDMI 2.1a · 3 × DP over USB-C", path: "display",
          detail: "One HDMI 2.1a output and up to three DisplayPort streams over USB-C. Idle on a box doing only inference, and drawn here because it is one of the things that makes this a desktop rather than a card." },
      ]),
      ...memBand(1, 4, 12, "LPDDR5X", () => "2 × 32-bit",
        "Two of the eight 32-bit LPDDR5X interfaces that make the 256-bit bus. This is not a frame buffer: it is the machine's system memory, and the CPU beside it on the package is reading the same addresses.",
        [["This block", "2 of 8 · 32-bit each"],
         ["Whole memory subsystem", "256-bit, 273 GB/s"],
         ["DRAM on the board", "128 GB LPDDR5X, unified and coherent"]], "mem"),
      ...band(2, [{ w: 12, kind: "link", label: "Coherent memory fabric", sub: "one address space for both dies", path: "fabric",
        detail: "Every access from either die reaches LPDDR5X through here, and both dies see one coherent view of it. This is the block that removes the host copy: the GPU can address memory the CPU wrote without copying it first.",
        specs: [["Serves", "the CPU die and the GPU die"], ["Behind it", "128 GB LPDDR5X at 273 GB/s"]] }]),
      ...[0, 1].map((cl) => band(3 + cl, [
        ...Array.from({ length: 10 }, (_, i) => ({
          w: 1, kind: "compute", label: i < 5 ? "X925" : "A725", sub: `core ${i}`,
          path: i < 5 ? "cpu/c0" : "cpu/c1",
          detail: i < 5
            ? `One Arm Cortex-X925 performance core, up to 4 GHz, with 64 KB of L1. Cluster ${cl} has five of these beside five Cortex-A725.`
            : `One Arm Cortex-A725 efficiency core, up to 2.8 GHz, with 64 KB of L1. Cluster ${cl} has five of these beside five Cortex-X925.`,
          specs: [["Cluster", String(cl)], ["Architecture", "Arm v9.2"]],
        })),
        { w: 2, kind: "cache", label: cl === 0 ? "L3 — 16 MB" : "L3 — 8 MB", sub: `cluster ${cl}`, path: "cpu/l3",
          detail: cl === 0
            ? "16 MB of L3 for cluster 0. Cluster 1 has 8 MB, so 24 MB across the CPU die. The GPU's own 24 MB L2 is separate."
            : "8 MB of L3 for cluster 1; cluster 0 has 16 MB.",
          specs: [["This cluster", cl === 0 ? "16 MB" : "8 MB"], ["Total", "24 MB"]] },
      ])).flat(),
      ...band(5, [{ w: 12, kind: "link", label: "NVLink-C2C", sub: "die to die, inside the package", path: "c2c",
        detail: "The chip-to-chip link between the Arm CPU die and the Blackwell GPU die. It is what makes the pair one coherent machine rather than a CPU with an accelerator bolted to it — and it is inside the package, so nothing about it is a slot a user can see.",
        specs: [["Joins", "CPU die ⇄ GPU die"], ["Bandwidth", "~600 GB/s aggregate"]] }]),
      ...band(6, [{ w: 12, kind: "cache", label: "GPU L2 — 24 MB", sub: "shared by all 48 SMs", path: "gpu/l2",
        detail: "24 MB of L2 on the GPU die, shared by every SM. On a part with 273 GB/s behind it rather than four figures of it, keeping a working set resident here is a larger lever than it is on any discrete card on this site.",
        specs: [["Capacity", "24 MB"], ["Shared by", "48 SMs"]] }]),
      ...field({
        y0: 7, perRow: 12, rows: 4, w: 1,
        make: (i) => ({
          kind: "compute", label: "SM", sub: `#${i}`,
          path: "gpu/sm",
          detail: `Streaming multiprocessor ${i} of ${SM_COUNT}. 128 CUDA cores in four processing blocks, one fifth-generation Tensor Core, one RT core, and 128 KB of L1 and shared memory.`,
          specs: [["CUDA cores", "128"], ["Tensor Cores", "1 (5th gen)"], ["L1 / shared", "128 KB"]],
        }),
      }),
    ],
    note:
      "The two dies are drawn stacked with NVLink-C2C between them; the SM "
      + "field is the GPU die's 48 SMs and the two rows above the link are the "
      + "CPU die's twenty cores, one row per cluster. No harvest is drawn: 48 "
      + "SMs in 4 GPCs. " + MAP_NOTE,
    source: "NVIDIA's GB10 whitepaper and DGX Spark specifications, and its Hot Chips 2025 GB10 presentation",
  },

  root: {
    id: "card", label: "DGX Spark", kind: "compute",
    note: "one GB10 Superchip — an Arm CPU die and a Blackwell GPU die joined by NVLink-C2C — with 128 GB of LPDDR5X that both dies address coherently. The architectural fact worth carrying away is the one that has no analogue on the discrete cards here: there is no separate GPU memory. Capacity is shared with the operating system rather than reserved, and the 273 GB/s is the whole machine's, not the GPU's",
    cols: 4,
    children: [
      {
        id: "gpu", label: "Blackwell GPU die", kind: "compute", span: 2,
        note: "the GPU half of the package: 48 streaming multiprocessors in 4 GPCs — 6,144 CUDA cores and 48 fifth-generation Tensor Cores — behind 24 MB of L2, at a 2.4 GHz boost clock. NVIDIA quotes it at up to 1 PFLOP of NVFP4, 2:4 sparse",
        specs: [["SMs", "48"], ["CUDA cores", "6,144"], ["Tensor Cores", "48 (5th gen)"], ["L2", "24 MB"], ["Boost clock", "2.4 GHz"]],
        cols: 2,
        children: [
          gb10Sm,
          { id: "l2", label: "L2 cache — 24 MB", kind: "cache",
            note: "the GPU die's L2, shared by every SM. Behind it is LPDDR5X at 273 GB/s shared with the CPU — a fraction of what a discrete card of this generation has to itself — so the working set that fits here is the difference between arithmetic-bound and memory-bound",
            specs: [["Capacity", "24 MB"], ["Shared by", "48 SMs"]] },
        ],
      },
      {
        id: "cpu", label: "Arm CPU die", kind: "compute", span: 2,
        note: "twenty Arm v9.2 cores in two clusters, each of five Cortex-X925 and five Cortex-A725, with 16 MB of L3 in one cluster and 8 MB in the other. It is the machine's host processor, not a helper: the GPU has no other CPU to be attached to",
        specs: [["Cores", "20"], ["Clusters", "2 × (5 X925 + 5 A725)"], ["L3", "16 MB + 8 MB = 24 MB"], ["Architecture", "Arm v9.2"]],
        cols: 2,
        children: [
          { id: "c0", label: "Cortex-X925 ×10", kind: "compute",
            note: "the performance half of the twenty cores, up to 4 GHz; five in each cluster" },
          { id: "c1", label: "Cortex-A725 ×10", kind: "compute",
            note: "the efficiency half of the twenty cores, up to 2.8 GHz; five in each cluster" },
          { id: "l3", label: "L3 — 16 MB + 8 MB", kind: "cache", span: 2,
            note: "16 MB in cluster 0 and 8 MB in cluster 1, 24 MB across the die. Separate from the GPU die's 24 MB L2",
            specs: [["Cluster 0", "16 MB"], ["Cluster 1", "8 MB"], ["Total", "24 MB"]] },
        ],
      },
      {
        id: "c2c", label: "NVLink-C2C", kind: "link", span: 2,
        note: "the die-to-die interconnect inside the package, and the reason the two dies behave as one coherent machine. Every other part on this site reaches its host across PCIe and pays a copy to do it",
        specs: [["Joins", "CPU die ⇄ GPU die"], ["Bandwidth", "~600 GB/s aggregate"]],
      },
      {
        id: "fabric", label: "Coherent memory fabric", kind: "link", span: 2,
        note: "one address space over the LPDDR5X, seen the same way by both dies. This is what a unified-memory part means in practice: the GPU reads what the CPU wrote without a copy",
        specs: [["Serves", "both dies"], ["Behind it", "128 GB LPDDR5X"]],
      },
      {
        id: "mem", label: "128 GB LPDDR5X", kind: "memory", span: 2,
        note: "the system memory, and the GPU's memory, and the same bytes. 256 bits wide for 273 GB/s. Budgeting it as a private GPU pool is the mistake this part invites: the operating system and every process on the box are drawing from the same 128 GB, and the CPU's traffic and the GPU's share one 273 GB/s",
        specs: [["Capacity", "128 GB"], ["Bus", "256-bit"], ["Bandwidth", "273 GB/s"], ["Owned by", "both dies, coherently"]],
      },
      { id: "nic", label: "ConnectX-7 NIC — 200 Gb/s, 2 × QSFP", kind: "io",
        note: "the scale-out link, and the only high-rate path off the box. The NIC reaches the SoC through two PCIe 5.0 ×4 links instead of one ×8; one cable presents four 100G interfaces, and software can aggregate them. One PCIe 5.0 ×4 link carries 32 GT/s × 4 lanes × 128/130 ≈ 126 Gb/s each way, so the two come to about 252 Gb/s per direction before protocol overhead. Against memory, the 200 Gb/s NIC's 25 GB/s is 9.2% of the 273 GB/s LPDDR5X. NVIDIA supports up to three units cabled directly and up to four through a switch",
        specs: [["NIC", "ConnectX-7, 200 Gb/s"], ["Ports", "2 × QSFP"], ["Host side", "2 × PCIe 5.0 ×4 — four 100G interfaces per cable"], ["Host-side ceiling", "≈ 252 Gb/s per direction (2 × 32 GT/s × 4 lanes × 128/130)"], ["NIC vs memory", "25 GB/s = 9.2% of 273 GB/s"], ["Direct cabling", "up to 3 units"], ["Through a switch", "up to 4 units"]] },
      { id: "nvme", label: "NVMe — up to 4 TB", kind: "io",
        note: "up to 4 TB of self-encrypting NVMe storage" },
      { id: "display", label: "Display outputs", kind: "io",
        note: "HDMI 2.1a plus up to three DisplayPort streams over USB-C; idle on a box doing only inference" },
    ],
  },

  dieNote:
    "GB10 is drawn as two dies on one package: 48 SMs in 4 GPCs, no harvest drawn.",

  sources: [
    ["NVIDIA — DGX Spark specifications", "https://www.nvidia.com/en-us/products/workstations/dgx-spark/"],
    ["NVIDIA — GB10, Hot Chips 2025 (PDF)", "https://hc2025.hotchips.org/assets/program/conference/day2/21_nvidia_skende_final.pdf"],
    ["NVIDIA — GB10 Superchip whitepaper (PDF)", "https://www.nvidia.com/content/dam/en-zz/Solutions/dgx-spark/nvidia-gb10-superchip-whitepaper.pdf"],
    ["Chips and Cheese — GB10's Arm CPU clusters", "https://old.chipsandcheese.com/?p=37687"],
    ["NVIDIA — Grace Blackwell on every desk (GB10 announcement)", "https://nvidianews.nvidia.com/news/nvidia-puts-grace-blackwell-on-every-desk-and-at-every-ai-developers-fingertips"],
    ["NVIDIA — CUDA Programming Guide: compute capabilities, architecture- and family-specific targets", "https://docs.nvidia.com/cuda/cuda-programming-guide/05-appendices/compute-capabilities.html"],
    ["ServeTheHome — NVIDIA outlines the GB10 SoC architecture at Hot Chips 2025", "https://www.servethehome.com/nvidia-outlines-gb10-soc-architecture-at-hot-chips-2025/"],
    ["Chips and Cheese — Analyzing NVIDIA GB10's GPU", "https://chipsandcheese.com/p/analyzing-nvidia-gb10s-gpu"],
    ["NVIDIA — DGX Spark User Guide: Spark Stacking", "https://docs.nvidia.com/dgx/dgx-spark/spark-clustering.html"],
    ["NVIDIA — Sync Cluster Assistant for ConnectX-7 multi-node clusters", "https://docs.nvidia.com/sync/latest/cluster-assistant.html"],
  ],
};
