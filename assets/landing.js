// Landing page: the SKU cards and the cross-vendor matrix, both built from
// the same registry the explorer pages read.
import { loadAll, COMPARE_ROWS, SPEC_SPINE, pageHref } from "../data/index.js";
import { ROWS as DTYPE_ROWS, ARCH, ARCH_ORDER, privateFormats } from "../data/_dtypes.js";
import { ROW_FORMAT, FORMATS } from "../data/_throughput.js";

// Which matrix rows open a comparison page. Only rows whose answer is a RATE
// that more than one vendor publishes: a row naming a part ("Execution unit",
// "Matrix engine") has nothing to chart, and a row that is a capacity or a
// count ("Units on die", "Last-level cache", "Memory", "Board power") is not a
// throughput. "Host link" is left plain for a different reason — seven of the
// fifteen answer PCIe 5.0, and six of those seven are the same ×16 width.
const ROW_PAGE = {
  "SIMD width": ["compare/vector-throughput/", "vector throughput across parts"],
  "Matrix engines total": ["compare/matrix-throughput/", "matrix-engine throughput across parts"],
  "Bandwidth": ["compare/memory-bandwidth/", "memory bandwidth across parts"],
};

// A row label that has a comparison page behind it; plain text when it does
// not. Which rows have comparable figures is itself worth seeing.
function rowLabel(text, href, title) {
  if (!href) return document.createTextNode(text);
  const a = document.createElement("a");
  a.href = href;
  a.textContent = text;
  a.title = "Compare " + title;
  return a;
}

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

// The four card rows worth showing at a glance, in matrix-key terms.
const CARD_ROWS = ["Units on die", "Matrix engines total", "Memory", "Bandwidth"];

// Everything below this line is built by script, so a failure here used to
// leave an empty page with no explanation. Say what went wrong instead.
function fail(err) {
  const box = document.getElementById("cards") || document.body;
  const p = el("p", "load-error");
  p.append(el("strong", null, "This page could not load its data. "));
  p.append(document.createTextNode(
    "The catalogue is built in the browser from ES modules; if you are on an old "
    + "browser, or something between you and the site is blocking or rewriting "
    + "JavaScript, the page will come up empty. Error: " + (err && err.message ? err.message : String(err))));
  box.append(p);
}

loadAll().then((skus) => {
  const cards = document.getElementById("cards");
  // The HTML ships a plain list of the same cards for readers without
  // scripting (written by tools/gen-static.mjs); the full cards replace it.
  cards.replaceChildren();
  for (const s of skus) {
    const a = el("a", "card");
    a.href = pageHref(s);
    a.style.setProperty("--card-accent", `var(--v-${s.vendorKey})`);
    a.append(el("span", "vendor", s.vendor));
    a.append(el("h3", null, s.name));
    // The die is only worth naming when it is not just the architecture again.
    const sub = s.die && s.die !== s.arch ? s.arch + " · " + s.die : s.arch;
    a.append(el("p", "arch", sub));
    const dl = el("dl");
    for (const k of CARD_ROWS) {
      dl.append(el("dt", null, k));
      dl.append(el("dd", null, s.compare[k] || "—"));
    }
    a.append(dl);
    cards.append(a);
  }

  buildMatrix(skus);
  buildDtypes();
}).catch(fail);

// ---------------------------------------------------------------------------
// The cross-vendor matrix, with three controls: a vendor filter, a transpose
// (parts as rows reads better on a phone), and a pick box per part -- two to
// four picked parts get their full spec cards side by side below. All three
// are kept in the query string (?vendor=, ?rows=parts, ?pick=) so a view can be
// linked.
const MAX_PICK = 4;
function buildMatrix(skus) {
  const table = document.getElementById("matrix");
  const vendors = [...new Set(skus.map((s) => s.vendor))];
  const q = new URLSearchParams(location.search);
  const listParam = (k) => (q.get(k) || "").split(",").filter(Boolean);
  const state = {
    vendors: new Set(listParam("vendor").filter((v) => vendors.includes(v))),
    transposed: q.get("rows") === "parts",
    picks: listParam("pick").filter((id) => skus.some((s) => s.id === id)).slice(0, MAX_PICK),
  };
  if (!state.vendors.size) vendors.forEach((v) => state.vendors.add(v));

  const save = () => {
    const u = new URL(location.href);
    const set = (k, v) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    set("vendor", state.vendors.size === vendors.length ? "" : [...state.vendors].join(","));
    set("rows", state.transposed ? "parts" : "");
    set("pick", state.picks.join(","));
    u.search = u.search.replace(/%2C/gi, ",");      // a list reads as a list
    history.replaceState(history.state, "", u);
  };

  // --- controls ------------------------------------------------------------
  const bar = el("div", "filters matrix-controls");
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Matrix view");
  const chips = new Map();
  for (const v of vendors) {
    const c = el("button", "chip", v);
    c.type = "button";
    c.addEventListener("click", () => {
      // The first click narrows to one vendor; after that each click adds or
      // removes one; emptying the set means everything again.
      if (state.vendors.size === vendors.length) { state.vendors.clear(); state.vendors.add(v); }
      else if (state.vendors.has(v)) state.vendors.delete(v);
      else state.vendors.add(v);
      if (!state.vendors.size) vendors.forEach((x) => state.vendors.add(x));
      draw();
    });
    chips.set(v, c);
    bar.append(c);
  }
  const tr = el("button", "chip", "Parts as rows");
  tr.type = "button";
  tr.addEventListener("click", () => { state.transposed = !state.transposed; draw(); });
  bar.append(tr);
  table.parentElement.before(bar);

  const side = el("div", "side-by-side");
  side.id = "side-by-side";
  table.parentElement.after(side);

  const pickBox = (s) => {
    const label = el("label", "pick");
    const cb = el("input");
    cb.type = "checkbox";
    cb.checked = state.picks.includes(s.id);
    cb.disabled = !cb.checked && state.picks.length >= MAX_PICK;
    cb.setAttribute("aria-label", `Pick ${s.name} for side by side`);
    cb.addEventListener("change", () => {
      state.picks = cb.checked ? [...state.picks, s.id] : state.picks.filter((x) => x !== s.id);
      draw();
    });
    label.append(cb);
    return label;
  };
  const partHead = (s, tag) => {
    const th = el(tag);
    th.className = "part-h";
    const a = el("a", null, s.name);
    a.href = pageHref(s);
    th.append(a, pickBox(s));
    return th;
  };
  const rowHead = (row) => {
    const th = el("th");
    const page = ROW_PAGE[row];
    th.append(rowLabel(row, page && page[0], page && page[1]));
    return th;
  };

  function draw() {
    const all = state.vendors.size === vendors.length;
    for (const [v, c] of chips) c.setAttribute("aria-pressed", String(!all && state.vendors.has(v)));
    tr.setAttribute("aria-pressed", String(state.transposed));
    const shown = skus.filter((s) => state.vendors.has(s.vendor));

    table.replaceChildren();
    const thead = el("thead");
    const hr = el("tr");
    const tbody = el("tbody");
    hr.append(el("th", null, state.transposed ? "Part" : ""));
    if (!state.transposed) {
      for (const s of shown) hr.append(partHead(s, "th"));
      for (const row of COMPARE_ROWS) {
        const r = el("tr");
        r.append(rowHead(row));
        for (const s of shown) r.append(el("td", null, s.compare[row] || "—"));
        tbody.append(r);
      }
    } else {
      for (const row of COMPARE_ROWS) hr.append(rowHead(row));
      for (const s of shown) {
        const r = el("tr");
        r.append(partHead(s, "th"));
        for (const row of COMPARE_ROWS) r.append(el("td", null, s.compare[row] || "—"));
        tbody.append(r);
      }
    }
    thead.append(hr);
    table.append(thead, tbody);
    table.classList.toggle("transposed", state.transposed);

    // --- side by side: the full spec card of each picked part ------------
    side.replaceChildren();
    const picked = state.picks.map((id) => skus.find((s) => s.id === id));
    if (picked.length < 2) {
      side.append(el("p", "pick-hint", picked.length
        ? `Pick one more part (up to ${MAX_PICK}) to see their spec cards side by side.`
        : `Tick the box beside a part's name to pick it; two to ${MAX_PICK} picked parts are shown side by side here.`));
    } else {
      side.append(el("h3", null, "Side by side"));
      const t = el("table", "matrix spec-side");
      const h = el("tr");
      h.append(el("th", null, ""));
      for (const s of picked) h.append(partHead(s, "th"));
      const th = el("thead");
      th.append(h);
      const tb = el("tbody");
      for (const k of SPEC_SPINE) {
        const r = el("tr");
        r.append(el("th", null, k));
        const vals = picked.map((s) => s.spec[k]);
        const same = vals.every((v) => v === vals[0]);
        for (const v of vals) r.append(el("td", same ? "same" : null, v));
        tb.append(r);
      }
      t.append(th, tb);
      const wrap = el("div", "scroll-x");
      wrap.append(t);
      const clear = el("button", "chip", "Clear picks");
      clear.type = "button";
      clear.addEventListener("click", () => { state.picks = []; draw(); });
      side.append(wrap, clear);
    }
    save();
  }
  draw();
}

// The numeric-format table. One column per ARCHITECTURE, not per card: which
// formats an engine takes is a property of the design, so the two cards on each
// of the NVIDIA and Tenstorrent rows would otherwise be duplicate columns.
function buildDtypes() {
  const table = document.getElementById("dtypes");
  if (!table) return;

  const thead = el("thead");
  const hr = el("tr");
  hr.append(el("th", null, "Bits"));
  hr.append(el("th", null, "Format"));
  for (const k of ARCH_ORDER) {
    const th = el("th");
    th.append(el("span", null, ARCH[k].label));
    th.append(el("small", "sub", ARCH[k].engine));
    hr.append(th);
  }
  thead.append(hr);
  table.append(thead);

  const tbody = el("tbody");
  for (const [key, label, bits] of DTYPE_ROWS) {
    const tr = el("tr");
    tr.append(el("td", "bits", String(bits)));
    const fk = ROW_FORMAT[key];
    const th = el("th");
    th.append(rowLabel(
      label,
      fk && "formats/" + fk + "/",
      fk && FORMATS[fk].label + " throughput across parts"));
    tr.append(th);
    for (const k of ARCH_ORDER) {
      const d = ARCH[k].dtypes[key] || { level: "none" };
      const td = el("td", "dt-" + d.level);
      if (d.level === "matrix") {
        // The operand is the row; the value in the cell is what it adds into.
        td.append(el("span", "acc", "→ " + d.acc));
      } else if (d.level === "vector") {
        td.textContent = "vector";
      } else if (d.level === "convert") {
        td.textContent = "convert";
      } else if (d.level === "unknown") {
        td.textContent = "—";
      } else {
        td.textContent = "∅";
      }
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(tbody);

  // Private-to-one-column list. Same cells, filtered: a row lands here only
  // when every other architecture's cell is empty.
  const privTable = document.getElementById("private-dtypes");
  if (privTable) {
    const priv = privateFormats();
    const phead = el("thead");
    const phr = el("tr");
    phr.append(el("th", null, "Architecture"));
    phr.append(el("th", null, "Formats only this column has"));
    phead.append(phr);
    privTable.append(phead);
    const pbody = el("tbody");
    for (const k of ARCH_ORDER) {
      const tr = el("tr");
      const th = el("th");
      th.append(el("span", null, ARCH[k].label));
      th.append(el("small", "sub", ARCH[k].engine));
      tr.append(th);
      const td = el("td");
      const rows = priv[k];
      if (!rows.length) {
        td.textContent = "—";
      } else {
        rows.forEach((row, i) => {
          if (i) td.append(document.createTextNode(", "));
          const [key, label] = row;
          const fk = ROW_FORMAT[key];
          td.append(rowLabel(
            label,
            fk && "formats/" + fk + "/",
            fk && FORMATS[fk].label + " throughput across parts"));
        });
      }
      tr.append(td);
      pbody.append(tr);
    }
    privTable.append(pbody);
  }

  // Per-architecture notes + sources, below the table rather than inside it:
  // the table carries values, and a cell is not the place for a paragraph.
  const box = document.getElementById("dtype-notes");
  if (!box) return;
  for (const k of ARCH_ORDER) {
    const a = ARCH[k];
    const d = el("details", "dtype-note");
    const s = el("summary");
    s.append(el("strong", null, a.label));
    s.append(document.createTextNode(" · " + a.engine));
    d.append(s);
    d.append(el("p", "lede", a.note));
    const ul = el("ul", "srcs");
    for (const [text, href] of a.source) {
      const li = el("li");
      const link = el("a", null, text);
      link.href = href;
      link.rel = "noopener";
      li.append(link);
      ul.append(li);
    }
    d.append(ul);
    box.append(d);
  }
}
