# arch.hw.gaema.ai — accelerator architecture explorer

Interactive block diagrams of fifteen AI accelerators, drawn to one structure so
they can be compared like with like:

| Card | Vendor | Architecture |
|---|---|---|
| Radeon AI PRO R9700 | AMD | RDNA 4 (Navi 48) |
| Radeon 610M (gfx1036 iGPU) | AMD | RDNA 2 (integrated) |
| Arc Pro B50 | Intel | Xe2 “Battlemage” (BMG-G21) |
| Arc Pro B70 | Intel | Xe2 “Battlemage” (BMG-G31) |
| Arc A370M | Intel | Xe-HPG (DG2-128) |
| Arc Graphics 140V | Intel | Xe2-LPG (Lunar Lake, integrated) |
| RTX PRO 6000 Blackwell | NVIDIA | Blackwell (GB202) |
| GeForce RTX 5090 | NVIDIA | Blackwell (GB202) |
| DGX Spark | NVIDIA | Grace Blackwell (GB10) |
| Wormhole n150d | Tenstorrent | Wormhole B0 |
| Wormhole n300d | Tenstorrent | Wormhole B0 |
| Blackhole p150a | Tenstorrent | Blackhole |
| Blackhole p300c | Tenstorrent | Blackhole |
| RK1820 | Rockchip | RKNPU3 (RK182X coprocessor) |
| RK1828 | Rockchip | RKNPU3 (RK182X coprocessor) |

Each page carries two views of the same part:

- a **die map** — every block drawn at its own place on one grid, with the
  interconnect drawn between them, so adjacency is visible: which edge the
  memory controllers sit on, how many cores one L2 serves, which tiles a memory
  channel feeds. Hover for detail, filter by block class, click a block to open
  it in the hierarchy.
- a **traced read**, on the same map — *Trace a read* animates one memory access
  along its actual path. On a mesh that is a dimension-ordered route counted in
  **hops**; on a GPU it is the named levels a read falls through, counted in
  **stops**, because a cache hierarchy has no distance to measure.
- a **hierarchy** — card → die → cluster → execution unit → matrix engine.
  Breadcrumb to come back out, `Esc` to go up one level. Every view has its own
  URL.

## Layout

```
index.html            landing page: SKU cards + the cross-vendor matrix
<vendor>/<slug>/      one explorer page per card (a thin shell), grouped by
                      vendor: amd/ intel/ nvidia/ tenstorrent/ rockchip/
<slug>/index.html     redirect stub at the old flat path, preserving the hash
compare/<view>/       one comparison page per rate: vector-throughput,
                      matrix-throughput, memory-bandwidth. A thin shell that
                      names its view in `data-view`
formats/<key>/        one page per numeric format with more than one published
                      rate: fp4, bfp8, fp8, int8, fp16, fp32. A thin shell that
                      names its format in `data-format`
assets/theme.css      colour tokens, light / dark / auto
assets/theme.js       the shared gaema.ai theme script (light / dark / auto),
                      a verbatim copy: never edit it here
assets/app.css        layout
assets/diemap.js      the die-map renderer (grid + filters + hover detail)
assets/explorer.js    the drill-down renderer; owns both views on a page
assets/landing.js     cards + the two matrices
assets/compare.js     the comparison renderer: tables + CSS bars, shared by
                      every compare/ and formats/ page
assets/nav.js         header nav, built from the registry; the favicon and the
                      brand marks
data/index.js         the SKU registry — the one place a card is added
data/<slug>.js        one card's die map, hierarchy, specs and sources
data/_floorplan.js    band/field/memBand helpers for hand-placed GPU die maps
data/_battlemage.js   Xe2 hierarchy + die map, shared by the two Intel cards
data/_blackwell.js    GB202 hierarchy + die map, shared by the two NVIDIA cards
data/_blackhole.js    Blackhole hierarchy + die map, shared by the two Blackhole cards
data/_wormhole.js     Wormhole hierarchy + die map, shared by the two Wormhole cards
data/_rk182x.js       RK182X hierarchy + die map, shared by the RK1820 and RK1828
data/_dtypes.js       numeric formats each matrix engine takes, and what it
                      accumulates into — keyed by architecture, not by card.
                      The landing page's "private to one column" list is
                      derived from these cells
data/_throughput.js   every published peak rate, with the basis it was quoted
                      at — the one home for the numbers behind both the
                      comparison tables and the bars drawn from them
robots.txt            open to every crawler, AI crawlers included; names the sitemap
sitemap.xml, llms.txt, llms-full.txt, data/nav.js
                      written by tools/gen-static.mjs, as are the card list
                      in index.html and each page's no-script text (a part's
                      spec card, blocks and hierarchy; a comparison's tables)
models/<slug>.gltf, models/<slug>.cadtour.json
                      each part's 3D model (text glTF, the buffer a data: URI)
                      and its cad.place tour, written by tools/gen-3d.mjs
                      through gen-static.mjs
og/<slug>.svg         each part's share image (1200 x 630: name, die map),
                      written by tools/gen-og.mjs through gen-static.mjs
og/<slug>.png, og/rendered.json
                      the same rendered for link previews (`node
                      tools/gen-og.mjs --png`, headless Chromium), and the
                      hash of the SVG each PNG was rendered from
tools/gen-static.mjs  writes all of the above from data/; `--check` fails
                      when any of them is out of date, or a PNG was not
                      rendered from its current SVG
tools/gen-3d.mjs      a part's die maps as a flat-tile model nested by the
                      hierarchy, and its tour
tools/gen-og.mjs      a part's share image as SVG; `--png` renders them
```

The PNGs are the one binary in the repository, by operator decision
(2026-12-15): link previews do not read SVG. They are small (36 to 120 KB each)
and re-rendered only when their SVG changes.

### The 3D view

Each part page has a closed "3D view (logical)" panel under its die map. It
loads nothing until the reader presses its button; then it frames cad.place
(`https://cad.place/?embed=1&src=…&tour=…`) over this site's own
`models/<slug>.gltf`, which GitHub Pages serves with
`Access-Control-Allow-Origin: *`. That is the one thing on the site loaded
from another origin, and only on request; the no-script text links to the
same view instead.

The model is the same logical floorplan as the 2D map, not silicon. Every
block is a flat tile of one thickness at its grid position. The third axis
carries only what the 2D map has to fake: a board group becomes a plate under
its tiles, and a map's `planes` (`{ id, label, level, at }`, with `plane: id`
on a tile) raise a die bonded on another — RK182x's stacked DRAM, drawn over
the whole logic die because its footprint is not published. Tours are
generated: an overview, the part's own section where 3D carries a fact
(Tenstorrent boards and connectors, the stacked DRAM, a GPU's memory shared
with its CPU), the hierarchy's top level with runs of identical blocks folded
into one stop, and an exploded view. Before release, every tour must pass
cad-viewer's `tests/check-tour.mjs` with no unknown part, and every model
must reach `ready` in the viewer.

After changing `data/` or adding a page, run `node tools/gen-static.mjs` (Node
22 or later), then `node tools/gen-og.mjs --png`, and commit what they write.
Serving the site needs none of that.

Before every push, the public-surface disclosure check and the offline-assets
check in public mode must both be clean over this tree (the second: nothing
fetched from another origin when a page opens).

No build step, no dependencies, no bundler — plain ES modules served statically.
Open `index.html` over any static server (module imports need `http://`, not
`file://`):

```sh
python3 -m http.server 8080
```

## Conventions

- **BFP means block float.** A block of values sharing one exponent. Tenstorrent's
  product tables print the same format as BLOCKFP8 (and BLOCKFP4, BLOCKFP2).
  The letters mean that format on every page, including the Blackhole cards.
  Blackhole's FP8 and FP16 stay under those names; they are per-element
  floats, and a Blackhole page that quotes only BLOCKFP8 is quoting block float.
- **State the figure; don't narrate its sourcing.** Every number comes from
  vendor documentation, published analysis, or the silicon itself, and every
  page lists its sources at the bottom. The page body carries the VALUE — a
  reader wants to know that the B70's L2 is 24 MiB, not to read commentary
  about which vendor documents do or do not mention it. Where a figure is
  genuinely unknown the cell reads `—`.

  Whatever the route to a number, it must be a property of the SILICON: no
  performance measurement of ours appears here, and nothing about the machine
  any reading came from — no host, no bus address, no fleet detail.
- **Keep the die and the board apart, and never let an attribute cross.** A
  QSFP-DD cage and a PCIe edge connector are parts of the CARD: they are drawn
  outside the die block, in their own row, with runs to the die tiles they are
  wired to — not as arcs between two on-die tiles, which would imply the cage is
  on the die. The same rule applies to figures: a memory-controller block is one
  on-die controller, so it carries its own width and its share of bandwidth,
  while the capacity and the aggregate rate are labelled as the subsystem and
  the DRAM on the board. Every spec key names its own scope for this reason
  (`This block`, `Whole memory subsystem`, `DRAM on the board`).
- **A page describes ONE product.** Sibling variants — Max-Q, Server Edition,
  the cut-down part in the same family — are named as separate products or left
  out, never folded into this card's figures.
- **Say whether a map is real or logical.** Wormhole and Blackhole have SoC
  descriptors giving every tile's NOC coordinate, so those maps are the actual
  grids in the vendor's own coordinates (Wormhole 10 × 12, Blackhole 17 × 12;
  Y = 0 at the bottom on a single-die page). The GPU parts have block
  diagrams but no per-unit geometry, so those maps take the vendor's
  arrangement and lay it out for legibility — not to scale, not to
  physical position — and say so on the page. Never present a hand-placed
  floorplan as a die photo.
- **A harvest is drawn; its POSITION is illustrative.** Disabled units are
  shown struck through and greyed, because a reader comparing 188 of 192
  against 120 of 140 should see the difference rather than read it. WHICH units
  a given card fused off is not something the maps assert: the Blackwell pages
  draw dark TPCs, Blackhole draws a mirrored column pair whose *shape* follows
  from the harvesting scheme while the specific pair varies per die, Wormhole
  draws harvested Tensix rows the same way, and the B50 draws four disabled
  Xe-cores grouped for legibility. Each says at the point of use that the
  placement is illustrative.
- **Draw the interconnect the shape it actually is.** Wormhole and Blackhole
  have a router in every tile, so those maps draw real tile-to-tile links
  (`mesh: {torus: true}`,
  rendered into the grid gaps) plus the QSFP cage runs as arcs. A multi-die card
  stacks its dies vertically with the link band between them, drawing the whole
  chain — Ethernet row → MAC/PCS → 8 SerDes lanes → PCB → back up the other
  side — and each die's mesh is a separate `regions` entry so nothing ties
  across the band. The GPU parts
  do not work that way — their compute reaches cache and memory across a shared
  fabric — so they get a labelled fabric *band*, hatched and dashed so it never reads as another cache
  level. Giving a GPU a mesh it does not have would be the same class of error
  as inventing a harvest pattern.
- **Colours come from `assets/theme.css`, never from a literal.** The page must
  read correctly in light, dark, and system-default.
- **A rate is never drawn without its basis.** A peak is lanes × operations per
  lane × clock, so a bar with no stated basis cannot be checked by the person
  reading it. Every record in `data/_throughput.js` carries the sentence that
  reconstructs it, and where the vendor published no clock the sentence says so
  rather than being left off. A figure quoted with no basis at all — a bare
  "TOPS" that names no format, no accumulate and no sparsity — is
  QUOTED in a table of its own and kept out of every chart, because a bar
  nobody can reconstruct cannot be compared with one that can.
- **Dense and sparse never share a chart.** A 2:4-sparse figure is roughly
  double its own dense figure, and two of these five vendors quote sparse
  figures while three do not — so one chart across both would rank parts by
  vendor marketing convention. Each chart says its basis in the caption.
- **The operand and the accumulator are two axes.** A rate is quoted for what
  goes in; what the engine adds into lives in `data/_dtypes.js`, keyed by
  architecture, and the comparison pages join the two rather than picking one.
  On five of the six matrix-engine architectures a 16-bit float product can
  land in 16 bits or in 32. Where a vendor prints one rate per accumulator — NVIDIA does — the
  record carries its own `acc`; where the rate does not say, that is a fact
  worth showing rather than one to resolve by guessing.
- **Two kinds of empty cell, two symbols.** `∅` is a format the silicon has no
  path for; `—` is one it supports whose rate nobody published. Collapsing them
  would turn "this part cannot do it" and "we do not know how fast" into the
  same claim. A third case reads `—` with its own words: a format whose
  support itself is unpublished (`level: "unknown"` in `data/_dtypes.js`).
  A vendor list of supported formats is not a statement that the rest are
  absent, so those cells are not `∅`.
- **Charts are CSS bars over the site's own data, and the table is the data.**
  No chart library, nothing loaded from another origin, and no second copy of
  the numbers in chart code — a chart and a table that can disagree eventually
  will. The bars are `aria-hidden` because the table beside them is the
  accessible reading of the same rows, not a fallback for them.

## Adding a card

1. Write `data/<slug>.js` exporting `{ id, name, vendor, vendorKey, arch, die,
   tagline, spec, extra, compare, dieMap, root, sources }`. `spec` must answer
   every field in `SPEC_SPINE` (`data/index.js`) and nothing else — the spec
   card is the same 16 rows in the same order on every page, and `load()`
   throws if a SKU drifts. Whatever a vendor counts that the others do not goes
   in `extra`, which renders as a second, subordinate card. `root` is the node
   tree; a node is `{ id, label, kind, count, note, specs, span, cols,
   children }`. `dieMap` is `{ title, cols, rows, cell, cellH, lede, hint,
   note, source, interconnect, tiles }`, optionally with
   `mesh: {torus, regions: [{x0, x1, y0, y1}]}` (one region per die) and
   `arcs: [{from:[x,y], to:[x,y], color, dip, label}]` — an arc may anchor
   anywhere inside a spanning tile, and bows perpendicular to its own run, so
   vertical links read as links; a tile is `{ x, y, w, h,
   kind, label, sub, detail, specs, path }`, where `path` is the hierarchy path
   the tile opens (`"se0/sa0/wgp0"`).
2. Add the slug to `ORDER` and `LOADERS` in `data/index.js`.
3. Copy an existing `<vendor>/<slug>/index.html` shell and change `data-sku`,
   the `<title>` and the description. `pageHref()` in `data/index.js` derives
   the URL from `vendorKey` via `VENDOR_DIR`, so nav, cards and matrix all
   follow automatically — a new vendor needs one entry there.

4. If the vendor publishes a peak rate for the part, add one record per rate to
   `FIGURES` in `data/_throughput.js` and one to `BANDWIDTH`, each with its
   `sparsity`, its `basis` sentence and its `src`. Nothing else needs touching:
   the comparison pages and the format pages both read that array, and a format
   whose row gains a second published part becomes worth its own page — add it
   to `FORMATS` and `FORMAT_ORDER` with a shell under `formats/<key>/`.

`kind` is one of `compute`, `matrix`, `cache`, `memory`, `sched`, `fixed`,
`io`, `link`, `off` — it picks the tile colour and the legend label.

`dieMap.dataflow` adds the traced read: `{label, title, note}` plus either
`{from:[x,y], to:[x,y]}` for a mesh — routed dimension-ordered, X then one turn
then Y — or `{kind:"stops", stops:[[x,y], …]}` for a hierarchy walk. Keep the
two honest: a mesh route's hop count is a real distance, a stop list is not.
