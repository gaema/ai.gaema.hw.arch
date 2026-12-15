// Shared Rockchip RK182X structure, used by the RK1820 and the RK1828.
//
// The two chips are one design with two amounts of memory: the same three
// RISC-V cores, the same eight RKNN NPU cores, the same 20 TOPS INT8 headline
// and the same interfaces, differing in the DRAM stacked on the logic die —
// 2.5 GB against 5 GB — and in the model size each is pitched at. Keeping one
// definition here means a correction lands on both pages at once.
//
// These parts are coprocessors, not cards: a chip in a 19 × 19 mm package that
// goes onto a module or a carrier board, driven by a host processor over PCIe
// or USB. The rows a card answers with its board — board power, cooling — read
// “—” here, because a module's power draw is a property of the module, not of
// the silicon.

import { band, field } from "./_floorplan.js";

// The GPU pages' MAP_NOTE talks about banked last-level caches, which this
// part does not have; the same disclaimer, worded for it.
const RK_MAP_NOTE =
  "A logical floorplan, not a die photo. The blocks are the vendor's block "
  + "diagram; the geometry is not — block sizes and positions here are chosen "
  + "so every unit is visible and labelled, not to scale or to physical "
  + "location on silicon.";

const NPU_DTYPES = "INT4 · INT8 · INT16 · FP8 · FP16 · BF16";

function rknnCore(i) {
  return {
    id: "rknn" + i, label: "RKNN core " + i, kind: "matrix", count: null,
    note: "one of the eight NPU cores, and the unit a network's layers are dispatched onto. It takes integer and float operands in mixed precision — " + NPU_DTYPES + " — and the eight together make up the chip's 20 TOPS INT8 headline. Work can be pinned to any subset of the eight",
    specs: [
      ["Operand formats", NPU_DTYPES],
      ["Share of headline", "1 of 8 cores · 20 TOPS INT8 chip-wide"],
      ["Clock", "—"],
      ["Local SRAM", "—"],
    ],
  };
}

function riscv(id, label, vector, role) {
  return {
    id, label, kind: vector ? "compute" : "sched",
    note: role,
    specs: [
      ["ISA", vector ? "RV64GCBV" : "RV64GCB"],
      ["Vector unit", vector ? "128-bit" : "none"],
      ["FPU", "half, single and double precision"],
      ["L1", "32 KB instruction + 32 KB data"],
      ["L2", "128 KB, private to this core"],
    ],
    cols: 2,
    children: [
      { id: "l1", label: "L1 — 32 KB I + 32 KB D", kind: "cache",
        note: "split instruction and data caches, private to the core" },
      { id: "l2", label: "L2 — 128 KB", kind: "cache",
        note: "a private 128 KB second level per core, not a shared slab: each of the three cores carries its own" },
    ],
  };
}

const SRV_NOTE = "the system core: a 64-bit RISC-V core without a vector unit (RV64GCB), drawn as control rather than compute because it is the one of the three with no vector path";
const VRV_NOTE = "an application core: 64-bit RISC-V with the vector extension and a 128-bit vector unit (RV64GCBV). The two of these are where general-purpose and vector work that is not an NPU layer can run on the chip itself, without a round trip to the host";

export function rk182x(o) {
  return {
    id: o.id,
    name: o.name,
    vendor: "Rockchip",
    vendorKey: "rockchip",
    arch: "RKNPU3 (RK182X)",
    die: o.die,
    tagline: o.tagline,

    spec: {
      "Architecture": "RKNPU3 — RK182X coprocessor",
      "Die": o.die,
      "Process node": "—",
      "Transistors": "—",
      "Die area": "—",
      "Execution unit": "RKNN NPU core",
      "Units enabled": "8 RKNN cores",
      "Matrix engines": "8 RKNN cores — 20 TOPS INT8",
      "On-chip memory": "512 KB system SRAM · 128 KB L2 per RISC-V core",
      "Memory": `${o.dram} DRAM, 3D-stacked on the logic die`,
      "Memory bus": "—",
      "Memory bandwidth": "—",
      "Board power": "— (a chip, not a card)",
      "Cooling": "— (set by the module or board)",
      "Host interface": "PCIe 2.1 ×1 (×2 controllers) or USB 3.0 · USB 2.0",
      "Scale-out link": "None",
    },

    extra: [
      ["Control cores", "3 × 64-bit RISC-V — 1 × RV64GCB, 2 × RV64GCBV"],
      ["RISC-V vector unit", "128-bit, on the two RV64GCBV cores"],
      ["RISC-V caches", "32 KB L1I + 32 KB L1D + 128 KB L2, per core"],
      ["NPU operand formats", NPU_DTYPES],
      ["DRAM bandwidth (vendor wording)", "“several hundred GB/s”"],
      ["Target model size", o.target],
      ["ROM · OTP", "32 KB · 8 Kbit (6.5 Kbit secure)"],
      ["PCIe", "2 × PCIe 2.1 ×1 controllers, RC or EP, 5 GT/s"],
      ["Ethernet", "1 × 10/100/1000 MAC, RGMII"],
      ["Media", "JPEG encode/decode · RGA 2D"],
      ["Package", "FCBGA 746, 19 × 19 mm, 0.65 mm pitch"],
      ["Junction temperature", "125 °C max"],
    ],

    compare: {
      "Execution unit": "RKNN NPU core",
      "Units on die": "8 RKNN cores + 3 RISC-V cores",
      "SIMD width": "128-bit vector unit on 2 RISC-V cores",
      "Matrix engine": "RKNN NPU core",
      "Matrix engines total": "8",
      "Last-level cache": "—",
      "Memory": `${o.dram} stacked DRAM`,
      "Bandwidth": "—",
      "Board power": "—",
      "Host link": "PCIe 2.1 ×1 or USB 3.0",
    },

    dieMap: {
      title: `Die map — ${o.die}`,
      cols: 8, rows: 7, cell: 62, cellH: 42,
      lede: `The whole chip: eight RKNN NPU cores in a four-by-two field, three RISC-V cores and 512 KB of system SRAM beside them, and ${o.dram} of DRAM that sits not beside the die but on top of it — stacked on the logic die and bonded through it, so there is no memory bus on the board at all.`,
      hint: "Hover a block for detail. Every NPU core and RISC-V core opens at its own place in the hierarchy below.",
      dataflow: {
        label: "Traced read",
        title: `One read: RKNN core → fabric → stacked DRAM`,
        kind: "stops",
        stops: [[2, 5], [2, 4], [2, 3]],
        note: `An NPU core's weights and activations live in the ${o.dram} of stacked DRAM. A read leaves the core, crosses the on-chip fabric and lands in a DRAM die directly above the logic — three stops, and the last one never leaves the package. That vertical bond, rather than a PCB trace to a memory chip, is what this part spends its silicon on.`,
      },
      interconnect: "Drawn as a labelled fabric band between the NPU field and the memory, because the claim is only that every block reaches the stacked DRAM and the system SRAM through on-chip fabric. No topology is asserted: this is not a mesh, and no per-core router is drawn.",
      tiles: [
        ...band(0, [
          { w: 3, kind: "io", label: "Combo PHY ×2", sub: "PCIe 2.1 ×1 or USB 3.0, each", path: "host",
            detail: "Two multi-protocol PHYs, each running either one lane of PCIe 2.1 at 5 GT/s — root complex or endpoint — or USB 3.0. As an endpoint, this is how a host processor drives the chip.",
            specs: [["PCIe", "2 × ×1, RC or EP, 5 GT/s"], ["USB 3.0", "1 × DRD controller"]] },
          { w: 1, kind: "io", label: "USB 2.0", path: "host",
            detail: "One USB 2.0 dual-role port, separate from the combo PHYs.",
            specs: [["Ports", "1 × DRD"]] },
          { w: 1, kind: "io", label: "GbE", sub: "RGMII", path: "periph",
            detail: "One 10/100/1000 Ethernet MAC on an RGMII interface.",
            specs: [["MAC", "10/100/1000"], ["Interface", "RGMII"]] },
          { w: 3, kind: "io", label: "Peripherals", sub: "SAI · SPI · I2C · UART · PWM · ADC", path: "periph",
            detail: "Low-speed I/O: 8-channel SAI, 2 × SPI, 5 × I2C, an SMBus slave, 3 × UART, 8-channel PWM, a TSADC and a SARADC, plus FSPI and an SD/eMMC controller for boot storage.",
            specs: [["SAI", "8-channel"], ["SPI / I2C / UART", "2 / 5 / 3"], ["Boot storage", "SPI, eMMC or SD/MMC"]] },
        ]),
        ...band(1, [
          { w: 2, kind: "sched", label: "SRV", sub: "RV64GCB · no vector", path: "cpu/srv",
            detail: "The system RISC-V core: 64-bit, no vector unit, 32 + 32 KB L1 and a private 128 KB L2.",
            specs: [["ISA", "RV64GCB"], ["L2", "128 KB"]] },
          { w: 2, kind: "compute", label: "VRV0", sub: "RV64GCBV · 128-bit vector", path: "cpu/vrv0",
            detail: "An application RISC-V core with a 128-bit vector unit, 32 + 32 KB L1 and a private 128 KB L2.",
            specs: [["ISA", "RV64GCBV"], ["Vector", "128-bit"], ["L2", "128 KB"]] },
          { w: 2, kind: "compute", label: "VRV1", sub: "RV64GCBV · 128-bit vector", path: "cpu/vrv1",
            detail: "The second application RISC-V core, identical to VRV0.",
            specs: [["ISA", "RV64GCBV"], ["Vector", "128-bit"], ["L2", "128 KB"]] },
          { w: 1, kind: "cache", label: "SRAM", sub: "512 KB", path: "sram",
            detail: "512 KB of system SRAM on the logic die.",
            specs: [["Capacity", "512 KB"]] },
          { w: 1, kind: "fixed", label: "ROM · OTP", sub: "32 KB · 8 Kbit", path: "rom",
            detail: "32 KB of boot ROM, which loads code from SPI, eMMC or SD/MMC or accepts it over USB 2.0, UART or PCIe, and 8 Kbit of one-time-programmable fuses, 6.5 Kbit of them secure.",
            specs: [["ROM", "32 KB"], ["OTP", "8 Kbit (6.5 Kbit secure)"]] },
        ]),
        ...band(2, [
          { w: 2, kind: "fixed", label: "JPEG codec", path: "media/jpeg",
            detail: "Fixed-function JPEG encode and decode, up to 65520 × 65520.",
            specs: [["Max size", "65520 × 65520"]] },
          { w: 2, kind: "fixed", label: "RGA", sub: "2D engine", path: "media/rga",
            detail: "The 2D raster engine — scale, rotate, colour-convert — for preparing images before an NPU layer sees them.",
            specs: [["Source", "up to 8192 × 8192"], ["Destination", "up to 4096 × 4096"]] },
          { w: 2, kind: "fixed", label: "Crypto engine", sub: "AES · SM2/3/4 · SHA · RSA · ECC", path: "crypto",
            detail: "Symmetric and public-key acceleration with a key ladder: AES, SM2/SM3/SM4, SHA, RSA-4096 and ECC-256.",
            specs: [["RSA", "up to 4096-bit"], ["ECC", "256-bit"]] },
          { w: 2, kind: "sched", label: "DMA · mailbox", sub: "12 mailboxes · 3 watchdogs", path: "sys",
            detail: "The system DMA controller and the twelve mailboxes the three RISC-V cores signal each other through, plus three watchdogs.",
            specs: [["Mailboxes", "12"], ["Watchdogs", "3"]] },
        ]),
        ...band(3, [{ w: 8, kind: "memory", label: `Stacked DRAM — ${o.dram}`, sub: "3D-stacked on the logic die · TSV / hybrid bonding", path: "dram",
          detail: `${o.dram} of DRAM in dies stacked directly on the logic die and connected through it by high-density through-silicon vias and hybrid bonding. There is no external memory interface for weights: the whole working set of a model lives in this stack, which is why capacity — ${o.dram} — is the line between this chip and its sibling. Drawn as a band beside the logic for legibility; physically it is above it.`,
          specs: [["Capacity", o.dram], ["Integration", "stacked on the logic die"], ["Bus width", "—"], ["Bandwidth", "—"]] }]),
        ...band(4, [{ w: 8, kind: "link", label: "On-chip fabric", sub: "NPU cores · RISC-V cores · SRAM ⇄ stacked DRAM",
          detail: "The interconnect on the logic die. Every NPU core, the three RISC-V cores, the SRAM and the I/O reach the stacked DRAM across it.",
          specs: [["Reaches", "every block on the die"]] }]),
        ...field({
          y0: 5, perRow: 4, rows: 2, w: 2,
          make: (i) => ({
            kind: "matrix", label: "RKNN core", sub: `#${i}`,
            path: "npu/rknn" + i,
            detail: `NPU core ${i} of 8. Mixed-precision operands — ${NPU_DTYPES} — and one eighth of the chip's 20 TOPS INT8.`,
            specs: [["Operands", NPU_DTYPES], ["Clock", "—"]],
          }),
        }),
      ],
      note: "The DRAM is drawn as a band on the same plane as the logic; on the chip it is a stack of dies bonded on top of it. Nothing is drawn as disabled: eight NPU cores is the published configuration. " + RK_MAP_NOTE,
      source: "Rockchip's RK1820/RK1828 datasheet block diagram",
    },

    root: {
      id: "chip", label: o.name, kind: "compute",
      note: `an NPU coprocessor: eight RKNN cores and three RISC-V cores on one logic die, with ${o.dram} of DRAM stacked on top of it, driven by a host processor over PCIe or USB. Everything a model needs at run time — weights, activations, the cache of a language model's past tokens — lives on the package`,
      cols: 4,
      children: [
        {
          id: "npu", label: "NPU — 8 RKNN cores", kind: "matrix", span: 2,
          note: "the eight NPU cores the chip's 20 TOPS INT8 is quoted across. Work is dispatched to any subset of the eight",
          specs: [["Cores", "8"], ["Peak", "20 TOPS INT8"], ["Operands", NPU_DTYPES]],
          cols: 4,
          children: Array.from({ length: 8 }, (_, i) => rknnCore(i)),
        },
        {
          id: "cpu", label: "RISC-V complex", kind: "compute", span: 2,
          note: "three 64-bit RISC-V cores, each with its own L1 and a private 128 KB L2: one system core without a vector unit, two application cores with one",
          specs: [["Cores", "3"], ["Vector", "128-bit, on 2 of 3"]],
          cols: 3,
          children: [
            riscv("srv", "SRV", false, SRV_NOTE),
            riscv("vrv0", "VRV0", true, VRV_NOTE),
            riscv("vrv1", "VRV1", true, VRV_NOTE),
          ],
        },
        {
          id: "dram", label: `Stacked DRAM — ${o.dram}`, kind: "memory",
          specs: [["Capacity", o.dram], ["Integration", "3D-stacked, TSV / hybrid bonding"], ["Bus width", "—"], ["Bandwidth", "—"]],
          note: `${o.dram} in dies bonded on top of the logic. The whole model lives here; there is no external DRAM interface to spill to`,
        },
        { id: "sram", label: "System SRAM — 512 KB", kind: "cache",
          specs: [["Capacity", "512 KB"]],
          note: "on-die SRAM shared across the chip" },
        { id: "rom", label: "Boot ROM · OTP", kind: "fixed",
          specs: [["ROM", "32 KB"], ["OTP", "8 Kbit"]],
          note: "the boot ROM boots from SPI, eMMC or SD/MMC, or takes its code over USB 2.0, UART or PCIe" },
        { id: "sys", label: "DMA · mailboxes · watchdogs", kind: "sched",
          specs: [["Mailboxes", "12"], ["Watchdogs", "3"]],
          note: "the system DMA controller and the mailboxes the RISC-V cores signal each other through" },
        {
          id: "media", label: "Media", kind: "fixed",
          note: "fixed-function image blocks that run alongside the NPU",
          cols: 2,
          children: [
            { id: "jpeg", label: "JPEG codec", kind: "fixed", note: "encode and decode up to 65520 × 65520" },
            { id: "rga", label: "RGA 2D engine", kind: "fixed", note: "scale, rotate and colour-convert; 8192² source, 4096² destination" },
          ],
        },
        { id: "crypto", label: "Crypto engine", kind: "fixed",
          specs: [["Algorithms", "AES · SM2/3/4 · SHA · RSA-4096 · ECC-256"]],
          note: "hardware crypto with a key ladder" },
        { id: "host", label: "Host interfaces", kind: "io",
          specs: [["PCIe", "2 × PCIe 2.1 ×1, RC or EP, 5 GT/s"], ["USB", "USB 3.0 DRD (on a combo PHY) · USB 2.0 DRD"]],
          note: "two combo PHYs, each one lane of PCIe 2.1 or USB 3.0, plus a separate USB 2.0 port. As a PCIe endpoint or a USB device this is the path a host uses to load a model and exchange tensors" },
        { id: "periph", label: "Peripherals", kind: "io",
          specs: [["Ethernet", "10/100/1000, RGMII"], ["Other", "SAI · 2 SPI · 5 I2C · SMBus · 3 UART · PWM · TSADC · SARADC"]],
          note: "low-speed I/O and one gigabit Ethernet MAC" },
      ],
    },

    sources: [
      ["Rockchip — RK1820/RK1828 Datasheet, Rev 1.4 (PDF)", "https://www.rockchip.fr/RK182X%20datasheet%20V1.4.pdf"],
      ["Rockchip — RK182X series product page", "https://www.rock-chips.com/a/en/products/RK18_Series/2025/1114/2114.html"],
      ["Rockchip — RK182X AIoT 2.0 presentation, May 2026 (PDF)", "https://pdf.dfcfw.com/pdf/H3_AP202605071822028357_1.pdf"],
      ["Rockchip — rknn3-toolkit (GitHub)", "https://github.com/airockchip/rknn3-toolkit"],
      ["Firefly — RK182X development kit documentation", "https://community.t-firefly.com/en/docs/products/development-kits/RK182X-Development-Kit/started"],
    ],
  };
}
