// Draws the kitchens and the closed fridges. It knows nothing about what's saved: index.html does that.
// Nothing here comes from saved pages, so building the pictures as HTML text is safe.

// Text is always set as text, so nothing from a saved page can run here.
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

// The marble is a real photo (ambientCG Marble012, free CC0 licence). The other textures are tiny pieces of SVG noise.
const tile = (w, h, body) => 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='" + w + "' height='" + h + "' viewBox='0 0 " + w + " " + h + "'>" + body + "</svg>").replace(/'/g, "%27") + '")';
const noise = (id, type, freq, oct, seed, m) => "<filter id='" + id + "' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='" + type + "' baseFrequency='" + freq + "' numOctaves='" + oct + "' seed='" + seed + "' stitchTiles='stitch'/><feColorMatrix values='" + m + "'/></filter>";
const all = (id) => "<rect width='100%' height='100%' filter='url(#" + id + ")'/>";
const flat = (r, g, b, k, plus) => [r, g, b].map((c) => "0 0 0 0 " + c).join(" ") + " " + k + " 0 0 0 " + plus;
const TILES = {
  marble: 'url("/marble.webp")',
  grain: tile(400, 600, noise("a", "fractalNoise", ".16 .004", 4, 2, flat(0, 0, 0, .62, -.22)) + noise("b", "fractalNoise", ".3 .008", 3, 9, flat(1, .95, .88, .28, -.12)) + all("a") + all("b")),
  plaster: tile(700, 700, noise("a", "fractalNoise", ".005 .007", 5, 8, flat(.25, .22, .18, .5, -.19)) + noise("b", "fractalNoise", ".5", 2, 4, flat(0, 0, 0, .12, -.045)) + all("a") + all("b")),
};
for (const [name, url] of Object.entries(TILES)) document.documentElement.style.setProperty("--t-" + name, url);

document.body.insertAdjacentHTML("beforeend", '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
  '<linearGradient id="cu" x2="0" y2="1"><stop offset="0" stop-color="#6d4937"/><stop offset=".5" stop-color="#d3a084"/><stop offset="1" stop-color="#7d5542"/></linearGradient>' +
  '<linearGradient id="chrome"><stop offset="0" stop-color="#6f767a"/><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#70777b"/></linearGradient>' +
  '<radialGradient id="warm"><stop offset="0" stop-color="#ffe9bd" stop-opacity=".8"/><stop offset="1" stop-color="#ffe0a3" stop-opacity="0"/></radialGradient><radialGradient id="violet"><stop offset="0" stop-color="#a98bff" stop-opacity=".8"/><stop offset="1" stop-color="#8f6bff" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="fire"><stop offset="0" stop-color="#ffb03b" stop-opacity=".95"/><stop offset=".5" stop-color="#ff7a1c" stop-opacity=".45"/><stop offset="1" stop-color="#ff6a10" stop-opacity="0"/></radialGradient><linearGradient id="dusk" x2="0" y2="1"><stop offset="0" stop-color="#16264d"/><stop offset="1" stop-color="#5d7bab"/></linearGradient><linearGradient id="gold"><stop offset="0" stop-color="#8d6420"/><stop offset=".4" stop-color="#f1cf7a"/><stop offset="1" stop-color="#8a601d"/></linearGradient><pattern id="brick" width="26" height="14" patternUnits="userSpaceOnUse"><rect width="26" height="14" fill="#d8c4ac"/><rect x="0" y="0" width="24.6" height="5.700" fill="#96503a"/><rect x="-13" y="7" width="24.600" height="5.700" fill="#a35a41"/><rect x="13" y="7" width="24.600" height="5.700" fill="#8b4833"/></pattern>' +
  '<pattern id="stone" width="1300" height="1300" y="-300" patternUnits="userSpaceOnUse"><image href="' + TILES.marble.slice(5, -2) + '" width="1300" height="1300"/></pattern></defs></svg>');

export const COOLERS = [["black", "Black four-door"], ["red", "Christmas red"], ["neon", "Neon glass"], ["blush", "Blush pink"], ["retro", "50s retro"], ["farm", "Farmhouse"], ["steel", "Classic steel"], ["white", "White two-door"]];
export const MATCH = { marble: "black", xmas: "red", night: "neon", blossom: "blush", diner: "retro", garden: "farm", dark: "steel", light: "white" };
export const LOOKS = [["marble", "Marble"], ["xmas", "Christmas"], ["night", "Night city"], ["blossom", "Blossom"], ["diner", "Diner"], ["garden", "Garden"], ["dark", "Plain dark"], ["light", "Plain light"]];

// Drawing helpers. The same seed always draws the same picture.
const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const n = (v) => v.toFixed(1);
const box = (x, y, w, h, fill, more = "") => '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" fill="' + fill + '" ' + more + "/>";
const dot = (x, y, r, fill, more = "") => '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" fill="' + fill + '" ' + more + "/>";
const line = (d, stroke, w, more = "") => '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="round" ' + more + "/>";
const inks = () => { const m = new Map(); return { add: (c, d) => m.set(c, (m.get(c) || "") + d), strokes: (w) => [...m].map(([c, d]) => line(d, c, w)).join(""), fills: () => [...m].map(([c, d]) => '<path d="' + d + '" fill="' + c + '"/>').join("") }; };
const leaf = (x, y, a, l, w) => { const c = Math.cos(a), s = Math.sin(a), p = (u, v) => n(x + u * c - v * s) + " " + n(y + u * s + v * c); return "M" + p(0, 0) + "Q" + p(l * .45, -w) + " " + p(l, 0) + "Q" + p(l * .45, w) + " " + p(0, 0); };
const PINE = ["#1f3a22", "#2c5030", "#3d6a3c", "#54824c"], bulb = (x, y, r = 2) => dot(x, y, r * 4, "#ffc65c", 'opacity=".22"') + dot(x, y, r * 2, "#ffd98a", 'opacity=".45"') + dot(x, y, r, "#fff3cf");
const pick = (r, list) => list[Math.floor(r() * list.length)];

function garland(x0, x1, y, sag, thick, r) {
  const ink = inks(), wide = x1 - x0, at = (t) => y + sag * 4 * t * (1 - t); let top = "";
  for (let i = 0; i < wide * thick / 9; i++) { const t = r(), a = r() * 7, l = thick * (.6 + r() * .7), x = x0 + wide * t, yy = at(t) + (r() + r() - 1) * thick; ink.add(pick(r, PINE), "M" + n(x) + " " + n(yy) + "l" + n(Math.cos(a) * l) + " " + n(Math.sin(a) * l * .8)); }
  for (let x = 12; x < wide - 6; x += 24 + r() * 10) { const yy = at(x / wide) + (r() - .5) * thick * 1.3; top += r() < .24 ? dot(x0 + x, yy, 3.2, "#b3202a") + dot(x0 + x + 5, yy + 3, 3, "#d23b3f") : bulb(x0 + x, yy, 1.8); }
  return ink.strokes(1.5) + top;
}
function tree(cx, base, h, r) {
  const ink = inks(), w = h * .27; let top = box(cx - h * .03, base - h * .1, h * .06, h * .1, "#4a2c18");
  for (let i = 0; i < 260 + h * 5; i++) { const t = Math.sqrt(r()), hw = w * (t * .95 + .04) * (.72 + .28 * ((t * 6) % 1)), u = r() * 2 - 1, x = cx + u * hw, y = base - h * .07 - h * .9 * (1 - t); ink.add(PINE[Math.min(3, Math.floor(r() * 2.4 + (1 - Math.abs(u)) * .9))], "M" + n(x) + " " + n(y) + "l" + n((u + (r() - .5) * .9) * h * .045) + " " + n(h * (.012 + r() * .035))); }
  top += ink.strokes(n(Math.max(1, h / 130)));
  for (let i = 0; i < 16 + h / 7; i++) { const t = .06 + .92 * Math.sqrt(r()), x = cx + (r() * 2 - 1) * w * t * .86, y = base - h * .07 - h * .9 * (1 - t); top += r() < .22 ? dot(x, y, h / 62 + 1, pick(r, ["#b3202a", "#d9a441"])) : bulb(x, y, h / 170 + .8); }
  const s = h * .04, sy = base - h * .985; let star = ""; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? s * .42 : s; star += (i ? "L" : "M") + n(cx + Math.cos(a) * q) + " " + n(sy + Math.sin(a) * q); }
  return top + dot(cx, sy, s * 2.4, "#ffd36b", 'opacity=".25"') + '<path d="' + star + 'Z" fill="#ffe08a"/>';
}
function stocking(x, y, s, c) {
  const a = s * .2, p = (u, v) => n(x + u * s) + " " + n(y + v * s);
  return '<path d="M' + p(-.2, 0) + "L" + p(.2, 0) + "L" + p(.21, .52) + "Q" + p(.24, .66) + " " + p(.42, .7) + "Q" + p(.66, .8) + " " + p(.5, .98) + "Q" + p(.3, 1.04) + " " + p(0, 1) + "Q" + p(-.22, .96) + " " + p(-.21, .74) + 'Z" fill="' + c + '"/>' + dot(x + s * .47, y + s * .86, s * .115, "#f6ecd9") + box(x - a * 1.25, y - s * .02, a * 2.5, s * .2, "#fbf4e6", 'rx="' + n(s * .06) + '"');
}
function flames(cx, base, w, h) {
  const tongue = (x, W, H, c, o) => '<path d="M' + n(x) + " " + n(base) + "C" + n(x - W) + " " + n(base) + " " + n(x - W * .9) + " " + n(base - H * .45) + " " + n(x - W * .15) + " " + n(base - H) + "C" + n(x) + " " + n(base - H * .65) + " " + n(x + W * 1.1) + " " + n(base - H * .5) + " " + n(x + W * .75) + " " + n(base - H * .12) + "Q" + n(x + W * .5) + " " + n(base) + " " + n(x) + " " + n(base) + 'Z" fill="' + c + '" opacity="' + o + '"/>';
  let out = ""; for (const [q, c, o] of [[1, "#f2541b", .9], [.7, "#ff9a2e", .95], [.42, "#ffe08a", 1]]) for (const [d, k] of [[-.27, .68], [.02, 1], [.29, .74]]) out += tongue(cx + d * w, w * .2 * q, h * k * q, c, o);
  return out;
}
function fireplace(cx, base, w, h, top, r) {
  const ow = w * .6, oh = h * .6, x = cx - w / 2, y = base - h; let o = "";
  o += box(cx - w * .44, top, w * .88, y - top, "#e9dcc6") + box(cx - w * .44, top, w * .05, y - top, "#00000014") + box(cx + w * .39, top, w * .05, y - top, "#00000014");
  o += box(x, y, w, h, "url(#brick)") + box(x, y, w, h * .22, "#000", 'opacity=".22"');
  const arch = (g) => "M" + n(cx - ow / 2 - g) + " " + n(base) + "V" + n(base - oh * .66 - g) + "Q" + n(cx - ow / 2 - g) + " " + n(base - oh - g) + " " + n(cx) + " " + n(base - oh - g) + "Q" + n(cx + ow / 2 + g) + " " + n(base - oh - g) + " " + n(cx + ow / 2 + g) + " " + n(base - oh * .66 - g) + "V" + n(base) + "Z";
  o += '<path d="' + arch(w * .035) + '" fill="#6d3423"/><path d="' + arch(0) + '" fill="#170a06"/>' + '<ellipse cx="' + n(cx) + '" cy="' + n(base - oh * .25) + '" rx="' + n(ow * .5) + '" ry="' + n(oh * .62) + '" fill="url(#fire)"/>';
  o += flames(cx, base - oh * .13, ow, oh * .72) + box(cx - ow * .36, base - oh * .16, ow * .72, oh * .11, "#5a3019", 'rx="' + n(oh * .05) + '"') + box(cx - ow * .28, base - oh * .23, ow * .5, oh * .09, "#7a4526", 'rx="' + n(oh * .045) + '"') + box(cx - w * .58, base - h * .05, w * 1.16, h * .05, "#9d9183") + box(cx - w * .58, base - h * .05, w * 1.16, 1.5, "#d8cdbd");
  o += '<ellipse cx="' + n(cx) + '" cy="' + n(base) + '" rx="' + n(w * .9) + '" ry="' + n(h * .75) + '" fill="url(#fire)" opacity=".26"/>';
  o += box(cx - w * .6, y - h * .09, w * 1.2, h * .1, "#5a351c", 'rx="2"') + box(cx - w * .6, y - h * .09, w * 1.2, h * .025, "#94613a", 'rx="1"');
  ["#b3202a", "#f1e6d2", "#2f5a37", "#b3202a"].forEach((c, i) => { o += stocking(cx + (i - 1.62) * w * .235, y + h * .015, h * .27, c); });
  o += garland(cx - w * .59, cx + w * .59, y - h * .09, 2, Math.max(4, h * .045), r);
  for (const d of [-.5, -.43, .48]) { const q = h * (d === -.43 ? .14 : .2), X = cx + d * w; o += dot(X, y - h * .1 - q - h * .03, h * .13, "url(#warm)") + box(X - h * .022, y - h * .1 - q, h * .044, q, "#fbf3e2") + '<path d="' + leaf(X, y - h * .1 - q, -Math.PI / 2, h * .07, h * .025) + '" fill="#ffc24a"/>'; }
  return o;
}
function snowWindow(x, y, w, h, r) {
  let o = box(x - 7, y - 7, w + 14, h + 14, "#f3eadb", 'rx="2"') + box(x, y, w, h, "url(#dusk)") + dot(x + w * .76, y + h * .24, h * .09, "#fff6df");
  o += '<path d="M' + n(x) + " " + n(y + h) + "V" + n(y + h * .76) + "Q" + n(x + w * .3) + " " + n(y + h * .62) + " " + n(x + w * .55) + " " + n(y + h * .76) + "T" + n(x + w) + " " + n(y + h * .7) + "V" + n(y + h) + 'Z" fill="#eaf1fb"/>';
  for (let i = 0; i < w * h / 190; i++) o += dot(x + 2 + r() * (w - 4), y + 2 + r() * (h - 4), .7 + r() * 1.3, "#fff", 'opacity="' + n(.5 + r() * .5) + '"');
  o += box(x + w / 2 - 2.5, y, 5, h, "#f3eadb") + box(x, y + h * .46, w, 5, "#f3eadb") + box(x - 13, y + h + 5, w + 26, 9, "#fbf5e9", 'rx="2"');
  return o + '<path d="M' + n(x - 12) + " " + n(y + h + 6) + "q" + n(w * .2) + " -9 " + n(w * .42) + " -3t" + n(w * .5) + " -1t" + n(w * .08 + 24) + ' 4z" fill="#fff"/>';
}
function snowGlobe(cx, base, R, r) {
  const cy = base - R * 1.32, py = (a) => n(cx + R * .94 * Math.cos(a)) + " " + n(cy + R * .94 * Math.sin(a)); let o = '<ellipse cx="' + n(cx) + '" cy="' + n(base) + '" rx="' + n(R * 1.05) + '" ry="' + n(R * .13) + '" fill="#000" opacity=".3"/>';
  o += dot(cx, cy, R * 1.5, "url(#warm)", 'opacity=".7"') + dot(cx, cy, R, "#23406f") + dot(cx, cy - R * .1, R * .82, "#6f93c4", 'opacity=".45"');
  o += '<path d="M' + py(2.82) + "Q" + n(cx - R * .35) + " " + n(cy + R * .1) + " " + n(cx + R * .1) + " " + n(cy + R * .32) + "T" + py(.3) + "A" + n(R * .94) + " " + n(R * .94) + " 0 0 1 " + py(2.82) + 'Z" fill="#f4f8ff"/>';
  const hx = cx + R * .26, hy = cy + R * .46, q = R * .34; // a little lit house and trees
  o += box(hx - q * .75, hy - q, q * 1.5, q, "#8d4a30") + '<path d="M' + n(hx - q) + " " + n(hy - q * .92) + "L" + n(hx) + " " + n(hy - q * 1.8) + "L" + n(hx + q) + " " + n(hy - q * .92) + 'Z" fill="#fbfdff"/>' + box(hx - q * .5, hy - q * .72, q * .36, q * .36, "#ffd36b") + box(hx + q * .14, hy - q * .72, q * .36, q * .72, "#5a2c19") + box(hx + q * .4, hy - q * 1.75, q * .22, q * .5, "#6d3423");
  o += tree(cx - R * .36, cy + R * .52, R * 1.02, r) + tree(cx + R * .68, cy + R * .42, R * .5, r);
  for (let i = 0; i < 34; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R * .88; o += dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (.014 + r() * .02), "#fff"); }
  o += '<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(R) + '" fill="none" stroke="#eaf4ff" stroke-width="' + n(R * .05) + '" opacity=".75"/>' + line("M" + n(cx - R * .72) + " " + n(cy - R * .18) + "Q" + n(cx - R * .62) + " " + n(cy - R * .66) + " " + n(cx - R * .2) + " " + n(cy - R * .76), "#fff", n(R * .08), 'opacity=".7"');
  return o + '<path d="M' + n(cx - R * .66) + " " + n(base - R * .56) + "H" + n(cx + R * .66) + "L" + n(cx + R * .9) + " " + n(base - R * .06) + "Q" + n(cx) + " " + n(base + R * .1) + " " + n(cx - R * .9) + " " + n(base - R * .06) + 'Z" fill="url(#gold)"/>' + box(cx - R * .72, base - R * .62, R * 1.44, R * .12, "url(#gold)", 'rx="' + n(R * .05) + '"') + box(cx - R * .8, base - R * .3, R * 1.6, R * .09, "#a81c26");
}
const gift = (x, base, w, h, c, bow) => box(x - w / 2, base - h, w, h, c) + box(x + w * .32, base - h, w * .18, h, "#000", 'opacity=".12"') + box(x - w * .08, base - h, w * .16, h, bow) + box(x - w / 2, base - h * .58, w, h * .14, bow) + '<path d="M' + n(x) + " " + n(base - h) + "q" + n(-w * .34) + " " + n(-w * .34) + " " + n(-w * .3) + " " + n(-w * .04) + "q" + n(w * .1) + " " + n(w * .06) + " " + n(w * .3) + " " + n(w * .04) + "q" + n(w * .34) + " " + n(-w * .38) + " " + n(w * .3) + " " + n(-w * .04) + "q" + n(-w * .1) + " " + n(w * .06) + " " + n(-w * .3) + " " + n(w * .04) + 'Z" fill="' + bow + '"/>';
function cocoa(x, base, s) { // a mug of cocoa with a candy cane, next to a plate of cookies
  let o = line("M" + n(x + s * .16) + " " + n(base - s * .5) + "V" + n(base - s * 1.1) + "q0 " + n(-s * .24) + " " + n(s * .2) + " " + n(-s * .24) + "q" + n(s * .2) + " 0 " + n(s * .2) + " " + n(s * .2), "#fff", n(s * .13)); o += line("M" + n(x + s * .16) + " " + n(base - s * .5) + "V" + n(base - s * 1.1) + "q0 " + n(-s * .24) + " " + n(s * .2) + " " + n(-s * .24) + "q" + n(s * .2) + " 0 " + n(s * .2) + " " + n(s * .2), "#c8202c", n(s * .13), 'stroke-dasharray="' + n(s * .1) + " " + n(s * .16) + '" style="stroke-linecap:butt"');
  o += '<circle cx="' + n(x + s * .44) + '" cy="' + n(base - s * .42) + '" r="' + n(s * .2) + '" fill="none" stroke="#a81c26" stroke-width="' + n(s * .1) + '"/>' + box(x - s * .42, base - s * .8, s * .84, s * .8, "#bd2430", 'rx="' + n(s * .12) + '"') + '<ellipse cx="' + n(x) + '" cy="' + n(base - s * .8) + '" rx="' + n(s * .42) + '" ry="' + n(s * .1) + '" fill="#5a2f1a"/>';
  for (const d of [-.2, .02, .22]) o += box(x + (d - .08) * s, base - s * .92, s * .18, s * .15, "#fffaf0", 'rx="' + n(s * .04) + '"'); o += box(x - s * .42, base - s * .44, s * .84, s * .1, "#fbf3e2");
  const px = x + s * 1.75; o += '<ellipse cx="' + n(px) + '" cy="' + n(base - s * .05) + '" rx="' + n(s * .86) + '" ry="' + n(s * .16) + '" fill="#f7f1e6"/><ellipse cx="' + n(px) + '" cy="' + n(base - s * .09) + '" rx="' + n(s * .62) + '" ry="' + n(s * .1) + '" fill="#ddd2bf"/>';
  for (const [dx, dy] of [[-.32, -.16], [.3, -.16], [0, -.2], [-.12, -.34], [.16, -.36]]) { const X = px + dx * s, Y = base + dy * s; o += '<ellipse cx="' + n(X) + '" cy="' + n(Y) + '" rx="' + n(s * .27) + '" ry="' + n(s * .115) + '" fill="#b87333"/><ellipse cx="' + n(X) + '" cy="' + n(Y - s * .03) + '" rx="' + n(s * .25) + '" ry="' + n(s * .09) + '" fill="#d59550"/>' + dot(X - s * .08, Y - s * .05, s * .028, "#4a2412") + dot(X + s * .07, Y - s * .02, s * .028, "#4a2412") + dot(X + s * .02, Y - s * .08, s * .024, "#4a2412"); }
  return o;
}
function wreath(cx, cy, R, r) {
  const ink = inks(); let top = "";
  for (let i = 0; i < R * 13; i++) { const a = r() * 6.283, q = R * (.82 + (r() - .5) * .34), b = a + 1.2 + (r() - .5) * 1.8; ink.add(pick(r, PINE), "M" + n(cx + Math.cos(a) * q) + " " + n(cy + Math.sin(a) * q) + "l" + n(Math.cos(b) * R * .2) + " " + n(Math.sin(b) * R * .2)); }
  for (let i = 0; i < 13; i++) { const a = i * .4833 + r() * .2; top += bulb(cx + Math.cos(a) * R * .82, cy + Math.sin(a) * R * .82, R / 34 + .8); }
  const b = R * .34, y = cy + R * .84;
  return ink.strokes(1.5) + top + '<path d="M' + n(cx) + " " + n(y) + "q" + n(-b) + " " + n(-b) + " " + n(-b * 1.2) + " 0q" + n(b * .2) + " " + n(b * .6) + " " + n(b * 1.2) + " 0q" + n(b) + " " + n(-b) + " " + n(b * 1.2) + " 0q" + n(-b * .2) + " " + n(b * .6) + " " + n(-b * 1.2) + " 0l" + n(-b * .7) + " " + n(b * 1.3) + "l" + n(b * .5) + " " + n(-b * .3) + "l" + n(b * .2) + " " + n(-b) + "l" + n(b * .4) + " " + n(b * 1.2) + "l" + n(b * .4) + " " + n(-b * .2) + 'Z" fill="#a81c26"/>';
}
function vine(x, y, len, r, ink, stems) {
  let d = "M" + n(x) + " " + n(y), a = r() * 6;
  for (let s = 0; s < len; s += 9) { const px = x + Math.sin(a + s / 26) * 6, py = y + s; d += "L" + n(px) + " " + n(py); const side = (s / 9) % 2 ? 1 : -1; ink.add(pick(r, ["#4d7a34", "#6b9a44", "#3b6429", "#88b058"]), leaf(px, py, Math.PI / 2 - side * (.7 + r() * .5), 11 + r() * 5, 5.5)); }
  stems.push(d);
}
function shrub(x, base, h, r, ink, stems) {
  for (let i = 0; i < 15; i++) { const a = -Math.PI / 2 + (i / 14 - .5) * 2.5, l = h * (.55 + r() * .45), ex = x + Math.cos(a) * l * .75, ey = base + Math.sin(a) * l; stems.push("M" + n(x) + " " + n(base) + "Q" + n(x + (ex - x) * .25) + " " + n(ey) + " " + n(ex) + " " + n(ey)); ink.add(pick(r, ["#3b6429", "#4d7a34", "#6b9a44"]), leaf(x + (ex - x) * .45, base + (ey - base) * .72, a + (r() - .5) * .5, h * .42, h * .1) + leaf(ex, ey, a + .5 * Math.sign(ex - x), h * .28, h * .08)); }
}
const pot = (x, base, w, h, c1 = "#c7693f", c2 = "#de8256") => '<path d="M' + n(x - w / 2) + " " + n(base - h) + "h" + n(w) + "l" + n(-w * .14) + " " + n(h) + "h" + n(-w * .72) + 'Z" fill="' + c1 + '"/>' + box(x - w * .56, base - h - h * .12, w * 1.12, h * .26, c2, 'rx="2"');

document.documentElement.style.setProperty("--t-wreath", tile(120, 128, wreath(60, 56, 50, dice(3))));

// Each look returns [behind the fridges, in front of them].
const DRAW = {
  marble({ W, H, fy, F, ty, tx, cy, side, phone }) {
    const cu = "#a8765a", rods = [[.40, .42, 150], [.52, .74, 120], [.63, .5, 140]], high = Math.max(ty, 90); let back = "";
    back += '<path d="M0 0H' + n(W) + "V" + n(high * .1) + "L0 " + n(high * .1) + 'Z" fill="#fff1d6" opacity=".55"/>' + box(0, high * .1, W, 3, "#fffaf0");
    if (!phone) for (const [x, y, l] of rods) { const px = W * x, py = high * y, k = Math.min(1, high / 260) * .5 + .5, L = l * k; back += line("M" + n(px - L * .3) + " 0V" + n(py) + "M" + n(px + L * .3) + " 0V" + n(py), "#5d5048", 1) + box(px - L / 2, py, L, 5, "url(#cu)", 'rx="2.5"') + box(px - L * .34, py - 5, 10 * k, 42 * k, "url(#cu)", 'rx="3"') + dot(px - L * .34 + 5 * k, py + 42 * k, 64 * k, "url(#warm)") + '<ellipse cx="' + n(px - L * .34 + 5 * k) + '" cy="' + n(py + 37 * k) + '" rx="' + n(4 * k) + '" ry="2" fill="#fff6df"/>'; }
    // the marble island in front, with figs and plates on it
    const l = W * .13, w = W * .74, iy = fy + F * .42, top = F * .16, k = Math.min(1.25, F / 120), bx = l + w * .27, px = l + w * .56;
    const m = 'fill="url(#stone)"';
    let front = "";
    front += '<ellipse cx="' + n(W / 2) + '" cy="' + n(H) + '" rx="' + n(w * .56) + '" ry="' + n(F * .3) + '" fill="#000" opacity=".28"/>' + '<path d="M' + n(l + 26) + " " + n(iy) + "H" + n(l + w - 26) + "L" + n(l + w) + " " + n(iy + top) + "H" + n(l) + 'Z" ' + m + "/>" + '<path d="M' + n(l + 26) + " " + n(iy) + "H" + n(l + w - 26) + "L" + n(l + w) + " " + n(iy + top) + "H" + n(l) + 'Z" fill="#fff" opacity=".45"/>' + '<g transform="translate(' + n(l) + " " + n(iy + top) + ')"><rect width="' + n(w) + '" height="' + n(F) + '" ' + m + "/></g>" + box(l, iy + top, w, F, "#6b655d", 'opacity=".2"') + box(l, iy + top, w, 1.5, "#fff");
    if (F > 60) {
      const by = iy + top * .62;
      front += '<ellipse cx="' + n(bx) + '" cy="' + n(by) + '" rx="' + n(34 * k) + '" ry="' + n(4 * k) + '" fill="#000" opacity=".25"/>';
      for (const [dx, dy, q] of [[-15, -20, 9], [3, -19, 10], [18, -21, 9], [-5, -30, 9], [10, -31, 8]]) front += dot(bx + dx * k, by + dy * k, q * k, "#43303b") + dot(bx + (dx - 3) * k, by + (dy - 3) * k, q * .4 * k, "#8b6c7c", 'opacity=".6"');
      for (let i = -5; i <= 5; i++) front += line("M" + n(bx + i * 7.6 * k) + " " + n(by - 26 * k) + "Q" + n(bx + i * 5 * k) + " " + n(by - 12 * k) + " " + n(bx + i * 2.4 * k) + " " + n(by - 9 * k) + "V" + n(by), "#c9a55a", 1.1);
      front += line("M" + n(bx - 40 * k) + " " + n(by - 27 * k) + "Q" + n(bx) + " " + n(by - 21 * k) + " " + n(bx + 40 * k) + " " + n(by - 27 * k), "#dcbb72", 1.8);
      for (const [dy, q, c] of [[0, 38, "#7f8283"], [5, 36, "#9a9d9e"], [11, 29, "#85888a"], [17, 28, "#a9acad"]]) front += '<ellipse cx="' + n(px) + '" cy="' + n(by - dy * k) + '" rx="' + n(q * k) + '" ry="' + n(5.4 * k) + '" fill="' + c + '"/>';
    }
    return [back, front];
  },
  xmas({ W, H, fy, F, ty, tx, tw, cy, side, phone }) {
    const r = dice(7), wood = "#4a2b17"; let back = "", front = "";
    if (ty > 200) { // a cosy living room up in the loft
      const fl = ty - 40, rail = ty * .32, rt = fl - rail, fw = Math.min(W * .24, fl * .8), gap = fw * .72, fx = W * (W < 1100 ? .42 : .5); // clear of the buttons
      back += box(0, 0, W, fl, "#8a6a47", 'opacity=".28"') + '<ellipse cx="' + n(W / 2) + '" cy="' + n(fl) + '" rx="' + n(W * .45) + '" ry="' + n(fl * .9) + '" fill="#ffd183" opacity=".45"/>';
      back += line("M" + n(W / 2) + " -30L" + n(-W * .1) + " " + n(ty * .72) + "M" + n(W / 2) + " -30L" + n(W * 1.1) + " " + n(ty * .72), "#321b0d", 32, 'stroke-linecap="butt"') + line("M" + n(W / 2) + " -34L" + n(-W * .1) + " " + n(ty * .68) + "M" + n(W / 2) + " -34L" + n(W * 1.1) + " " + n(ty * .68), "#6a4226", 19);
      const ww = W * .15; back += snowWindow(W * .8 - ww / 2, fl * .34, ww, fl * .46, r);
      back += fireplace(fx, fl, fw, fl * .6, -5, r) + wreath(fx, fl * .2, fl * .125, r);
      back += tree(W * .17, fl + 3, fl * .92, r) + gift(W * .235, fl, fl * .13, fl * .13, "#a81c26", "#f0d48a") + gift(fx + fw * .74, fl, fl * .14, fl * .11, "#c79a3c", "#a81c26") + gift(fx + fw * .9, fl, fl * .1, fl * .17, "#2f5a37", "#f5e9cf");
      for (let x = 14; x < W; x += Math.max(20, W / 38)) if (Math.abs(x - fx) > gap) back += line("M" + n(x) + " " + n(rt) + "V" + n(fl), "#1b1613", 2.4);
      for (const [a, b] of [[0, fx - gap], [fx + gap, W]]) back += box(a, rt - 4, b - a, 7, "#241810", 'rx="2"') + garland(a, b, rt - 1, 9, 6, r);
      back += box(0, fl, W, 30, wood) + box(0, fl, W, 6, "#7d5230") + line("M0 " + n(fl + 17) + "Q" + n(W * .3) + " " + n(fl + 13) + " " + n(W * .55) + " " + n(fl + 19) + "T" + n(W) + " " + n(fl + 16), "#2c180b", 1.6);
    } else if (!phone) {
      for (let i = 0; i < 3; i++) { const x0 = W * i / 3, x1 = W * (i + 1) / 3; back += line("M" + n(x0) + " 0Q" + n((x0 + x1) / 2) + " " + n(ty * .8) + " " + n(x1) + " 0", "#5b4630", 1.3); for (let t = .08; t < 1; t += .085) back += bulb(x0 + (x1 - x0) * t, ty * .8 * 2 * t * (1 - t) + 3, 2); }
      for (const [x, y, c] of [[.3, .5, "#b3202a"], [.35, .72, "#d9a441"], [.4, .42, "#2f5a37"], [.6, .46, "#d9a441"]]) { const X = W * x, Y = ty * y; back += line("M" + n(X) + " 0V" + n(Y), "#6b4f30", 1.4) + box(X - 3, Y - 3, 6, 5, "#e3c67c") + dot(X, Y + ty * .075, ty * .08, c) + dot(X - ty * .025, Y + ty * .05, ty * .02, "#fff", 'opacity=".6"'); }
      back += wreath(W / 2, ty * .52, ty * .34, r);
    }
    front += garland(tx - 4, tx + tw + 4, ty + 2, 3, phone ? 6 : 9, r);
    if (side > 70) { // a fireplace on the left, a snowy window and a big tree on the right
      const w = side * .8, h = Math.min(side * 1.25, (fy - ty) * .5); front += box(0, ty, tx - 1, fy - ty, "#e4d5bc") + fireplace(side * .5, fy, w, h, ty, r) + wreath(side * .5, ty + (fy - h - ty) * .48, side * .26, r);
      front += box(W - tx + 1, ty, tx, fy - ty, "#e4d5bc") + snowWindow(W - side * .8, ty + side * .22, side * .6, side * .85, r) + tree(W - side * .4, fy + F * .32, Math.min(side * 2.5, H * .5), r) + gift(W - side * .72, fy + F * .36, side * .26, side * .22, "#a81c26", "#f0d48a") + gift(W - side * .22, fy + F * .4, side * .24, side * .28, "#2f5a37", "#f5e9cf");
    }
    // a wooden table in front with a snow globe, cocoa, cookies and gifts
    const l = W * (phone ? .05 : .16), w = W - 2 * l, iy = fy + F * .46, top = F * .17, on = iy + top * .72, run = w * .2;
    const slab = (a, b, inset, c) => '<path d="M' + n(a + inset) + " " + n(iy) + "H" + n(b - inset) + "L" + n(b) + " " + n(iy + top) + "H" + n(a) + 'Z" fill="' + c + '"/>';
    front += '<ellipse cx="' + n(W / 2) + '" cy="' + n(H) + '" rx="' + n(w * .55) + '" ry="' + n(F * .3) + '" fill="#000" opacity=".35"/>' + slab(l, l + w, 22, "#8a5630") + box(l, iy + top, w, F * .1, "#6b3f21") + box(l, iy + top, w, 1.6, "#b98250") + box(l + 10, iy + top + F * .1, w - 20, F, "#4a2914") + slab(W / 2 - run, W / 2 + run, 7, "#b5232d") + box(W / 2 - run, iy + top, run * 2, F * .24, "#9d1b25") + box(W / 2 - run, iy + top + F * .19, run * 2, F * .02, "#f0d48a");
    const R = Math.min(F * .3, w * .09), u = Math.min(F * .3, w * .08);
    front += gift(l + w * .1, on, R * 1.3, R * 1.05, "#2f5a37", "#f0d48a") + gift(l + w * .1 + R * 1.15, on + 2, R * .9, R * .72, "#a81c26", "#f5e9cf") + snowGlobe(W / 2, on + 2, R * 1.12, r) + cocoa(l + w * (phone ? .7 : .76), on + 2, u);
    return [back, front];
  },
  night({ W, H, fy, F, ty, tx, cy, side }) {
    const r = dice(21), high = Math.max(ty, H * .2), base = fy; let back = ""; const win = inks();
    for (let i = 0; i < 60; i++) back += dot(r() * W, r() * high * .5, r() * 1.1 + .3, "#fff", 'opacity="' + n(r() * .7 + .1) + '"');
    back += dot(W * .7, high * .36, Math.min(high * .15, 34), "#ffe9d6") + dot(W * .7, high * .36, Math.min(high * .3, 70), "#ffd0e8", 'opacity=".13"');
    for (const [c, lo, hi, w0, lit] of [["#4b2b6e", .42, .75, 34, ["#ffb3d966", "#ffd89a66"]], ["#1b1433", .55, .98, 48, ["#ffd27a", "#ff8fd0", "#9fb4ff"]]])
      for (let x = -10; x < W; ) { const w = w0 + r() * w0, y = high * (lo + r() * (hi - lo)); back += box(x, y, w + 1, base - y, c); if (r() < .3) back += box(x + w / 2 - 1, y - 18, 2, 18, c); for (let a = x + 6; a < x + w - 7; a += 10) for (let b = y + 8; b < y + Math.min(base - y, side > 70 ? H * .55 : high); b += 13) if (r() < .42) win.add(pick(r, lit), "M" + n(a) + " " + n(b) + "h4v6h-4z"); x += w + (c === "#1b1433" ? r() * 14 : 0); if (c === "#4b2b6e") { back += win.fills(); } }
    back += win.fills(); for (let x = W / 4; x < W - 5; x += W / 4) back += box(x - 3, 0, 6, fy, "#0b0a14"); back += box(0, 0, W, 7, "#0b0a14") + box(0, 7, W, 2, "#ff62cb");
    let front = ""; if (side > 70) { const x = W - side * .5, k = side / 130; front += box(side * .3, cy - 44 * k, 10 * k, 44 * k, "#2b2940", 'rx="4"') + dot(side * .3 + 5 * k, cy - 52 * k, 46 * k, "url(#violet)") + dot(side * .3 + 5 * k, cy - 52 * k, 14 * k, "#d9c8ff") + box(x - 20 * k, cy - 30 * k, 40 * k, 30 * k, "#191726", 'rx="4"') + box(x - 15 * k, cy - 25 * k, 30 * k, 15 * k, "#ff62cb", 'opacity=".75" rx="2"'); }
    return [back, front];
  },
  blossom({ W, H, fy, F, ty, tx, tw, cy, side, phone }) {
    const r = dice(12), high = Math.max(ty, 60); let back = "";
    // paper screens on the wall
    back += box(0, 0, W, high, "#fffaf0"); const pane = phone ? W / 2 : W / Math.round(W / 270);
    for (let x = 0; x < W + 1; x += pane) { for (let i = 1; i < 4; i++) back += box(x + pane * i / 4 - 1, 0, 2, high, "#b78d5c", 'opacity=".55"'); back += box(x - 5, 0, 10, high, "#a87c4c"); }
    for (let y = high; y > 0; y -= 62) back += box(0, y - 1, W, 2, "#b78d5c", 'opacity=".55"'); back += box(0, high - 8, W, 10, "#a87c4c") + '<ellipse cx="' + n(W * .3) + '" cy="' + n(high * .5) + '" rx="' + n(W * .3) + '" ry="' + n(high * .7) + '" fill="url(#warm)" opacity=".8"/>';
    let wood = "", bloom = inks(), hearts = "";
    const flower = (x, y, s) => { const a = r() * 6, c = pick(r, ["#f7b9cb", "#f9ccd9", "#f29fb8", "#fde3ea"]); for (let i = 0; i < 5; i++) bloom.add(c, leaf(x, y, a + i * 1.2566, s, s * .62)); hearts += dot(x, y, s * .17, "#c9476f"); };
    const grow = (x, y, a, l, w) => { if (w < .9) return; const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l * .7; wood += line("M" + n(x) + " " + n(y) + "Q" + n((x + ex) / 2) + " " + n((y + ey) / 2 - l * .12) + " " + n(ex) + " " + n(ey), "#5b3b2a", n(w)); for (let i = 0; i < (w < 4 ? 6 : 1); i++) { const t = r(); flower(x + (ex - x) * t + (r() - .5) * 16, y + (ey - y) * t + (r() - .5) * 14, 6 + r() * 4.5); } grow(ex, ey, a + (r() - .5) * .5, l * .84, w * .74); if (r() < .85) grow(ex, ey, a + (r() < .5 ? -1 : 1) * (.45 + r() * .5), l * .66, w * .52); };
    const reach = W * .12;
    if (!phone) { grow(W + 8, high * .5, Math.PI + .1, reach, 11); if (high > 220) grow(-8, high * .78, -.18, reach * .7, 8); }
    let front = wood + bloom.fills() + hearts; const petals = inks(); for (let i = 0; i < (phone ? 10 : 34); i++) petals.add(pick(r, ["#f7b9cb", "#fde3ea", "#f29fb8"]), leaf(r() * W, fy + F * (.2 + r() * .75), r() * 3, 9, 3)); front += petals.fills();
    if (side > 70) { const k = side / 130, x = side * .45; front += '<path d="M' + n(x - 9 * k) + " " + n(cy - 34 * k) + "h" + n(18 * k) + "q" + n(14 * k) + " " + n(18 * k) + " 0 " + n(34 * k) + "h" + n(-18 * k) + "q" + n(-14 * k) + " " + n(-16 * k) + " 0 " + n(-34 * k) + 'Z" fill="#8d9aa8"/>'; bloom = inks(); hearts = ""; for (let i = 0; i < 7; i++) flower(x + (r() - .5) * 46 * k, cy - (46 + r() * 34) * k, 8 * k); front += line("M" + n(x) + " " + n(cy - 34 * k) + "q" + n(-4 * k) + " " + n(-20 * k) + " " + n(-16 * k) + " " + n(-36 * k) + "M" + n(x) + " " + n(cy - 34 * k) + "q" + n(4 * k) + " " + n(-22 * k) + " " + n(16 * k) + " " + n(-40 * k), "#5b3b2a", 2.4) + bloom.fills() + hearts; }
    return [back, front];
  },
  diner({ W, H, fy, F, ty, tx, cy, side, phone }) {
    const high = Math.max(ty, 60); let back = box(0, 0, W, 9, "#c5252c") + (phone ? "" : box(0, high - 40, W, 9, "#c5252c") + box(0, high - 25, W, 5, "#c5252c")), front = "";
    if (!phone) {
      const s = Math.min(high * .3, 74), y = high * .46, glow = (c, w, o) => '<text x="' + n(W / 2) + '" y="' + n(y + s * .34) + '" text-anchor="middle" font-family="Segoe Script, Brush Script MT, cursive" font-weight="700" font-size="' + n(s) + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linejoin="round" opacity="' + o + '">Diner</text>';
      back += box(W / 2 - s * 1.75, y - s * .72, s * 3.5, s * 1.36, "#2a1114", 'rx="' + n(s * .3) + '"') + '<rect x="' + n(W / 2 - s * 1.64) + '" y="' + n(y - s * .62) + '" width="' + n(s * 3.28) + '" height="' + n(s * 1.16) + '" rx="' + n(s * .24) + '" fill="none" stroke="#ffd36b" stroke-width="2.4"/>' + glow("#ff3b4e", 13, .22) + glow("#ff4a5c", 6, .7) + glow("#fff0ee", 2, 1);
      for (const x of [.27, .73]) { const lx = W * x, ly = high * .5, k = Math.min(1, high / 230) * .6 + .4; back += line("M" + n(lx) + " 0V" + n(ly), "#444", 2) + '<path d="M' + n(lx - 34 * k) + " " + n(ly + 32 * k) + "Q" + n(lx - 32 * k) + " " + n(ly) + " " + n(lx) + " " + n(ly - 2) + "Q" + n(lx + 32 * k) + " " + n(ly) + " " + n(lx + 34 * k) + " " + n(ly + 32 * k) + 'Z" fill="#c5252c"/>' + '<ellipse cx="' + n(lx) + '" cy="' + n(ly + 32 * k) + '" rx="' + n(34 * k) + '" ry="' + n(5 * k) + '" fill="#fff3c9"/>' + dot(lx, ly + 36 * k, 80 * k, "url(#warm)"); }
      const k = Math.min(1.5, F / 105), sy = fy + F * .45; 
      for (let i = 0; i < 4; i++) { const x = W * (.2 + i * .2); front += box(x - 5 * k, sy + 10 * k, 10 * k, H, "url(#chrome)") + box(x - 33 * k, sy + 3 * k, 66 * k, 12 * k, "url(#chrome)", 'rx="5"') + box(x - 35 * k, sy - 8 * k, 70 * k, 15 * k, "#b51d25", 'rx="' + n(7 * k) + '"') + '<ellipse cx="' + n(x) + '" cy="' + n(sy - 7 * k) + '" rx="' + n(33 * k) + '" ry="' + n(5 * k) + '" fill="#e0474c"/>'; }
    }
    if (side > 70) { const k = side / 130, x = side * .45, red = (q, c) => box(q - 7 * k, cy - 34 * k, 14 * k, 34 * k, c, 'rx="4"') + '<path d="M' + n(q - 5 * k) + " " + n(cy - 34 * k) + "L" + n(q) + " " + n(cy - 50 * k) + "L" + n(q + 5 * k) + " " + n(cy - 34 * k) + 'Z" fill="' + c + '"/>'; front += red(x - 10 * k, "#c5252c") + red(x + 10 * k, "#e3a91c") + red(W - x, "#c5252c"); }
    return [back, front];
  },
  garden({ W, H, fy, F, ty, tx, tw, cy, side, phone, cols }) {
    const r = dice(5), high = Math.max(ty, 60); let back = "", ink = inks(), stems = [];
    const blur = inks(); for (let i = 0; i < 70; i++) blur.add(pick(r, ["#b9cf9a", "#a6c184", "#cddcae"]), leaf(r() * W, high * (.35 + r() * .7), r() * 6.3, 60, 22)); back += '<g opacity=".6">' + blur.fills() + "</g>";
    const pane = W / Math.max(2, Math.round(W / 200)); for (let x = 0; x <= W + 1; x += pane) back += box(x - 3, 0, 6, high, "#fbfaf4") + box(x + 3, 0, 1.5, high, "#8d9a77", 'opacity=".5"'); if (!phone) for (let y = high * .5; y < high + 1; y += high * .5) back += box(0, y - 3, W, 6, "#fbfaf4") + box(0, y + 3, W, 1.5, "#8d9a77", 'opacity=".5"');
    let pots = ""; if (!phone) for (const x of [.36, .5, .64]) { const px = W * x, py = high * (x === .5 ? .4 : .3) + 12, k = Math.min(1, high / 240) * .5 + .5; back += line("M" + n(px) + " 0L" + n(px - 19 * k) + " " + n(py) + "M" + n(px) + " 0L" + n(px + 19 * k) + " " + n(py), "#7a6a4a", 1.4); pots += pot(px, py + 28 * k, 44 * k, 28 * k); for (let i = 0; i < 6; i++) vine(px + (i - 2.5) * 8 * k, py - 2, high * (.16 + r() * .3), r, ink, stems); }
    let front = line(stems.join(""), "#55702f", 1.4) + ink.fills() + pots; ink = inks(); stems = [];
    for (let x = tx + 6; x < tx + tw; x += 13) ink.add(pick(r, ["#4d7a34", "#6b9a44", "#3b6429"]), leaf(x, ty + 4, -Math.PI / 2 + (r() - .5) * 2.2, 15 + r() * 9, 6));
    if (!phone) for (const x of [tx + 5, tx + tw - 5]) for (let i = 0; i < 2; i++) vine(x + i * 5 - 2, ty, (fy - ty) * (.3 + r() * .4), r, ink, stems);
    if (side > 70) { shrub(side * .42, cy - side * .2, side * .5, r, ink, stems); shrub(W - side * .42, fy + F * .1, side * .95, r, ink, stems); }
    front += line(stems.join(""), "#55702f", 1.6) + ink.fills(); if (side > 70) front += pot(side * .42, cy, side * .3, side * .22, "#e8dfcc", "#f6f0e2") + pot(W - side * .42, fy + F * .52, side * .55, side * .42);
    else if (!phone) { ink = inks(); stems = []; shrub(W - 62, H - 66, 100, r, ink, stems); front += line(stems.join(""), "#55702f", 1.6) + ink.fills() + pot(W - 62, H - 8, 78, 62); }
    return [back, front];
  },
};

// A closed fridge is two doors and one extra, such as a wreath or a water dispenser. The styles place them.
export const doors = () => ["t", "b", "x"].map((className) => el("i", { className }));

// Works out where everything stands. The number of columns is whichever makes the fridges biggest.
function plan(W, H, bays, mini) {
  const phone = !mini && W < 640, post = phone ? 10 : 14, cap = phone ? 38 : Math.min(64, Math.max(44, H * 0.065));
  const margin = phone ? 18 : W > 850 ? W * 0.1 : 10;
  const height = (cols) => {
    const rows = Math.ceil(bays / cols);
    const room = phone ? H - 158 - rows * (2 * post + cap) : H * 0.57 - (rows - 1) * (2 * post + cap);
    return Math.min(room / rows, (W - 2 * margin - (cols + 1) * post) / cols / 0.47);
  };
  let cols = 1;
  for (let more = 2; more <= bays; more++) if (height(more) > height(cols)) cols = more;
  const fh = height(cols), fw = fh * 0.47, tw = cols * fw + (cols + 1) * post, tx = (W - tw) / 2, th = Math.ceil(bays / cols) * (cap + fh + 2 * post);
  const F = phone ? Math.max(24, H - 66 - th) : Math.max(H * 0.15, (H - th) * 0.36), fy = H - F;
  return { W, H, phone, cols, post, cap, fh, fw, tw, tx, th, F, fy, ty: fy - th, side: tx, cy: fy - th * 0.37 - 11 };
}

// `bays` are the spaces in the wall of fridges: [name, ...what stands there]. `mini` is for the small pictures in the picker.
export function scene(look, style, W, H, bays, mini = false) {
  const p = plan(W, H, bays.length, mini), [back, front] = (DRAW[look] ?? (() => ["", ""]))(p);
  const art = (inner) => `<svg class="decor" viewBox="0 0 ${W} ${H}" aria-hidden="true">${inner}</svg>`;
  const k = el("div", { className: "k" });
  Object.assign(k.dataset, { look, fridge: style });
  for (const [name, v] of Object.entries({ tx: p.tx, tw: p.tw, th: p.th, fh: p.fh, fw: p.fw, post: p.post, cap: p.cap, floor: p.F })) k.style.setProperty(`--${name}`, `${v.toFixed(2)}px`);
  k.style.setProperty("--cols", p.cols);

  const cupboards = '<i class="kup"></i><i class="ksplash"></i><i class="ktop"></i><i class="kbase"></i>';
  const sides = p.side > 24 && !p.phone && (look !== "xmas" || p.side <= 70); // the fireplace needs that wall at Christmas
  k.innerHTML = `${art(back)}<div class="kwash"></div><div class="kfloor"><i></i></div>${sides ? `<div class="kside l">${cupboards}</div><div class="kside r">${cupboards}</div>` : ""}`;
  k.append(el("div", { className: "ktower" }, ...bays.map(([name, ...inside]) => el("div", {},
    el("div", { className: "kcap" }, el("b", { textContent: name, style: `--long: ${name.length || 1}` })), el("div", { className: "kniche" }, ...inside)))));
  if (["marble", "night", "diner"].includes(look) && !mini) {
    // Polished floors reflect the fridges.
    const mirror = el("div", { className: "kmirror", inert: true, ariaHidden: "true" }, ...[...k.querySelectorAll(".kside, .ktower")].map((part) => part.cloneNode(true)));
    k.querySelector(".kfloor").after(mirror);
  }
  k.insertAdjacentHTML("beforeend", art(front));
  return k;
}
