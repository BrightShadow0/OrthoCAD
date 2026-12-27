// The landing figure: the solid in isometric, turning, then coming apart into
// the three views the sheet draws and back again. Every line comes from the
// same model the sheet is built from, so the figure cannot drift from the
// drawing. Lines are drawn, not shaded: ink on paper, the same weights the
// sheet uses.

import { buildModel } from './model.js';

const NS = 'http://www.w3.org/2000/svg';
const host = document.getElementById('figure');
const model = buildModel({});
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The three views sit in the first-angle arrangement the sheet uses: front
// view, top view below it, left hand side view to its right.
const GAP = 16;
const L = model.L, W = model.W, Ht = model.Ht;
const origin = {
  fv: [0, 0],
  tv: [0, Ht + GAP],
  lhs: [L + GAP, 0],
};

// One stroke for every line the three views draw: the 3D points it runs
// between, and where it ends up on the sheet. Circles become polylines so they
// can travel like everything else.
const strokes = [];
for (const id of ['fv', 'tv', 'lhs']) {
  const view = model.views[id];
  const [ox, oy] = origin[id];
  for (const s of view.segs) {
    strokes.push({
      view: id,
      hidden: s.kind === 'hidden',
      pts3: [s.p3, s.q3],
      target: [[ox + s.a[0], oy + s.a[1]], [ox + s.b[0], oy + s.b[1]]],
    });
  }
  for (const c of view.circles) {
    const steps = 64;
    const pts3 = [];
    const target = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      pts3.push([
        c.p3[0] + c.r * Math.cos(a),
        c.p3[1] + c.r * Math.sin(a),
        c.p3[2],
      ]);
      target.push([ox + c.c[0] + c.r * Math.cos(a), oy + c.c[1] + c.r * Math.sin(a)]);
    }
    strokes.push({ view: id, pts3, target, circle: true, hidden: c.kind === 'hidden' });
  }
}

// Isometric projection, turned about the vertical axis. The solid is centred
// on its own middle so it turns in place.
const cx = L / 2, cy = Ht / 2, cz = W / 2;
const COS30 = Math.cos(Math.PI / 6), SIN30 = Math.sin(Math.PI / 6);

function iso(p, turn) {
  const x = p[0] - cx, y = p[1] - cy, z = p[2] - cz;
  const xr = x * Math.cos(turn) + z * Math.sin(turn);
  const zr = -x * Math.sin(turn) + z * Math.cos(turn);
  return [(xr - zr) * COS30, (xr + zr) * SIN30 - y];
}

// Everything the figure can draw, so the view box holds still while the pieces
// move.
const bounds = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
function grow(x, y) {
  bounds.x0 = Math.min(bounds.x0, x); bounds.y0 = Math.min(bounds.y0, y);
  bounds.x1 = Math.max(bounds.x1, x); bounds.y1 = Math.max(bounds.y1, y);
}
for (const s of strokes) {
  for (let i = 0; i < s.pts3.length; i++) {
    grow(s.target[i][0], s.target[i][1]);
    for (let t = 0; t <= 8; t++) {
      const p = iso(s.pts3[i], (t / 8) * Math.PI * 2);
      grow(p[0], p[1]);
    }
  }
}

const PAD = 26;
const svg = document.createElementNS(NS, 'svg');
svg.setAttribute('viewBox', `${bounds.x0 - PAD} ${bounds.y0 - PAD} ${bounds.x1 - bounds.x0 + PAD * 2} ${bounds.y1 - bounds.y0 + PAD * 2}`);
svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
svg.setAttribute('class', 'hero-svg');
host.appendChild(svg);

const art = document.createElementNS(NS, 'g');
art.setAttribute('id', 'hero-art');
svg.appendChild(art);

const lines = strokes.map((s) => {
  const el = document.createElementNS(NS, 'polyline');
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  el.setAttribute('class', `hero-line${s.circle ? ' hero-hole' : ''}${s.hidden ? ' hero-hidden' : ''}`);
  art.appendChild(el);
  return el;
});

// The three labels, in the same words the sheet uses, drawn in as the views settle.
const labels = ['fv', 'tv', 'lhs'].map((id) => {
  const view = model.views[id];
  const [ox, oy] = origin[id];
  const el = document.createElementNS(NS, 'text');
  el.setAttribute('x', String(ox + view.width / 2));
  el.setAttribute('y', String(oy + view.height + 9));
  el.setAttribute('text-anchor', 'middle');
  el.setAttribute('class', 'hero-label');
  el.textContent = view.label;
  art.appendChild(el);
  return el;
});

// The hairline lens. The pointer over the drawing lights a glass that carries
// the same strokes, enlarged, so a line reads at any point of the cycle. It
// copies the art group live, so it tracks the drawing as it moves; it stays
// out of the way while the pieces are in flight.
const LENS_R = 18;
const LENS_K = 3.4;

const defs = document.createElementNS(NS, 'defs');
const clip = document.createElementNS(NS, 'clipPath');
clip.setAttribute('id', 'hero-lens-clip');
clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
const clipCircle = document.createElementNS(NS, 'circle');
clipCircle.setAttribute('cx', '0');
clipCircle.setAttribute('cy', '0');
clipCircle.setAttribute('r', String(LENS_R));
clip.appendChild(clipCircle);
defs.appendChild(clip);
svg.appendChild(defs);

// The clip is drawn in the drawing's own coordinates, at the pointer, so it
// cannot drift: the circle sits where the glass sits.
const glassG = document.createElementNS(NS, 'g');
glassG.setAttribute('class', 'hero-lens');
glassG.style.opacity = '0';
const glass = document.createElementNS(NS, 'circle');
glass.setAttribute('r', String(LENS_R));
glass.setAttribute('class', 'hero-lens-glass');
glass.setAttribute('fill', '#0c0b0a');
glassG.appendChild(glass);
svg.appendChild(glassG);

// The magnified copy sits in its own little viewport, so the crop circle is
// unambiguous: the viewport is 36 units square, centred on the pointer, and
// the art inside it is the live drawing enlarged about that same point.
const lensView = document.createElementNS(NS, 'svg');
lensView.setAttribute('class', 'hero-lens-view');
lensView.setAttribute('overflow', 'hidden');
lensView.setAttribute('width', String(LENS_R * 2));
lensView.setAttribute('height', String(LENS_R * 2));
lensView.setAttribute('viewBox', `${-LENS_R} ${-LENS_R} ${LENS_R * 2} ${LENS_R * 2}`);
const viewDefs = document.createElementNS(NS, 'defs');
const viewClip = document.createElementNS(NS, 'clipPath');
viewClip.setAttribute('id', 'hero-lens-clip2');
viewClip.setAttribute('clipPathUnits', 'userSpaceOnUse');
const viewCircle = document.createElementNS(NS, 'circle');
viewCircle.setAttribute('r', String(LENS_R));
viewClip.appendChild(viewCircle);
viewDefs.appendChild(viewClip);
lensView.appendChild(viewDefs);
const inside = document.createElementNS(NS, 'g');
inside.setAttribute('clip-path', 'url(#hero-lens-clip2)');
const copy = document.createElementNS(NS, 'use');
copy.setAttribute('href', '#hero-art');
inside.appendChild(copy);
lensView.appendChild(inside);
svg.appendChild(lensView);

// Two rim arcs and one inner highlight: brighter on the upper left, dimmer
// on the lower right, so the disc reads as glass and not as a ring drawn on
// the drawing.
const R = LENS_R;
const topG = document.createElementNS(NS, 'g');
topG.setAttribute('class', 'hero-lens');
topG.style.opacity = '0';
const rimA = document.createElementNS(NS, 'path');
rimA.setAttribute('d', `M ${R} 0 A ${R} ${R} 0 0 0 ${-R} 0`);
rimA.setAttribute('class', 'hero-lens-rim-a');
const rimB = document.createElementNS(NS, 'path');
rimB.setAttribute('d', `M ${-R} 0 A ${R} ${R} 0 0 0 ${R} 0`);
rimB.setAttribute('class', 'hero-lens-rim-b');
const hi = document.createElementNS(NS, 'path');
hi.setAttribute('d', `M 0 ${-(R - 2.5)} A ${R - 2.5} ${R - 2.5} 0 0 0 ${-(R - 2.5)} 0`);
hi.setAttribute('class', 'hero-lens-hi');
const pip = document.createElementNS(NS, 'circle');
pip.setAttribute('r', '0.8');
pip.setAttribute('class', 'hero-lens-pip');
topG.append(hi, rimB, rimA, pip);
svg.appendChild(topG);

let hover = null;
let anchor = null;
let glassOn = 0;
svg.addEventListener('pointermove', (e) => {
  const m = svg.getScreenCTM();
  if (!m) return;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const p = pt.matrixTransform(m.inverse());
  hover = [p.x, p.y];
});
svg.addEventListener('pointerleave', () => { hover = null; });

// One cycle: turn, come apart, hold as the views, come back together.
const TURN = 3200, SPLIT = 2800, HOLD = 3000, BACK = 1800;
const CYCLE = TURN + SPLIT + HOLD + BACK;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// The three views leave in order and land in clear space: the front view
// first, the left hand side view next, the top view last, dropping into the
// gap below the front view. Each group bows away from the others on its way,
// so no two groups cross at any frame.
const SPAN = { fv: [0, 0.62], lhs: [0.06, 0.78], tv: [0, 1] };
const BOW = { fv: [0, 0], lhs: [9, 0], tv: [0, 0] };
// The top view cannot fly straight from the solid to its slot: the slot sits
// below the front view, and a straight line runs through it. So it swings out
// to the right of the front view, drops below it, then slides left into place.
const TV_CLEAR = L + 6;

function frame(now) {
  const t = now % CYCLE;
  const turn = reduce ? 0.6 : (Math.min(t, TURN) / TURN) * Math.PI * 1.35 + (t > TURN ? Math.PI * 1.35 : 0);
  let apart = 0;
  if (t >= TURN && t < TURN + SPLIT) apart = ease((t - TURN) / SPLIT);
  else if (t >= TURN + SPLIT && t < TURN + SPLIT + HOLD) apart = 1;
  else if (t >= TURN + SPLIT + HOLD) apart = 1 - ease((t - TURN - SPLIT - HOLD) / BACK);

  strokes.forEach((s, i) => {
    const [a0, a1] = SPAN[s.view];
    const a = Math.max(0, Math.min(1, (apart - a0) / (a1 - a0)));
    const bow = BOW[s.view];
    const bulge = a * (1 - a) * 4;
    const pts = [];
    for (let k = 0; k < s.pts3.length; k++) {
      const p = iso(s.pts3[k], turn);
      const q = s.target[k];
      let x, y;
      if (s.view === 'tv') {
        // It clears the front view's column first, swinging out to the right
        // and down into its own row, and waits there while the front view and
        // the left hand side view take their places. Then it slides left into
        // the gap below the front view, along its own row, where nothing can
        // be in its way.
        const u = ease(Math.min(1, a / 0.5));
        const v = ease(Math.max(0, (a - 0.62) / 0.38));
        const stageX = TV_CLEAR + q[0];
        const sx = p[0] + (stageX - p[0]) * u;
        x = sx + (q[0] - sx) * v;
        y = p[1] + (q[1] - p[1]) * u;
      } else {
        x = p[0] + (q[0] - p[0]) * a + bow[0] * bulge;
        y = p[1] + (q[1] - p[1]) * a + bow[1] * bulge;
      }
      pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
    }
    lines[i].setAttribute('points', pts.join(' '));
    const base = s.hidden ? 0.34 : 0.92;
    lines[i].style.opacity = String(base - 0.06 * a);
  });
  labels.forEach((el) => { el.style.opacity = String(Math.max(0, (apart - 0.55) / 0.45) * 0.85); });

  const flying = (t >= TURN && t < TURN + SPLIT) || t >= TURN + SPLIT + HOLD;
  const want = hover && !flying ? 1 : 0;
  glassOn += (want - glassOn) * 0.16;
  if (glassOn < 0.01) glassOn = want ? 0.01 : 0;
  glassG.style.opacity = String(glassOn);
  topG.style.opacity = String(glassOn);
  // Anchor the lens on the point under the pointer: the pointer point maps to
  // the centre of the disc, and the strokes move with the glass. While the
  // views are in flight the drawing re-lays out, so the anchor is frozen at
  // the last settled position and re-acquired once the views settle.
  if (hover && !flying) anchor = hover;
  if (anchor) {
    const [px, py] = anchor;
    glassG.setAttribute('transform', `translate(${px.toFixed(2)} ${py.toFixed(2)})`);
    topG.setAttribute('transform', `translate(${px.toFixed(2)} ${py.toFixed(2)})`);
    lensView.setAttribute('x', (px - LENS_R).toFixed(2));
    lensView.setAttribute('y', (py - LENS_R).toFixed(2));
    copy.setAttribute('transform', `scale(${LENS_K}) translate(${(-px).toFixed(2)} ${(-py).toFixed(2)})`);
  }
  if (!reduce) requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
