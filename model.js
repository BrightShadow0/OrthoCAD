// OrthoCAD model: typed numbers become a solid, and the solid becomes three
// orthographic views in first angle. Every length is in millimetres.
// X runs along the base, Y is up, Z runs from the front face of the base
// (z = 0) to the back (z = base width).

export const DEFAULTS = {
  baseLength: 60,      // X, the long side of the base plate
  baseWidth: 40,       // Z, front to back
  baseThickness: 15,   // Y, base plate thickness
  uprightHeight: 55,   // Y, the upright above the base plate
  uprightThickness: 15,// Z, how deep the upright is, set flush with the back
  holeDia: 20,         // diameter of the hole through the upright
  holeFromTop: 20,     // the hole centre, measured down from the top of the upright
  notchWidth: 20,      // X, width of the notch in the front edge of the base
  notchDepth: 10,      // Z, how far the notch cuts into the front edge
};

const num = (v, fallback) => (Number.isFinite(+v) ? +v : fallback);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// One straight line in a view. a and b are the view's own 2D points in
// millimetres, p3 and q3 are the same two points in the solid, so any length
// can be read true even when the drawing only shows a projection of it.
function seg(a, b, kind, p3, q3) {
  return { a, b, kind, p3, q3 };
}

// A view is a width, a height, its lines and its circles. Points are measured
// from the view's own top left corner, with v running downward on the sheet.
function view(id, label, width, height) {
  return { id, label, width, height, segs: [], circles: [], centres: [] };
}

export function buildModel(input = {}) {
  const p = {};
  for (const key of Object.keys(DEFAULTS)) p[key] = num(input[key], DEFAULTS[key]);

  // Keep every number inside a shape the drawing can actually hold.
  p.baseLength = clamp(p.baseLength, 10, 300);
  p.baseWidth = clamp(p.baseWidth, 10, 300);
  p.baseThickness = clamp(p.baseThickness, 1, 200);
  p.uprightHeight = clamp(p.uprightHeight, 1, 300);
  p.uprightThickness = clamp(p.uprightThickness, 1, p.baseWidth);
  p.holeDia = clamp(p.holeDia, 0, Math.min(p.baseLength, p.uprightHeight));
  p.holeFromTop = clamp(p.holeFromTop, 0, p.uprightHeight);
  p.notchWidth = clamp(p.notchWidth, 0, p.baseLength);
  p.notchDepth = clamp(p.notchDepth, 0, p.baseWidth);

  const L = p.baseLength, W = p.baseWidth, T = p.baseThickness;
  const U = p.uprightThickness, H = p.uprightHeight;
  const Ht = T + H;                 // total height of the solid
  const holeY = Ht - p.holeFromTop; // hole centre, measured up from the base
  const r = p.holeDia / 2;
  const nx1 = (L - p.notchWidth) / 2;
  const nx2 = nx1 + p.notchWidth;
  const nd = p.notchDepth;

  const warnings = [];
  if (r > 0 && (holeY + r > Ht + 1e-6 || holeY - r < T - 1e-6)) {
    warnings.push('The hole does not fit inside the upright at these numbers.');
  }
  if (r > 0 && p.holeDia > L) warnings.push('The hole is wider than the upright.');
  if (nd >= W - U) warnings.push('The notch reaches the upright, so the base is cut in two.');

  // FRONT VIEW: u = x, v = height - y. Seen from the front, so the base plate
  // is at the bottom and the upright stands above it.
  const fv = view('fv', 'FRONT VIEW', L, Ht);
  const fvPoint = (x, y) => [x, Ht - y];
  fv.segs.push(seg(fvPoint(0, 0), fvPoint(L, 0), 'visible', [0, 0, 0], [L, 0, 0]));
  fv.segs.push(seg(fvPoint(0, 0), fvPoint(0, T), 'visible', [0, 0, 0], [0, T, 0]));
  fv.segs.push(seg(fvPoint(0, T), fvPoint(0, Ht), 'visible', [0, T, W - U], [0, Ht, W - U]));
  fv.segs.push(seg(fvPoint(L, 0), fvPoint(L, T), 'visible', [L, 0, 0], [L, T, 0]));
  fv.segs.push(seg(fvPoint(L, T), fvPoint(L, Ht), 'visible', [L, T, W - U], [L, Ht, W - U]));
  fv.segs.push(seg(fvPoint(0, Ht), fvPoint(L, Ht), 'visible', [0, Ht, W - U], [L, Ht, W - U]));
  // The edge where the top of the base meets the front face of the upright.
  fv.segs.push(seg(fvPoint(0, T), fvPoint(L, T), 'visible', [0, T, W - U], [L, T, W - U]));
  // The two ends of the notch, seen edge on at the front face.
  if (nd > 0 && p.notchWidth > 0) {
    if (nx1 > 0) fv.segs.push(seg(fvPoint(nx1, 0), fvPoint(nx1, T), 'visible', [nx1, 0, 0], [nx1, T, 0]));
    if (nx2 < L) fv.segs.push(seg(fvPoint(nx2, 0), fvPoint(nx2, T), 'visible', [nx2, 0, 0], [nx2, T, 0]));
  }
  if (r > 0) {
    fv.circles.push({ c: fvPoint(L / 2, holeY), r, kind: 'visible', p3: [L / 2, holeY, W - U], dia: p.holeDia });
    // Centre lines run a little past the hole, the way they are drawn by hand.
    const over = r + 4;
    fv.centres.push([fvPoint(L / 2, holeY - over), fvPoint(L / 2, holeY + over)]);
    fv.centres.push([fvPoint(L / 2 - over, holeY), fvPoint(L / 2 + over, holeY)]);
  }

  // TOP VIEW: u = x, v = base width - z. First angle puts the view from above
  // below the front view, with the front edge of the object at the bottom.
  const tv = view('tv', 'TOP VIEW', L, W);
  const tvPoint = (x, z) => [x, W - z];
  tv.segs.push(seg(tvPoint(0, W), tvPoint(L, W), 'visible', [0, Ht, W], [L, Ht, W]));
  // The front edge of the base stops at the notch and starts again after it:
  // the notch is open to the front, so no line runs across its mouth.
  if (nd > 0 && p.notchWidth > 0) {
    if (nx1 > 0) tv.segs.push(seg(tvPoint(0, 0), tvPoint(nx1, 0), 'visible', [0, 0, 0], [nx1, 0, 0]));
    if (nx2 < L) tv.segs.push(seg(tvPoint(nx2, 0), tvPoint(L, 0), 'visible', [nx2, 0, 0], [L, 0, 0]));
  } else {
    tv.segs.push(seg(tvPoint(0, 0), tvPoint(L, 0), 'visible', [0, 0, 0], [L, 0, 0]));
  }
  tv.segs.push(seg(tvPoint(0, W), tvPoint(0, 0), 'visible', [0, Ht, W], [0, 0, 0]));
  tv.segs.push(seg(tvPoint(L, W), tvPoint(L, 0), 'visible', [L, Ht, W], [L, 0, 0]));
  // The front face of the upright, seen as a line across the base.
  tv.segs.push(seg(tvPoint(0, W - U), tvPoint(L, W - U), 'visible', [0, Ht, W - U], [L, Ht, W - U]));
  if (r > 0) {
    // The hole is inside the upright here, so its sides are hidden.
    tv.segs.push(seg(tvPoint(L / 2 - r, W), tvPoint(L / 2 - r, W - U), 'hidden', [L / 2 - r, holeY, W], [L / 2 - r, holeY, W - U]));
    tv.segs.push(seg(tvPoint(L / 2 + r, W), tvPoint(L / 2 + r, W - U), 'hidden', [L / 2 + r, holeY, W], [L / 2 + r, holeY, W - U]));
    tv.centres.push([tvPoint(L / 2, W + 3), tvPoint(L / 2, W - U - 3)]);
  }
  if (nd > 0 && p.notchWidth > 0) {
    // The notch is open to the top, so its three inner edges are all visible.
    tv.segs.push(seg(tvPoint(nx1, nd), tvPoint(nx2, nd), 'visible', [nx1, T, nd], [nx2, T, nd]));
    if (nx1 > 0) tv.segs.push(seg(tvPoint(nx1, nd), tvPoint(nx1, 0), 'visible', [nx1, T, nd], [nx1, T, 0]));
    if (nx2 < L) tv.segs.push(seg(tvPoint(nx2, nd), tvPoint(nx2, 0), 'visible', [nx2, T, nd], [nx2, T, 0]));
  }

  // LEFT HAND SIDE VIEW: u = base width - z, v = height - y. First angle puts
  // the view from the left on the right of the front view, so the front face of
  // the object ends up on the right edge of this view.
  const lhs = view('lhs', 'LEFT HAND SIDE VIEW', W, Ht);
  const lv = (z, y) => [W - z, Ht - y];
  lhs.segs.push(seg(lv(W, 0), lv(0, 0), 'visible', [0, 0, W], [0, 0, 0]));
  lhs.segs.push(seg(lv(0, 0), lv(0, T), 'visible', [0, 0, 0], [0, T, 0]));
  lhs.segs.push(seg(lv(0, T), lv(W - U, T), 'visible', [0, T, 0], [0, T, W - U]));
  lhs.segs.push(seg(lv(W - U, T), lv(W - U, Ht), 'visible', [0, T, W - U], [0, Ht, W - U]));
  lhs.segs.push(seg(lv(W - U, Ht), lv(W, Ht), 'visible', [0, Ht, W - U], [0, Ht, W]));
  lhs.segs.push(seg(lv(W, Ht), lv(W, 0), 'visible', [0, Ht, W], [0, 0, W]));
  if (r > 0) {
    lhs.segs.push(seg(lv(W, holeY + r), lv(W - U, holeY + r), 'hidden', [0, holeY + r, W], [0, holeY + r, W - U]));
    lhs.segs.push(seg(lv(W, holeY - r), lv(W - U, holeY - r), 'hidden', [0, holeY - r, W], [0, holeY - r, W - U]));
    lhs.centres.push([lv(W + 3, holeY), lv(W - U - 3, holeY)]);
  }
  if (nd > 0 && nd < W && p.notchWidth > 0) {
    // The notch is in the middle of the base, so its wall is hidden from here.
    lhs.segs.push(seg(lv(nd, 0), lv(nd, T), 'hidden', [nx1, 0, nd], [nx1, T, nd]));
  }

  return {
    p, L, W, T, U, H, Ht, r, holeY, nx1, nx2, nd,
    views: { fv, tv, lhs },
    warnings,
    solid: {
      // The base plate seen from above: a rectangle with the notch cut out.
      basePlan: [[0, 0], [nx1, 0], [nx1, nd], [nx2, nd], [nx2, 0], [L, 0], [L, W], [0, W]],
      // The upright seen from the front: a rectangle with the hole in it.
      upright: { x0: 0, x1: L, y0: T, y1: Ht, hole: { cx: L / 2, cy: holeY, r } },
    },
  };
}

// True length of a line in the solid, not in the drawing.
export function trueLength(s) {
  const [x1, y1, z1] = s.p3, [x2, y2, z2] = s.q3;
  return Math.hypot(x2 - x1, y2 - y1, z2 - z1);
}

// The point on a line nearest to a given point, in the same 2D space.
export function nearestOnSeg(s, u, v) {
  const [ax, ay] = s.a, [bx, by] = s.b;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((u - ax) * dx + (v - ay) * dy) / len2;
  t = Math.min(1, Math.max(0, t));
  return { t, u: ax + t * dx, v: ay + t * dy };
}

// Distance from a point to a line, in 2D.
export function distanceToSeg(s, u, v) {
  const n = nearestOnSeg(s, u, v);
  return Math.hypot(u - n.u, v - n.v);
}

// A point along a line, carried back into the solid.
export function pointOnSeg(s, t) {
  return [
    s.p3[0] + (s.q3[0] - s.p3[0]) * t,
    s.p3[1] + (s.q3[1] - s.p3[1]) * t,
    s.p3[2] + (s.q3[2] - s.p3[2]) * t,
  ];
}
