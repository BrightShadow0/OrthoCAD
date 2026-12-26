// The sheet: an A3 landscape page, the three views in first angle, the scale
// and any dimension that has been pinned to it. Everything here is drawn in
// millimetres, so the numbers on the page are the numbers on the part.

export const SHEET = { w: 420, h: 297 };
const FRAME = { x: 20, y: 10, w: 390, h: 277 };   // 20 mm on the binding edge
const GAP_X = 32, GAP_Y = 30;                      // room for the view labels
const DIM_OFFSET = 9;                              // dimension line, off the part

const SCALES = [1, 1.5, 2, 2.5, 3];

// The largest scale on the drawing set that still fits this sheet.
export function fitScale(model, wanted) {
  const order = SCALES.filter((k) => k <= wanted + 1e-9).sort((a, b) => b - a);
  for (const k of order) {
    const gW = (model.L + model.W) * k + GAP_X;
    const gH = (model.Ht + model.W) * k + GAP_Y;
    if (gW <= FRAME.w - 20 && gH <= FRAME.h - 20) return { k, clamped: k !== wanted };
  }
  return { k: 1, clamped: wanted !== 1 };
}

const mm = (n) => Math.round(n * 1000) / 1000;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Where each view sits on the sheet. The front view is the anchor: the top view
// goes below it and the left hand side view goes to its right, which is what
// first angle asks for.
export function layoutSheet(model, scale = 1) {
  const k = scale;
  const L = model.L * k, W = model.W * k, Ht = model.Ht * k;
  const groupW = L + GAP_X + W;
  const groupH = Ht + GAP_Y + W;
  const area = {
    x: FRAME.x + 10,
    y: FRAME.y + 10,
    w: FRAME.w - 20,
    h: FRAME.h - 24,
  };
  const ox = area.x + Math.max(0, (area.w - groupW) / 2);
  const oy = area.y + Math.max(0, (area.h - groupH) / 2);
  const views = [
    { id: 'fv', label: model.views.fv.label, x: ox, y: oy, w: L, h: Ht },
    { id: 'lhs', label: model.views.lhs.label, x: ox + L + GAP_X, y: oy, w: W, h: Ht },
    { id: 'tv', label: model.views.tv.label, x: ox, y: oy + Ht + GAP_Y, w: L, h: W },
  ];
  return {
    k,
    frame: FRAME,
    views,
    byId: Object.fromEntries(views.map((v) => [v.id, v])),
  };
}

// One dimension: two extension lines, a line between them, an arrow at each end
// and the figure written on the line. It goes on the outside of the view, so it
// never runs through the part.
function dimensionSvg(a, b, value, opts = {}) {
  const horizontal = Math.abs(a[0] - b[0]) >= Math.abs(a[1] - b[1]);
  const over = opts.over ?? 2.5;
  const text = opts.text ?? fmt(value);
  const cls = opts.pending ? 'dim pending' : 'dim';
  const vw = opts.viewW ?? 0, vh = opts.viewH ?? 0;
  const out = [];

  if (horizontal) {
    const dir = Math.sign(b[0] - a[0]) || 1;
    const below = vh ? (a[1] + b[1]) / 2 > vh / 2 : true;
    const y = below ? Math.max(a[1], b[1]) + DIM_OFFSET : Math.min(a[1], b[1]) - DIM_OFFSET;
    const reach = below ? y + over : y - over;
    out.push(`<line class="dim-ext" x1="${mm(a[0])}" y1="${mm(a[1])}" x2="${mm(a[0])}" y2="${mm(reach)}"/>`);
    out.push(`<line class="dim-ext" x1="${mm(b[0])}" y1="${mm(b[1])}" x2="${mm(b[0])}" y2="${mm(reach)}"/>`);
    out.push(`<line class="${cls}" x1="${mm(a[0])}" y1="${mm(y)}" x2="${mm(b[0])}" y2="${mm(y)}"/>`);
    out.push(arrow(a[0], y, dir > 0 ? 180 : 0));
    out.push(arrow(b[0], y, dir > 0 ? 0 : 180));
    out.push(label((a[0] + b[0]) / 2, y, text));
  } else {
    const dir = Math.sign(b[1] - a[1]) || 1;
    const right = vw ? (a[0] + b[0]) / 2 > vw / 2 : true;
    const x = right ? Math.max(a[0], b[0]) + DIM_OFFSET : Math.min(a[0], b[0]) - DIM_OFFSET;
    const reach = right ? x + over : x - over;
    out.push(`<line class="dim-ext" x1="${mm(a[0])}" y1="${mm(a[1])}" x2="${mm(reach)}" y2="${mm(a[1])}"/>`);
    out.push(`<line class="dim-ext" x1="${mm(b[0])}" y1="${mm(b[1])}" x2="${mm(reach)}" y2="${mm(b[1])}"/>`);
    out.push(`<line class="${cls}" x1="${mm(x)}" y1="${mm(a[1])}" x2="${mm(x)}" y2="${mm(b[1])}"/>`);
    out.push(arrow(x, a[1], dir > 0 ? 270 : 90));
    out.push(arrow(x, b[1], dir > 0 ? 90 : 270));
    const cx = x, cy = (a[1] + b[1]) / 2;
    out.push(`<g transform="rotate(-90 ${mm(cx)} ${mm(cy)})">${label(cx, cy, text)}</g>`);
  }
  return out.join('');
}

function arrow(x, y, deg) {
  return `<path class="dim-arrow" d="M0,0 L3,1.1 L3,-1.1 Z" transform="translate(${mm(x)} ${mm(y)}) rotate(${deg})"/>`;
}

function label(cx, cy, text) {
  const w = text.length * 1.75 + 2.4;
  return `<g class="dim-text"><rect x="${mm(cx - w / 2)}" y="${mm(cy - 2.1)}" width="${mm(w)}" height="4.2"/>` +
    `<text x="${mm(cx)}" y="${mm(cy + 1.1)}" text-anchor="middle">${esc(text)}</text></g>`;
}

export function fmt(n) {
  const v = Math.round(n * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

// The header block is optional and every field in it is optional too. Only the
// fields switched on and carrying a value are drawn, so nothing leaves a gap.
const HB = { w: 165, rowH: 9, labelW: 34 };

function headerSvg(header) {
  if (!header || !header.on) return '';
  const rows = (header.fields || []).filter((f) => f.on && String(f.value ?? '').trim() !== '');
  if (!rows.length) return '';
  const x = FRAME.x + FRAME.w - HB.w - 3;
  const bottom = FRAME.y + FRAME.h - 9;
  const y0 = bottom - rows.length * HB.rowH;
  const out = [`<rect class="hb-box" x="${mm(x)}" y="${mm(y0)}" width="${mm(HB.w)}" height="${mm(rows.length * HB.rowH)}"/>`];
  rows.forEach((f, i) => {
    const y = y0 + i * HB.rowH;
    if (i > 0) out.push(`<line class="hb-rule" x1="${mm(x)}" y1="${mm(y)}" x2="${mm(x + HB.w)}" y2="${mm(y)}"/>`);
    out.push(`<line class="hb-rule" x1="${mm(x + HB.labelW)}" y1="${mm(y)}" x2="${mm(x + HB.labelW)}" y2="${mm(y + HB.rowH)}"/>`);
    out.push(`<text class="hb-label" x="${mm(x + 3)}" y="${mm(y + HB.rowH / 2 + 1.1)}">${esc(f.label)}</text>`);
    const value = String(f.value);
    // A long value is squeezed to the cell rather than cut off.
    const room = HB.w - HB.labelW - 8;
    const wide = value.length * 1.9 > room;
    const fit = wide ? ` textLength="${mm(room)}" lengthAdjust="spacingAndGlyphs"` : '';
    out.push(`<text class="hb-value" x="${mm(x + HB.labelW + 4)}" y="${mm(y + HB.rowH / 2 + 1.3)}"${fit}>${esc(value)}</text>`);
  });
  return out.join('');
}

// The scale is a property of the drawing, so it is on the sheet either way.
function scaleSvg(scale) {
  return `<text class="foot-scale" x="${mm(FRAME.x + FRAME.w - 3)}" y="${mm(FRAME.y + FRAME.h - 4)}" text-anchor="end">SCALE ${esc(scale)}</text>`;
}

// Everything the sheet needs to be drawn, as one SVG string.
export function renderSheet(model, state) {
  const layout = layoutSheet(model, state.scale || 1);
  const k = layout.k;
  const out = [];

  out.push(`<rect class="paper" x="0" y="0" width="${SHEET.w}" height="${SHEET.h}"/>`);
  out.push(`<rect class="frame" x="${FRAME.x}" y="${FRAME.y}" width="${FRAME.w}" height="${FRAME.h}"/>`);

  for (const v of layout.views) {
    const data = model.views[v.id];
    const g = [`<g class="view" transform="translate(${mm(v.x)} ${mm(v.y)})" data-view="${v.id}">`];
    for (const s of data.segs) {
      g.push(`<line class="${s.kind}" x1="${mm(s.a[0] * k)}" y1="${mm(s.a[1] * k)}" x2="${mm(s.b[0] * k)}" y2="${mm(s.b[1] * k)}"/>`);
    }
    for (const c of data.centres) {
      g.push(`<line class="centre" x1="${mm(c[0][0] * k)}" y1="${mm(c[0][1] * k)}" x2="${mm(c[1][0] * k)}" y2="${mm(c[1][1] * k)}"/>`);
    }
    for (const c of data.circles) {
      g.push(`<circle class="${c.kind}" cx="${mm(c.c[0] * k)}" cy="${mm(c.c[1] * k)}" r="${mm(c.r * k)}"/>`);
    }
    g.push(`<text class="view-label" x="${mm(v.w / 2)}" y="${mm(v.h + 16)}" text-anchor="middle">${esc(v.label)}</text>`);
    g.push('</g>');
    out.push(g.join(''));
  }

  // Dimensions that were pinned, and the one still being placed.
  for (const d of state.pinned || []) {
    const v = layout.byId[d.viewId];
    if (!v) continue;
    const a = [d.a[0] * k, d.a[1] * k], b = [d.b[0] * k, d.b[1] * k];
    const size = { viewW: v.w, viewH: v.h };
    out.push(`<g transform="translate(${mm(v.x)} ${mm(v.y)})">${dimensionSvg(a, b, d.value, size)}</g>`);
  }
  if (state.pending) {
    const v = layout.byId[state.pending.viewId];
    if (v) {
      const a = [state.pending.a[0] * k, state.pending.a[1] * k];
      const b = [state.pending.b[0] * k, state.pending.b[1] * k];
      const size = { pending: true, viewW: v.w, viewH: v.h };
      out.push(`<g transform="translate(${mm(v.x)} ${mm(v.y)})">${dimensionSvg(a, b, state.pending.value, size)}</g>`);
    }
  }

  // The length under the pointer, written next to the line it belongs to.
  if (state.hover) {
    const v = layout.byId[state.hover.viewId];
    if (v) {
      const hx = v.x + state.hover.at[0] * k;
      const hy = v.y + state.hover.at[1] * k;
      const w = state.hover.text.length * 1.9 + 3;
      out.push(`<g class="hover-read"><rect x="${mm(hx - w / 2)}" y="${mm(hy - 7.2)}" width="${mm(w)}" height="5"/>` +
        `<text x="${mm(hx)}" y="${mm(hy - 3.3)}" text-anchor="middle">${esc(state.hover.text)}</text></g>`);
    }
  }

  // Marks for the points already picked.
  for (const m of state.marks || []) {
    const v = layout.byId[m.viewId];
    if (!v) continue;
    out.push(`<rect class="mark" x="${mm(v.x + m.at[0] * k - 1.1)}" y="${mm(v.y + m.at[1] * k - 1.1)}" width="2.2" height="2.2"/>`);
  }

  out.push(headerSvg(state.header));
  out.push(scaleSvg(state.scaleText || `${k}:1`));
  out.push(`<text class="stamp" x="${FRAME.x + 3}" y="${FRAME.y + FRAME.h - 4}">orthocad</text>`);

  const style = `
    .paper{fill:#f7f3e9}
    .frame{fill:none;stroke:#23211c;stroke-width:.7}
    .visible{stroke:#1b1a17;stroke-width:.55;stroke-linecap:round;fill:none}
    .hidden{stroke:#1b1a17;stroke-width:.35;stroke-dasharray:3 1.6;fill:none}
    .centre{stroke:#1b1a17;stroke-width:.25;stroke-dasharray:7 1.4 1.4 1.4;fill:none}
    .view-label{font:500 3.2px "Helvetica Neue",Arial,sans-serif;fill:#23211c;letter-spacing:.35px}
    .foot-scale{font:400 3.4px "SFMono-Regular",Menlo,Consolas,monospace;fill:#23211c}
    .hb-box{fill:none;stroke:#23211c;stroke-width:.55}
    .hb-rule{stroke:#23211c;stroke-width:.3}
    .hb-label{font:400 2.4px "Helvetica Neue",Arial,sans-serif;fill:#6b655a;letter-spacing:.25px}
    .hb-value{font:400 3.2px "Helvetica Neue",Arial,sans-serif;fill:#23211c}
    .dim{stroke:#8a3f28;stroke-width:.3;fill:none}
    .dim.pending{stroke-dasharray:2 1.2}
    .dim-ext{stroke:#8a3f28;stroke-width:.22;fill:none}
    .dim-arrow{fill:#8a3f28;stroke:none}
    .dim-text rect{fill:#f7f3e9;stroke:none}
    .dim-text text{font:400 2.8px "SFMono-Regular",Menlo,Consolas,monospace;fill:#8a3f28}
    .hover-read rect{fill:#23211c;stroke:none}
    .hover-read text{font:400 2.8px "SFMono-Regular",Menlo,Consolas,monospace;fill:#f7f3e9}
    .mark{fill:#8a3f28;stroke:none}
    .stamp{font:400 2.4px "SFMono-Regular",Menlo,Consolas,monospace;fill:#b0a99a;letter-spacing:.4px}
  `;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET.w} ${SHEET.h}" ` +
    `preserveAspectRatio="xMidYMid meet" class="sheet-svg" data-k="${k}"><style>${style}</style>${out.join('')}</svg>`;

  return { svg, layout };
}
