// Fills the header nav from the SKU registry so every page stays in step.
//
// This was a horizontal row of links, which does not survive the part count:
// seven names wrap onto a second line on a laptop and push the theme toggle
// around. A <select> holds any number of parts in fixed width, groups them by
// vendor, and shows the current page as the selected option — which the link
// row could only do with a colour.
//
// It reads data/nav.js (names, vendors and the cross-part pages, written by
// tools/gen-static.mjs) rather than importing every part module to get them.
import { PARTS, PAGES } from "../data/nav.js";

// The site's mark: favicon.svg (switches with the OS scheme) as the icon, and
// the light and dark drawings before the site name in the bar, switched in CSS
// by the same three states as the colours. (The theme itself is the shared
// gaema.ai script, assets/theme.js, which does nothing but the theme.)
const ASSETS = new URL("./", import.meta.url).href;
if (!document.querySelector("link[rel~='icon']")) {
  const icon = document.createElement("link");
  Object.assign(icon, { rel: "icon", type: "image/svg+xml", href: ASSETS + "favicon.svg" });
  document.head.append(icon);
}
const brand = document.querySelector(".brand");
if (brand && !brand.querySelector(".brand-mark")) {
  const name = brand.firstChild;
  for (const v of ["light", "dark"]) {
    const img = document.createElement("img");
    Object.assign(img, { className: `brand-mark ${v === "light" ? "lt" : "dk"}`, src: `${ASSETS}mark-${v}.svg`, alt: "" });
    brand.append(img);
  }
  brand.append(name);                     // the name text after the two marks
}

const nav = document.getElementById("nav");
if (nav) {
  const base = document.body.dataset.base || "";
  const here = location.pathname.replace(/index\.html$/, "");
  const isHere = (href) => new URL(href, location.href).pathname === here;

  const sel = document.createElement("select");
  sel.id = "sku-select";
  sel.setAttribute("aria-label", "Go to a part or a comparison");

  const add = (parent, href, text) => {
    const o = document.createElement("option");
    o.value = href;
    o.textContent = text;
    if (isHere(href)) o.selected = true;
    parent.append(o);
  };
  const group = (label) => {
    const g = document.createElement("optgroup");
    g.label = label;
    sel.append(g);
    return g;
  };

  // Landing page is reachable from the dropdown too, so the brand link is
  // not the only way back.
  add(sel, base || "./", "All accelerators");

  // Parts by vendor, in registry order, so the list reads as a catalogue
  // rather than a flat pile of product names; then the comparison pages.
  const groups = new Map();
  for (const p of PARTS) {
    if (!groups.has(p.vendor)) groups.set(p.vendor, group(p.vendor));
    add(groups.get(p.vendor), base + p.href, p.name);
  }
  for (const p of PAGES) {
    if (!groups.has(p.group)) groups.set(p.group, group(p.group));
    add(groups.get(p.group), base + p.href, p.label);
  }

  sel.addEventListener("change", () => {
    if (sel.value) location.href = sel.value;
  });
  nav.append(sel);
}
