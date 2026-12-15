// Rockchip RK1828 — RK182X NPU coprocessor with 5 GB of stacked DRAM.
// The structure is shared with the RK1820 in `_rk182x.js`; this file carries
// only what differs. Every figure is from a published source; see `sources`.

import { rk182x } from "./_rk182x.js";

export default rk182x({
  id: "rk1828",
  name: "RK1828",
  die: "RK1828",
  dram: "5 GB",
  target: "7B-parameter language models",
  tagline:
    "The RK1820's design with twice the memory: the same eight RKNN cores at 20 TOPS INT8 and three RISC-V cores, with 5 GB of DRAM stacked on the logic die — the difference between the two chips is capacity, and capacity is what sets the largest model either can hold.",
});
