// Rockchip RK1820 — RK182X NPU coprocessor with 2.5 GB of stacked DRAM.
// The structure is shared with the RK1828 in `_rk182x.js`; this file carries
// only what differs. Every figure is from a published source; see `sources`.

import { rk182x } from "./_rk182x.js";

export default rk182x({
  id: "rk1820",
  name: "RK1820",
  die: "RK1820",
  dram: "2.5 GB",
  target: "3B-parameter language models",
  tagline:
    "An NPU coprocessor for a host processor to hand language models to: eight RKNN cores at 20 TOPS INT8, three RISC-V cores, and 2.5 GB of DRAM stacked on the logic die itself — memory bonded through the silicon rather than wired across a board.",
});
