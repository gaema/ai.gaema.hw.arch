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
//
// The die map follows the vendor's block diagram: three columns, with the
// system peripherals on the left, the CPU / NPU cluster, multimedia and
// external-memory interface in the centre, and connectivity and embedded
// memory on the right. The groups in the hierarchy are the same six groups.

const NPU_DTYPES = "INT4 · INT8 · INT16 · FP8 · FP16 · BF16";

const RK_MAP_NOTE =
  "A logical floorplan, not a die photo. The three columns and the grouping "
  + "inside them are the vendor's block diagram; the geometry is not — block "
  + "sizes and positions here are chosen so every unit is visible and "
  + "labelled, not to scale or to physical location on silicon.";

// The grid: 3 columns of system peripherals, 8 of CPU / NPU cluster, 3 of
// connectivity and embedded memory; 6 rows. The centre column runs in the
// vendor's order: two RISC-V cores with a VPU, the one without, RKNN ×8,
// multimedia, then the external memory interface.
const L = 0, C = 3, R = 11;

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

const RISCV_TILE = (x, y, w, id, label, sub, detail, isa, vec) => ({
  x, y, w, h: 1, kind: vec ? "compute" : "sched", label, sub, path: "cluster/" + id, detail,
  specs: [["ISA", isa], ["Vector", vec ? "128-bit" : "none"], ["L2", "128 KB"]],
});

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
      cols: 14, rows: 6, cell: 56, cellH: 46,
      lede: `The whole chip in the vendor's three columns: system peripherals on the left; in the centre the CPU / NPU cluster — three RISC-V cores over eight RKNN NPU cores — with the multimedia blocks and the boot-storage interface below it; connectivity and embedded memory on the right. The embedded memory includes the ${o.dram} of DRAM, which sits not beside the logic but on top of it — stacked on the die and bonded through it, so there is no memory bus on the board at all.`,
      hint: "Hover a block for detail. Every NPU core and RISC-V core opens at its own place in the hierarchy below.",
      dataflow: {
        label: "Traced read",
        title: "One read: RKNN core → stacked DRAM",
        kind: "stops",
        stops: [[C + 6, 3], [R, 5]],
        note: `An NPU core's weights and activations live in the ${o.dram} of stacked DRAM. A read leaves the core and lands in a DRAM die bonded directly above the logic — two named stops, and the second never leaves the package. The on-chip path between the two is not drawn.`,
      },
      interconnect: "Not drawn: no on-chip topology is asserted — no fabric band, no mesh, no routers. The blocks share one logic die and reach the stacked DRAM through it.",
      tiles: [
        // --- left: system peripherals -------------------------------------
        { x: L, y: 0, w: 3, h: 1, kind: "sched", label: "Clock & reset · PMU", sub: "PLL · PVTPLL", path: "sys/clk",
          detail: "Clock and reset generation, the power-management unit, the PLLs and a PVTPLL — the clock source that tracks process, voltage and temperature.",
          specs: [["Blocks", "CRU · PMU · PLL · PVTPLL"]] },
        { x: L, y: 1, w: 3, h: 1, kind: "sched", label: "Timer · watchdog · NPOR", sub: "3 watchdogs", path: "sys/timer",
          detail: "System timers, three watchdogs and the power-on reset.",
          specs: [["Watchdogs", "3"]] },
        { x: L, y: 2, w: 3, h: 1, kind: "sched", label: "RKDMA", sub: "system DMA", path: "sys/dma",
          detail: "The system DMA controller.",
          specs: [["Role", "memory-to-memory and peripheral DMA"]] },
        { x: L, y: 3, w: 3, h: 1, kind: "fixed", label: "RKCE", sub: "crypto engine", path: "sys/crypto",
          detail: "Symmetric and public-key acceleration with a key ladder: AES, SM2/SM3/SM4, SHA, RSA-4096 and ECC-256.",
          specs: [["RSA", "up to 4096-bit"], ["ECC", "256-bit"]] },
        { x: L, y: 4, w: 3, h: 1, kind: "sched", label: "Mailbox · spinlock", sub: "12 mailboxes", path: "sys/mbox",
          detail: "The twelve mailboxes and the hardware spinlock the three RISC-V cores signal and synchronise through.",
          specs: [["Mailboxes", "12"]] },
        { x: L, y: 5, w: 3, h: 1, kind: "io", label: "SARADC · TSADC · PWM", path: "sys/adc",
          detail: "A 13-bit SARADC with two inputs, a three-channel temperature sensor, and 8-channel PWM.",
          specs: [["SARADC", "13-bit, 2 inputs"], ["TSADC", "3 channels"], ["PWM", "8 channels"]] },

        // --- centre: CPU / NPU cluster ------------------------------------
        RISCV_TILE(C, 0, 4, "vrv0", "RISC-V · VRV0", "128-bit VPU · 128 KB L2",
          "An application RISC-V core with a 128-bit vector unit, 32 + 32 KB L1 and a private 128 KB L2.", "RV64GCBV", true),
        RISCV_TILE(C + 4, 0, 4, "vrv1", "RISC-V · VRV1", "128-bit VPU · 128 KB L2",
          "The second application RISC-V core, identical to VRV0.", "RV64GCBV", true),
        RISCV_TILE(C, 1, 8, "srv", "RISC-V · SRV", "no VPU · 128 KB L2",
          "The system RISC-V core: 64-bit, no vector unit, 32 + 32 KB L1 and a private 128 KB L2.", "RV64GCB", false),
        ...Array.from({ length: 8 }, (_, i) => ({
          x: C + 2 * (i % 4), y: 2 + Math.floor(i / 4), w: 2, h: 1,
          kind: "matrix", label: "RKNN core", sub: `#${i}`,
          path: "cluster/npu/rknn" + i,
          detail: `NPU core ${i} of 8. Mixed-precision operands — ${NPU_DTYPES} — and one eighth of the chip's 20 TOPS INT8.`,
          specs: [["Operands", NPU_DTYPES], ["Clock", "—"]],
        })),
        { x: C, y: 4, w: 4, h: 1, kind: "fixed", label: "JPEG decoder / encoder", path: "media/jpeg",
          detail: "Fixed-function JPEG encode and decode, up to 65520 × 65520.",
          specs: [["Max size", "65520 × 65520"]] },
        { x: C + 4, y: 4, w: 4, h: 1, kind: "fixed", label: "RGA", sub: "2D engine", path: "media/rga",
          detail: "The 2D raster engine — scale, rotate, colour-convert — for preparing images before an NPU layer sees them.",
          specs: [["Source", "up to 8192 × 8192"], ["Destination", "up to 4096 × 4096"]] },
        { x: C, y: 5, w: 8, h: 1, kind: "io", label: "External memory interface", sub: "SPI NOR · SDMMC", path: "extmem",
          detail: "Boot and storage only: FSPI for SPI NOR, and one SDMMC controller that runs eMMC 4.51 HS200 or SD 3.0 / SDIO 3.0. There is no external DRAM interface — the DRAM is in the stack.",
          specs: [["SPI NOR", "FSPI"], ["SDMMC", "eMMC 4.51 HS200 · SD 3.0 / SDIO 3.0"]] },

        // --- right: connectivity, then embedded memory --------------------
        { x: R, y: 0, w: 3, h: 1, kind: "io", label: "USB 3.0 / 2.0 DRD", path: "conn/usb",
          detail: "A USB 3.0 dual-role controller on one of the two combo PHYs, and a separate USB 2.0 dual-role port.",
          specs: [["USB 3.0", "1 × DRD, on a combo PHY"], ["USB 2.0", "1 × DRD"]] },
        { x: R, y: 1, w: 3, h: 1, kind: "io", label: "PCIe ×1 dual-mode ×2", sub: "RC or EP · 5 GT/s", path: "conn/pcie",
          detail: "Two PCIe 2.1 controllers, each one lane at 5 GT/s, each a root complex or an endpoint. They share the two combo PHYs with USB 3.0. As an endpoint, this is how a host processor drives the chip.",
          specs: [["Controllers", "2 × ×1"], ["Mode", "RC or EP"], ["Rate", "5 GT/s"]] },
        { x: R, y: 2, w: 3, h: 1, kind: "io", label: "UART · I2C · SPI · SAI", sub: "GPIO · SMBus · RGMII", path: "conn/periph",
          detail: "3 × UART, 5 × I2C, 2 × SPI, an 8-channel SAI, GPIO, an SMBus slave, and one 10/100/1000 Ethernet MAC on RGMII.",
          specs: [["UART / I2C / SPI", "3 / 5 / 2"], ["SAI", "8-channel"], ["Ethernet", "10/100/1000, RGMII"]] },
        { x: R, y: 3, w: 3, h: 1, kind: "cache", label: "System SRAM", sub: "512 KB", path: "embedded/sram",
          detail: "512 KB of system SRAM on the logic die.",
          specs: [["Capacity", "512 KB"]] },
        { x: R, y: 4, w: 3, h: 1, kind: "fixed", label: "ROM · OTP", sub: "32 KB · 8 Kbit", path: "embedded/rom",
          detail: "32 KB of boot ROM, and 8 Kbit of one-time-programmable fuses, 6.5 Kbit of them for secure use.",
          specs: [["ROM", "32 KB"], ["OTP", "8 Kbit (6.5 Kbit secure)"]] },
        { x: R, y: 5, w: 3, h: 1, kind: "memory", label: `DRAM — ${o.dram}`, sub: "3D-stacked · TSV / hybrid bonding", path: "embedded/dram",
          detail: `${o.dram} of DRAM in dies stacked directly on the logic die and connected through it by high-density through-silicon vias and hybrid bonding. The whole working set of a model lives in this stack, which is why capacity — ${o.dram} — is the line between this chip and its sibling. Drawn in the vendor's embedded-memory group; physically it is above the logic, not beside it.`,
          specs: [["Capacity", o.dram], ["Integration", "stacked on the logic die"], ["Bus width", "—"], ["Bandwidth", "—"]] },
      ],
      note: "Nothing is drawn as disabled: eight NPU cores is the published configuration. " + RK_MAP_NOTE,
      source: "Rockchip's RK1820/RK1828 datasheet block diagram",
    },

    root: {
      id: "chip", label: o.name, kind: "compute",
      note: `an NPU coprocessor: eight RKNN cores and three RISC-V cores on one logic die, with ${o.dram} of DRAM stacked on top of it, driven by a host processor over PCIe or USB. Everything a model needs at run time — weights, activations, the cache of a language model's past tokens — lives on the package`,
      cols: 3,
      children: [
        {
          id: "cluster", label: "CPU / NPU cluster", kind: "matrix", span: 2,
          note: "three 64-bit RISC-V cores, each with a private 128 KB L2, beside the eight RKNN NPU cores the chip's 20 TOPS INT8 is quoted across",
          specs: [["RISC-V cores", "3 (2 with a 128-bit VPU)"], ["NPU cores", "8"], ["Peak", "20 TOPS INT8"]],
          cols: 4,
          children: [
            riscv("vrv0", "RISC-V · VRV0", true, VRV_NOTE),
            riscv("vrv1", "RISC-V · VRV1", true, VRV_NOTE),
            riscv("srv", "RISC-V · SRV", false, SRV_NOTE),
            {
              id: "npu", label: "RKNN ×8", kind: "matrix",
              note: "the eight NPU cores. Work is dispatched to any subset of the eight",
              specs: [["Cores", "8"], ["Peak", "20 TOPS INT8"], ["Operands", NPU_DTYPES]],
              cols: 4,
              children: Array.from({ length: 8 }, (_, i) => rknnCore(i)),
            },
          ],
        },
        {
          id: "embedded", label: "Embedded memory", kind: "memory",
          note: `everything the chip stores on the package: 512 KB of SRAM, the boot ROM, the fuses, and ${o.dram} of stacked DRAM`,
          specs: [["DRAM", `${o.dram}, stacked`], ["SRAM", "512 KB"]],
          cols: 2,
          children: [
            { id: "dram", label: `DRAM — ${o.dram}`, kind: "memory", span: 2,
              specs: [["Capacity", o.dram], ["Integration", "3D-stacked, TSV / hybrid bonding"], ["Bus width", "—"], ["Bandwidth", "—"]],
              note: `${o.dram} in dies bonded on top of the logic. The whole model lives here; there is no external DRAM interface to spill to` },
            { id: "sram", label: "System SRAM — 512 KB", kind: "cache",
              specs: [["Capacity", "512 KB"]], note: "on-die SRAM shared across the chip" },
            { id: "rom", label: "ROM · OTP", kind: "fixed",
              specs: [["ROM", "32 KB"], ["OTP", "8 Kbit (6.5 Kbit secure)"]],
              note: "the boot ROM boots from SPI, eMMC or SD/MMC, or takes its code over USB 2.0, UART or PCIe" },
          ],
        },
        {
          id: "media", label: "Multi-media processor", kind: "fixed",
          note: "fixed-function image blocks that run alongside the NPU",
          cols: 2,
          children: [
            { id: "jpeg", label: "JPEG decoder / encoder", kind: "fixed", note: "encode and decode up to 65520 × 65520" },
            { id: "rga", label: "RGA 2D engine", kind: "fixed", note: "scale, rotate and colour-convert; 8192² source, 4096² destination" },
          ],
        },
        { id: "extmem", label: "External memory interface", kind: "io",
          specs: [["SPI NOR", "FSPI"], ["SDMMC", "eMMC 4.51 HS200 · SD 3.0 / SDIO 3.0"]],
          note: "boot and storage only — SPI NOR and SD/eMMC. No external DRAM interface" },
        {
          id: "conn", label: "Connectivity", kind: "io",
          note: "two combo PHYs, each one lane of PCIe 2.1 or USB 3.0, a separate USB 2.0 port, gigabit Ethernet and the low-speed buses. As a PCIe endpoint or a USB device this is the path a host uses to load a model and exchange tensors",
          cols: 3,
          children: [
            { id: "usb", label: "USB 3.0 / 2.0 DRD", kind: "io",
              specs: [["USB 3.0", "1 × DRD, on a combo PHY"], ["USB 2.0", "1 × DRD"]], note: "dual-role USB" },
            { id: "pcie", label: "PCIe ×1 dual-mode ×2", kind: "io",
              specs: [["Controllers", "2 × ×1, RC or EP"], ["Rate", "5 GT/s"]], note: "two one-lane PCIe 2.1 controllers sharing the combo PHYs with USB 3.0" },
            { id: "periph", label: "UART · I2C · SPI · SAI · GPIO · SMBus · RGMII", kind: "io",
              specs: [["UART / I2C / SPI", "3 / 5 / 2"], ["Ethernet", "10/100/1000, RGMII"]], note: "low-speed I/O and one gigabit Ethernet MAC" },
          ],
        },
        {
          id: "sys", label: "System peripheral", kind: "sched",
          note: "clocks, power, timers, DMA, crypto, inter-core signalling and the analogue monitors",
          cols: 3,
          children: [
            { id: "clk", label: "Clock & reset · PMU · PLL · PVTPLL", kind: "sched", note: "clock and reset generation and power management" },
            { id: "timer", label: "Timer · watchdog · NPOR", kind: "sched", specs: [["Watchdogs", "3"]], note: "timers, three watchdogs and power-on reset" },
            { id: "dma", label: "RKDMA", kind: "sched", note: "the system DMA controller" },
            { id: "crypto", label: "RKCE crypto engine", kind: "fixed",
              specs: [["Algorithms", "AES · SM2/3/4 · SHA · RSA-4096 · ECC-256"]], note: "hardware crypto with a key ladder" },
            { id: "mbox", label: "Mailbox · spinlock", kind: "sched", specs: [["Mailboxes", "12"]], note: "how the three RISC-V cores signal and synchronise" },
            { id: "adc", label: "SARADC · TSADC · PWM", kind: "io", note: "a 13-bit ADC, a three-channel temperature sensor and 8-channel PWM" },
          ],
        },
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
