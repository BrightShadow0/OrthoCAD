// The sheet: an A3 landscape page, the three views in first angle, the header
// block and any dimension that has been pinned to it. Everything here is drawn
// in millimetres, so the numbers on the page are the numbers on the part.

export const SHEET = { w: 420, h: 297 };
const FRAME = { x: 20, y: 10, w: 390, h: 277 };   // 20 mm on the binding edge
const TB = { w: 180, h: 48 };                      // header block, bottom right
const GAP_X = 32, GAP_Y = 30;                      // room for the view labels
const DIM_OFFSET = 9;                              // dimension line, off the part

const SCALES = [1, 1.5, 2, 2.5, 3];

// The largest scale on the drawing set that still fits this sheet: the views
// have to clear the header block, so a wide group needs more height than a
// narrow one.
export function fitScale(model, wanted) {
  const order = SCALES.filter((k) => k <= wanted + 1e-9).sort((a, b) => b - a);
  for (const k of order) {
    const gW = (model.L + model.W) * k + GAP_X;
    const gH = (model.Ht + model.W) * k + GAP_Y;
    const wide = FRAME.w - 20 - TB.w - 10;
    const clearOfHeader = gW <= wide || gH <= FRAME.h - 20 - TB.h - 10;
    if (gW <= FRAME.w - 20 && gH <= FRAME.h - 20 && clearOfHeader) return { k, clamped: k !== wanted };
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
    h: FRAME.h - TB.h - 20,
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
    titleBlock: { x: FRAME.x + FRAME.w - TB.w, y: FRAME.y + FRAME.h - TB.h, w: TB.w, h: TB.h },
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

// The header block: the same fields a lab sheet carries.
function titleBlockSvg(tb, header) {
  const rows = [
    [['NAME', header.name, 120], ['ROLL NO', header.roll, 60]],
    [['DIVISION', header.division, 60], ['DATE', header.date, 60], ['SCALE', header.scale, 60]],
    [['EXPERIMENT NO', header.experiment, 60], ['SUBJECT', header.subject, 120]],
    [['TITLE', header.title, 180]],
  ];
  const rowH = tb.h / rows.length;
  const out = [`<rect class="tb-box" x="${mm(tb.x)}" y="${mm(tb.y)}" width="${mm(tb.w)}" height="${mm(tb.h)}"/>`];
  rows.forEach((row, ri) => {
    const y = tb.y + ri * rowH;
    if (ri > 0) out.push(`<line class="tb-rule" x1="${mm(tb.x)}" y1="${mm(y)}" x2="${mm(tb.x + tb.w)}" y2="${mm(y)}"/>`);
    let x = tb.x;
    row.forEach(([name, value, w]) => {
      if (x > tb.x) out.push(`<line class="tb-rule" x1="${mm(x)}" y1="${mm(y)}" x2="${mm(x)}" y2="${mm(y + rowH)}"/>`);
      out.push(`<text class="tb-label" x="${mm(x + 3)}" y="${mm(y + 4.4)}">${esc(name)}</text>`);
      out.push(`<text class="tb-value" x="${mm(x + 3)}" y="${mm(y + rowH - 2.6)}">${esc(value)}</text>`);
      x += w;
    });
  });
  return out.join('');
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

  out.push(titleBlockSvg(layout.titleBlock, state.header));
  out.push(`<text class="stamp" x="${FRAME.x + 3}" y="${FRAME.y + FRAME.h - 3}">orthocad</text>`);

  const style = `
    .paper{fill:#f7f3e9}
    .frame{fill:none;stroke:#23211c;stroke-width:.7}
    .visible{stroke:#1b1a17;stroke-width:.55;stroke-linecap:round;fill:none}
    .hidden{stroke:#1b1a17;stroke-width:.35;stroke-dasharray:3 1.6;fill:none}
    .centre{stroke:#1b1a17;stroke-width:.25;stroke-dasharray:7 1.4 1.4 1.4;fill:none}
    .view-label{font:500 3.2px "Helvetica Neue",Arial,sans-serif;fill:#23211c;letter-spacing:.35px}
    .tb-box{fill:none;stroke:#23211c;stroke-width:.55}
    .tb-rule{stroke:#23211c;stroke-width:.3}
    .tb-label{font:400 2.2px "Helvetica Neue",Arial,sans-serif;fill:#6b655a;letter-spacing:.25px}
    .tb-value{font:400 3.2px "Helvetica Neue",Arial,sans-serif;fill:#23211c}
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
