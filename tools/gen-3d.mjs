// A part's die maps as a 3D model (glTF, text) and a cad.place tour.
//
//   import { build3d } from "./gen-3d.mjs"   -- gen-static.mjs writes and checks
//   node tools/gen-3d.mjs <sku>               -- print one part's model summary
//
// The model is the LOGICAL floorplan, not silicon. Every block is a flat tile
// of one thickness at its 2D grid position: height says nothing. The third
// axis carries only what the 2D map has to fake --
//   * a board: each of a map's board groups ("one PCB") is a plate under its
//     tiles, so two cards read as two objects;
//   * a plane: a map may name `planes` ({ id, label, level, at: [x, y, w, h] })
//     and a tile may sit on one (`plane: id`). A plane is raised `level` steps;
//     `at` is its footprint, for a die bonded on top of the logic (RK182x DRAM).
// Nesting follows each tile's FULL hierarchy path (card -> die -> cluster ->
// unit), so cad.place's parts tree is the explorer's hierarchy and its
// "assembly" explode separates the levels. Several maps of one part sit side
// by side, each its own top-level node.
//
// The buffer is a data: URI, so the .gltf is one text file -- committed and
// diffed like the static pages; no binary enters git.

import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MM = 0.001;              // glTF is in metres; one 2D-map pixel is one millimetre
const THICK = 3;               // tile thickness, mm
const BOARD = 2;               // board plate thickness, mm
const LEVEL = 0.3;             // one plane step, as a share of the map's depth
const GAP = 0.06;              // gap between tiles, in cells
const MAP_GAP = 2;             // rows of space between two maps of one part

// Colours: the light theme's --k-<kind>-ink, sRGB -> linear for glTF.
const css = readFileSync(join(ROOT, "assets/theme.css"), "utf8");
const INK = {};
for (const m of css.matchAll(/--k-([a-z]+)-ink:\s*#([0-9a-f]{6})/gi)) if (!(m[1] in INK)) INK[m[1]] = m[2];
INK.board = "c9cdd3";
const linear = (hex) => [0, 2, 4].map((i) => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return Math.round((c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * 1e4) / 1e4;
});

// One unit cube, shared by every tile.
function cube() {
  const P = [], N = [], I = [];
  const faces = [
    [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
    [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
    [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]],
    [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
    [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  ];
  for (const [n, vs] of faces) {
    const b = P.length / 3;
    for (const v of vs) { P.push(...v); N.push(...n); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const pos = new Float32Array(P), nor = new Float32Array(N), idx = new Uint16Array(I);
  return { pos, nor, idx,
    bin: Buffer.concat([Buffer.from(pos.buffer), Buffer.from(nor.buffer), Buffer.from(idx.buffer)]) };
}
const CUBE = cube();

const firstSentence = (t) => (t || "").split(/(?<=[.!?])\s+(?=[A-Z])/)[0].replace(/\s+$/, "");
const r3 = (v) => Math.round(v * 1e6) / 1e6;

export function build3d(part) {
  const maps = [].concat(part.dieMap || [], part.dieMaps || []);
  if (!maps.length) return null;

  // --- names: every node name unique in the model, so a tour can name it ---
  const used = new Map();
  const unique = (base) => {
    const n = (used.get(base) || 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${base} #${n}`;
  };

  const kinds = ["board", ...new Set(maps.flatMap((m) => m.tiles.map((t) => t.kind)))];
  const nodes = [{ name: unique(part.name), children: [] }];
  const add = (parent, node) => {
    nodes.push(node);
    const i = nodes.length - 1;
    (nodes[parent].children ??= []).push(i);
    return i;
  };

  // A hierarchy path's label, read off the part's own tree.
  const label = (ids) => {
    let cur = part.root;
    for (const id of ids) cur = (cur.children || []).find((c) => c.id === id) || { label: id, children: [] };
    return cur.label;
  };

  const info = { tiles: [], boards: [], groups: new Map(), maps: [] };
  const unit = maps[0].cellH || maps[0].cell || 46;
  let z0 = 0;                  // where the next map starts, in the first map's rows
  maps.forEach((map, mi) => {
    const cell = map.cell || 46, cellH = map.cellH || cell;
    const zOff = z0 * unit;    // in mm
    const mapTitle = (map.title || "Die map").replace(/^Die map — /, "");
    const mapNode = add(0, { name: unique(maps.length > 1 ? mapTitle : `${mapTitle} — logical floorplan`), children: [] });
    info.maps.push({ name: nodes[mapNode].name, map });
    const pathNode = new Map();
    const nodeFor = (path) => {
      const ids = path.split("/").filter(Boolean);
      let parent = mapNode;
      for (let i = 0; i < ids.length; i++) {
        const key = ids.slice(0, i + 1).join("/");
        if (!pathNode.has(key)) {
          const n = add(parent, { name: unique(label(ids.slice(0, i + 1))), children: [] });
          pathNode.set(key, n);
          if (!info.groups.has(key)) info.groups.set(key, nodes[n].name);
        }
        parent = pathNode.get(key);
      }
      return parent;
    };
    const planes = new Map((map.planes || []).map((p) => [p.id, p]));
    const box = (x, y, w, h, base, thick) => ({
      translation: [r3((x + GAP / 2) * cell * MM), r3(base * MM), r3(zOff * MM + (y + GAP / 2) * cellH * MM)],
      scale: [r3((w - GAP) * cell * MM), r3(thick * MM), r3((h - GAP) * cellH * MM)],
    });

    // Boards first: a plate under each "one PCB" group.
    for (const g of map.groups || []) {
      const n = add(mapNode, { name: unique(g.label ? `Board — ${g.label}` : "Board"), mesh: kinds.indexOf("board"),
        ...box(g.x0 - 0.15, g.y0 - 0.15, g.x1 - g.x0 + 1.3, g.y1 - g.y0 + 1.3, -BOARD, BOARD) });
      info.boards.push(nodes[n].name);
    }
    const unlinked = map.tiles.some((t) => !t.path)
      ? add(mapNode, { name: unique("Blocks not in the hierarchy"), children: [] }) : null;
    for (const t of map.tiles) {
      const plane = t.plane ? planes.get(t.plane) : null;
      if (t.plane && !plane) throw new Error(`${part.id}: tile "${t.label}" names unknown plane "${t.plane}"`);
      const [x, y, w, h] = plane && plane.at ? plane.at : [t.x, t.y, t.w || 1, t.h || 1];
      const base = plane ? plane.level * LEVEL * map.rows * cellH : 0;
      const parent = t.path ? nodeFor(t.path) : unlinked;
      const name = unique(t.sub ? `${t.label} (${t.sub})` : t.label);
      add(parent, { name, mesh: kinds.indexOf(t.kind), ...box(x, y, w, h, base, THICK),
        extras: { kind: t.kind, path: t.path || null } });
      info.tiles.push({ name, t, map: mi, plane: plane || null });
    }
    z0 += map.rows * (cellH / unit) + MAP_GAP;
  });

  const gltf = {
    asset: { version: "2.0", generator: "arch.hw.gaema.ai tools/gen-3d.mjs" },
    scene: 0,
    scenes: [{ name: part.name, nodes: [0] }],
    nodes: nodes.map((n) => (n.children && !n.children.length ? (({ children, ...r }) => r)(n) : n)),
    meshes: kinds.map((k, i) => ({ name: k, primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: i }] })),
    materials: kinds.map((k) => ({ name: k,
      pbrMetallicRoughness: { baseColorFactor: [...linear(INK[k] || "888888"), 1], metallicFactor: 0, roughnessFactor: 0.85 } })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: CUBE.pos.length / 3, type: "VEC3", min: [0, 0, 0], max: [1, 1, 1] },
      { bufferView: 1, componentType: 5126, count: CUBE.nor.length / 3, type: "VEC3" },
      { bufferView: 2, componentType: 5123, count: CUBE.idx.length, type: "SCALAR" },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: CUBE.pos.byteLength },
      { buffer: 0, byteOffset: CUBE.pos.byteLength, byteLength: CUBE.nor.byteLength },
      { buffer: 0, byteOffset: CUBE.pos.byteLength + CUBE.nor.byteLength, byteLength: CUBE.idx.byteLength },
    ],
    buffers: [{ byteLength: CUBE.bin.length, uri: "data:application/octet-stream;base64," + CUBE.bin.toString("base64") }],
  };

  return { gltf, tour: tour(part, info), info };
}

// ---------------------------------------------------------------------------
// The tour. Every part: an overview, then each top-level block of the
// hierarchy framed from above, then the whole model exploded by assembly.
// Where the third axis carries a fact, a part-specific section comes after the
// overview: the board(s) and what leaves them (Tenstorrent cards), the stacked
// DRAM (RK182x), the memory the GPU shares with its CPU (DGX Spark, Arc 140V,
// gfx1036). No traced-read tour: on a GPU it adds nothing to the 2D animation,
// and the hand-placed GPU floorplans get no harvest tour -- 3D would make
// illustrative positions look measured.
const ACCENT = "#ff6a00";
function tour(part, info) {
  const raised = info.tiles.filter((x) => x.plane);
  const steps = [{
    id: "overview", title: part.name,
    text: "The die map in 3D. Every block is a flat tile at its place on the 2D map, all one thickness: "
      + "height and size here are not silicon."
      + (info.boards.length ? " A grey plate is one circuit board." : "")
      + (raised.length ? ` One block sits physically on top of the others (${raised[0].t.label}); it is hidden here so the die shows, and lifted into view in the next step.` : ""),
    view: "iso", frame: "all",
    ...(raised.length ? { hide: raised.map((x) => x.name) } : {}),
  }];
  const pick = (re) => info.tiles.filter(({ t }) => re.test(t.label)).map((x) => x.name);
  const step = (id, title, text, frame, extra = {}) => {
    if (!frame.length) return;
    steps.push({ id, title, text, frame, from: "iso", margin: 1.6, dim: "ghost",
      colour: Object.fromEntries(frame.map((n) => [n, ACCENT])), ...extra });
  };

  if (part.vendorKey === "tt") {
    if (info.boards.length) {
      step("board", info.boards.length > 1 ? "Two boards" : "One board",
        info.boards.length > 1
          ? "Each plate is one card. Between the two there is only a cable: nothing on one card is part of the other's fabric."
          : "Everything on this plate is one card, both dies included; the links between them are traces on this board.",
        info.boards, { colour: undefined, dim: "none" });
    }
    const eth = info.tiles.find(({ t }) => /^ETH/.test(t.label));
    step("ethernet", "The Ethernet tiles",
      firstSentence(eth && eth.t.detail) || "The tiles that carry the chip's Ethernet ports.", pick(/^ETH/));
    step("leaves", "What leaves the card",
      "The connectors at the card's edge: where a link stops being a trace and becomes a cable or a slot.",
      pick(/^(QSFP|Warp|ARP6|PCIe 5\.0 ×16|PCIe ×16)/));
  }
  if (raised.length) {
    const r = raised[0];
    step("stacked", r.t.label, `${firstSentence(r.t.detail) || r.plane.label} `
      + "Drawn over the whole logic die because the stacked die's size and place are not published: not to scale.",
      [r.name], { view: "iso", frame: "all", from: undefined, margin: undefined, dim: "none" });
  }
  if (["dgx-spark", "lnl-arc140v", "gfx1036"].includes(part.id)) {
    const memTile = info.tiles.find(({ t }) => t.kind === "memory");
    step("shared-memory", "One memory, two masters",
      firstSentence(memTile && memTile.t.detail) || "The GPU reads the same memory the CPU does.",
      [...info.tiles.filter(({ t }) => t.kind === "memory").map((x) => x.name), ...pick(/(CPU|X925|A725)/)]);
  }

  // The hierarchy, top level: one step per block that has tiles on the map. A
  // run of identical siblings (twelve GPCs, four shader engines) is one step
  // that frames them all, as the static page folds them.
  const hide = raised.length ? { hide: raised.map((x) => x.name) } : {};
  const runs = [];
  for (const c of part.root.children || []) {
    const name = info.groups.get(c.id);
    if (!name) continue;
    const key = JSON.stringify([c.kind, c.note, c.specs, (c.children || []).length]);
    const last = runs[runs.length - 1];
    if (last && last.key === key) last.items.push([c, name]);
    else runs.push({ key, items: [[c, name]] });
  }
  for (const { items } of runs) {
    const [c] = items[0];
    const n = items.length;
    steps.push({ id: ("h-" + c.id).toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 60),
      title: n > 1 ? `${c.label} … ${items[n - 1][0].label} (${n})` : c.label,
      text: firstSentence(c.note) || c.label, frame: items.map(([, name]) => name),
      from: "top", margin: 1.4, dim: "ghost", ...hide });
  }
  steps.push({ id: "explode", title: "Exploded by the hierarchy",
    text: "Each block of the hierarchy pulled away from the rest, then its parts within it: "
      + "the parts tree is the explorer's hierarchy.",
    view: "iso", frame: "all", explode: 0.5, explodeAlong: "assembly" });

  // The tour schema refuses an undefined field: drop them.
  const clean = steps.map((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined)));
  return { cadtour: 2, title: `${part.name} — the logical floorplan in 3D`, model: `${part.id}.gltf`, steps: clean };
}

// CLI: a summary of one part's model.
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const id = process.argv[2];
  if (!id) { console.error("usage: gen-3d.mjs <sku>"); process.exit(2); }
  const { load } = await import(pathToFileURL(join(ROOT, "data/index.js")).href);
  const r = build3d(await load(id));
  if (!r) { console.log(`${id}: no die map`); process.exit(0); }
  console.log(`${id}: ${r.info.tiles.length} tiles, ${r.info.boards.length} boards, ${r.gltf.nodes.length} nodes, `
    + `${JSON.stringify(r.gltf).length} bytes; tour ${r.tour.steps.length} steps: ${r.tour.steps.map((s) => s.id).join(", ")}`);
}
