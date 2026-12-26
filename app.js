// OrthoCAD workbench: numbers in, three views out, with a measure tool that
// reads true lengths off the drawing and pins dimensions onto the sheet.

import { buildModel, DEFAULTS, trueLength, nearestOnSeg, distanceToSeg, pointOnSeg, solidEdges } from './model.js';
import { renderSheet, fitScale, fmt } from './sheet.js';
import * as THREE from './vendor-three.min.js';

const $ = (sel) => document.querySelector(sel);

// The numbers the sheet is built from, in the order they read on the page.
const FIELDS = [
  ['baseLength', 'Base length', 'X, along the front'],
  ['baseWidth', 'Base width', 'front to back'],
  ['baseThickness', 'Base thickness', ''],
  ['uprightHeight', 'Upright height', 'above the base'],
  ['uprightThickness', 'Upright thickness', 'flush with the back'],
  ['holeDia', 'Hole diameter', 'through the upright'],
  ['holeFromTop', 'Hole centre, from the top', ''],
  ['notchWidth', 'Notch width', 'in the front edge'],
  ['notchDepth', 'Notch depth', 'into the front edge'],
];

const HEADER_FIELDS = [
  { key: 'title', label: 'TITLE', panel: 'Title', value: 'FRONT, TOP AND LEFT HAND SIDE VIEWS IN FIRST ANGLE', on: false },
  { key: 'name', label: 'NAME', panel: 'Name', value: '', on: false },
  { key: 'roll', label: 'ROLL NO', panel: 'Roll no', value: '', on: false },
  { key: 'division', label: 'DIVISION', panel: 'Division', value: '', on: false },
  { key: 'experiment', label: 'EXPERIMENT NO', panel: 'Experiment no', value: '', on: false },
  { key: 'subject', label: 'SUBJECT', panel: 'Subject', value: '', on: false },
  { key: 'date', label: 'DATE', panel: 'Date', value: '', on: false },
];

const state = {
  params: { ...DEFAULTS },
  scale: 1.5,
  header: { on: false, fields: HEADER_FIELDS.map((f) => ({ ...f })) },
  pinned: [],
  pending: null,
  marks: [],
  hover: null,
  model: null,
  layout: null,
};

// ---------------------------------------------------------------- controls

function buildControls() {
  const parts = $('#parts');
  parts.innerHTML = FIELDS.map(([key, label, note]) => `
    <label class="field">
      <span class="field-label">${label}</span>
      <input type="number" data-param="${key}" value="${DEFAULTS[key]}" step="1" min="0">
      ${note ? `<span class="field-note">${note}</span>` : ''}
    </label>`).join('');

  parts.addEventListener('input', (e) => {
    const el = e.target.closest('[data-param]');
    if (!el) return;
    state.params[el.dataset.param] = el.value === '' ? 0 : Number(el.value);
    rebuild();
  });

  // Drawing scale. The measure tool reads the solid, so it stays true at any
  // scale; the sheet prints whichever scale is chosen.
  // The sheet options panel is built here, so the page markup stays one plain
  // list of numbers: one switch for the header block, then a switch and a value
  // for every field inside it.
  const rail = document.querySelector('.rail');
  const section = document.createElement('section');
  section.className = 'group';
  section.innerHTML = `
    <h2 class="group-title">Sheet options</h2>
    <label class="opt-master">
      <input type="checkbox" id="header-on">
      <span>Header block</span>
    </label>
    <div id="header-fields"></div>`;
  rail.appendChild(section);

  // Sheet options. The block is off until it is switched on, and each field is
  // off until it is switched on and given a value.
  const box = $('#header-fields');
  const master = $('#header-on');
  box.innerHTML = state.header.fields.map((f) => `
    <div class="opt" data-key="${f.key}">
      <label class="opt-switch">
        <input type="checkbox" data-on="${f.key}" ${f.on ? 'checked' : ''}>
        <span>${f.panel}</span>
      </label>
      <input type="text" data-value="${f.key}" value="${f.value}" placeholder="not printed">
    </div>`).join('');
  master.checked = state.header.on;
  const syncOff = () => box.toggleAttribute('data-off', !state.header.on);
  syncOff();
  master.addEventListener('change', () => {
    state.header.on = master.checked;
    syncOff();
    paint();
  });
  box.addEventListener('change', (e) => {
    const on = e.target.closest('[data-on]');
    if (on) {
      const f = state.header.fields.find((x) => x.key === on.dataset.on);
      f.on = on.checked;
      paint();
    }
  });
  box.addEventListener('input', (e) => {
    const val = e.target.closest('[data-value]');
    if (!val) return;
    const f = state.header.fields.find((x) => x.key === val.dataset.value);
    f.value = val.value;
    paint();
  });

  const scaleSel = $('#scale');
  scaleSel.value = String(state.scale);
  scaleSel.addEventListener('change', () => {
    state.scale = Number(scaleSel.value);
    paint();
  });
}

// ---------------------------------------------------------------- drawing

function rebuild() {
  state.model = buildModel(state.params);
  // A dimension whose view or shape no longer exists is dropped.
  state.pinned = state.pinned.filter((d) => state.model.views[d.viewId]);
  state.pending = null;
  state.marks = [];
  state.hover = null;
  paint();
  updateIso();
  $('#extent').textContent = `${fmt(state.model.L)} × ${fmt(state.model.W)} × ${fmt(state.model.Ht)} mm`;
  const warn = $('#warnings');
  warn.innerHTML = state.model.warnings.map((w) => `<p class="warn">${w}</p>`).join('');
}

function paint() {
  const fit = fitScale(state.model, state.scale);
  const scaleText = `${fit.k}:1`;
  const { svg, layout } = renderSheet(state.model, { ...state, scale: fit.k, scaleText });
  state.layout = layout;
  state.shownScale = fit.k;
  $('#sheet').innerHTML = svg;
  $('#sheet').dataset.ready = 'true';
  const note = $('#scale-note');
  note.textContent = fit.clamped
    ? `${state.scale}:1 does not fit this sheet at these numbers, so it is drawn at ${fit.k}:1.`
    : '';
}

// ---------------------------------------------------------------- measuring

const SNAP_POINT = 2.4;   // mm on paper, for a vertex
const SNAP_EDGE = 2.2;    // mm on paper, for a line

// Every point and line on the sheet that can be picked, in sheet millimetres.
function targets() {
  const out = { points: [], edges: [], circles: [] };
  const k = state.layout.k;
  for (const v of state.layout.views) {
    const data = state.model.views[v.id];
    for (const s of data.segs) {
      out.points.push({ viewId: v.id, at: [v.x + s.a[0] * k, v.y + s.a[1] * k], p3: s.p3 });
      out.points.push({ viewId: v.id, at: [v.x + s.b[0] * k, v.y + s.b[1] * k], p3: s.q3 });
      out.edges.push({ viewId: v.id, seg: s, v });
    }
    for (const c of data.circles) {
      out.points.push({ viewId: v.id, at: [v.x + c.c[0] * k, v.y + c.c[1] * k], p3: c.p3, circle: c });
      out.circles.push({ viewId: v.id, circle: c, v });
    }
  }
  return out;
}

function snapAt(u, v) {
  const t = targets();
  let best = null;
  for (const p of t.points) {
    const d = Math.hypot(u - p.at[0], v - p.at[1]);
    if (d <= SNAP_POINT && (!best || d < best.d)) best = { kind: 'point', d, ...p };
  }
  if (best) return best;
  const k = state.layout.k;
  for (const e of t.edges) {
    const local = [(u - e.v.x) / k, (v - e.v.y) / k];
    const d = distanceToSeg(e.seg, local[0], local[1]);
    if (d <= SNAP_EDGE && (!best || d < best.d)) {
      const n = nearestOnSeg(e.seg, local[0], local[1]);
      best = {
        kind: 'edge',
        d,
        viewId: e.viewId,
        seg: e.seg,
        at: [e.v.x + n.u * k, e.v.y + n.v * k],
        p3: pointOnSeg(e.seg, n.t),
        local: [n.u, n.v],
      };
    }
  }
  for (const c of t.circles) {
    const local = [(u - c.v.x) / k, (v - c.v.y) / k];
    const d = Math.abs(Math.hypot(local[0] - c.circle.c[0], local[1] - c.circle.c[1]) - c.circle.r);
    if (d <= 1.6 && (!best || d < best.d)) {
      best = {
        kind: 'circle',
        d,
        viewId: c.viewId,
        circle: c.circle,
        at: [c.v.x + c.circle.c[0] * k, c.v.y + c.circle.c[1] * k],
        p3: c.circle.p3,
      };
    }
  }
  return best;
}

function onMove(e) {
  if (!state.model) return;
  const svg = $('#sheet').querySelector('svg');
  if (!svg) return;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const m = pt.matrixTransform(svg.getScreenCTM().inverse());
  const snap = snapAt(m.x, m.y);

  let hover = null;
  if (snap && snap.kind === 'edge') {
    const mid = [(snap.seg.a[0] + snap.seg.b[0]) / 2, (snap.seg.a[1] + snap.seg.b[1]) / 2];
    hover = { viewId: snap.viewId, at: mid, text: fmt(trueLength(snap.seg)) };
  } else if (snap && (snap.kind === 'circle' || (snap.kind === 'point' && snap.circle))) {
    const c = snap.circle;
    hover = { viewId: snap.viewId, at: [c.c[0], c.c[1] - c.r - 4], text: `Ø${fmt(c.dia)}` };
  }
  const key = hover ? `${hover.viewId}:${hover.text}:${hover.at.join(',')}` : '';
  if (key !== (state.hoverKey || '')) {
    state.hoverKey = key;
    state.hover = hover;
    paint();
  }

  // A dimension being placed follows the pointer.
  if (state.pending && snap && snap.viewId === state.pending.viewId) {
    const vv = state.layout.byId[snap.viewId];
    const local = [(snap.at[0] - vv.x) / state.layout.k, (snap.at[1] - vv.y) / state.layout.k];
    state.pending.b = local;
    state.pending.value = Math.hypot(local[0] - state.pending.a[0], local[1] - state.pending.a[1]);
    paint();
  }

}

function onClick(e) {
  if (!state.model) return;
  const svg = $('#sheet').querySelector('svg');
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const m = pt.matrixTransform(svg.getScreenCTM().inverse());
  const snap = snapAt(m.x, m.y);
  if (!snap) {
    clearPick();
    return;
  }
  const view = state.layout.byId[snap.viewId];
  const local = [(snap.at[0] - view.x) / state.layout.k, (snap.at[1] - view.y) / state.layout.k];

  if (!state.marks.length) {
    state.marks = [{ viewId: snap.viewId, at: local, p3: snap.p3 }];
    setStatus('First point set. Pick the second.');
    paint();
    return;
  }
  if (state.marks[0].viewId !== snap.viewId) {
    setStatus('Both points have to be in one view. Start again in that view.');
    state.marks = [{ viewId: snap.viewId, at: local, p3: snap.p3 }];
    paint();
    return;
  }
  const a = state.marks[0];
  if (Math.hypot(a.at[0] - local[0], a.at[1] - local[1]) < 0.5) return;

  const value = Math.hypot(local[0] - a.at[0], local[1] - a.at[1]);
  const depth = Math.abs(snap.p3[2] - a.p3[2]);
  state.pending = { viewId: snap.viewId, a: a.at, b: local, value, p3a: a.p3, p3b: snap.p3 };
  state.marks = [{ viewId: snap.viewId, at: local, p3: snap.p3 }];
  const note = depth > 0.05
    ? `Shown in the drawing as ${fmt(value)}. The two points sit ${fmt(depth)} apart in depth, so the solid measures ${fmt(Math.hypot(value, depth))}.`
    : `Shown in the drawing as ${fmt(value)}, and that is the true length.`;
  setStatus(note);
  $('#pin').disabled = false;
  paint();
}

function clearPick() {
  state.pending = null;
  state.marks = [];
  state.hover = null;
  state.hoverKey = '';
  $('#pin').disabled = true;
  setStatus('Hover a line for its length. Click two points for the distance between them.');
  paint();
}

function setStatus(text) {
  $('#measure-status').textContent = text;
}

function pin() {
  if (!state.pending) return;
  state.pinned.push({ ...state.pending });
  state.pending = null;
  state.marks = [];
  state.hover = null;
  state.hoverKey = '';
  $('#pin').disabled = true;
  setStatus('Pinned. It stays on the sheet and goes with the print.');
  renderPinned();
  paint();
}

function renderPinned() {
  const list = $('#pinned');
  if (!state.pinned.length) {
    list.innerHTML = '<li class="empty">Nothing pinned yet.</li>';
    return;
  }
  list.innerHTML = state.pinned.map((d, i) => `
    <li>
      <span class="pin-value">${fmt(d.value)}</span>
      <span class="pin-where">${state.model.views[d.viewId].label.toLowerCase()}</span>
      <button class="link" data-drop="${i}">Remove</button>
    </li>`).join('');
}

// ---------------------------------------------------------------- 3D view

const iso = { ready: false, mode: 'solid' };

function initIso() {
  const canvas = $('#iso');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
  const group = new THREE.Group();
  scene.add(group);

  scene.add(new THREE.HemisphereLight(0xfffaf0, 0x2a2822, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(120, 220, 160);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45);
  fill.position.set(-160, 40, -120);
  scene.add(fill);

  const material = new THREE.MeshStandardMaterial({ color: 0xded8c8, roughness: 0.82, metalness: 0.02 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x1b1a17 });

  let az = -0.62, el = 0.46, dist = 185;
  const target = new THREE.Vector3(0, 0, 0);

  function place() {
    const x = dist * Math.cos(el) * Math.sin(az);
    const y = dist * Math.sin(el);
    const z = dist * Math.cos(el) * Math.cos(az);
    camera.position.set(x, y, z);
    camera.lookAt(target);
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    place();
    renderer.render(scene, camera);
  }

  iso.renderer = renderer;
  iso.scene = scene;
  iso.camera = camera;
  iso.group = group;
  iso.material = material;
  iso.edgeMat = edgeMat;
  iso.draw = draw;
  iso.ready = true;

  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, az, el };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    az = drag.az - (e.clientX - drag.x) * 0.008;
    el = Math.max(-0.2, Math.min(1.4, drag.el + (e.clientY - drag.y) * 0.006));
    draw();
  });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    dist = Math.max(90, Math.min(520, dist + e.deltaY * 0.4));
    draw();
  }, { passive: false });

  new ResizeObserver(() => draw()).observe(canvas);
  draw();
}

// The solid, built straight from the numbers: the base is its plan with the
// notch cut out, the upright is its front face with the hole in it. No boolean
// work needed, so the preview cannot drift away from the views.
function updateIso() {
  if (!iso.ready) return;
  const m = state.model;
  const g = iso.group;
  while (g.children.length) g.remove(g.children[0]);

  const baseShape = new THREE.Shape(m.solid.basePlan.map(([x, z]) => new THREE.Vector2(x, z)));
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, { depth: m.T, bevelEnabled: false });
  baseGeo.rotateX(-Math.PI / 2);
  g.add(new THREE.Mesh(baseGeo, iso.material));

  const u = m.solid.upright;
  const upShape = new THREE.Shape([
    new THREE.Vector2(u.x0, u.y0), new THREE.Vector2(u.x1, u.y0),
    new THREE.Vector2(u.x1, u.y1), new THREE.Vector2(u.x0, u.y1),
  ]);
  if (u.hole.r > 0) {
    const hole = new THREE.Path();
    hole.absarc(u.hole.cx, u.hole.cy, u.hole.r, 0, Math.PI * 2, true);
    upShape.holes.push(hole);
  }
  const upGeo = new THREE.ExtrudeGeometry(upShape, { depth: m.U, bevelEnabled: false, curveSegments: 48 });
  const up = new THREE.Mesh(upGeo, iso.material);
  up.position.z = -m.W;
  g.add(up);

  // Only the solid's real edges: they come from the numbers, not from the two
  // meshes' triangle boundaries, so a line never lands on a flat face where the
  // base and the upright meet.
  const pts = [];
  for (const [a, b] of solidEdges(m)) {
    pts.push(a[0], a[1], -a[2], b[0], b[1], -b[2]);
  }
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(edgeGeo, iso.edgeMat));

  g.position.set(-m.L / 2, -m.Ht / 2, m.W / 2);
  iso.draw();
}

function setIsoMode(mode) {
  iso.mode = mode;
  iso.material.visible = mode === 'solid';
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  });
  iso.draw();
}

// ---------------------------------------------------------------- output

function printSheet() {
  window.print();
}

function downloadSvg() {
  const svg = $('#sheet').querySelector('svg');
  const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'orthocad-sheet.svg';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------------------------------------------------------------- start

function start() {
  buildControls();
  initIso();
  rebuild();
  renderPinned();
  setStatus('Hover a line for its length. Click two points for the distance between them.');

  const sheet = $('#sheet');
  sheet.addEventListener('pointermove', onMove);
  sheet.addEventListener('click', onClick);
  sheet.addEventListener('pointerleave', () => {
    if (state.hover) { state.hover = null; state.hoverKey = ''; paint(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') clearPick();
  });

  $('#pin').addEventListener('click', pin);
  $('#clear').addEventListener('click', clearPick);
  $('#print').addEventListener('click', printSheet);
  $('#download').addEventListener('click', downloadSvg);
  document.querySelectorAll('[data-mode]').forEach((b) => {
    b.addEventListener('click', () => setIsoMode(b.dataset.mode));
  });
  $('#pinned').addEventListener('click', (e) => {
    const b = e.target.closest('[data-drop]');
    if (!b) return;
    state.pinned.splice(Number(b.dataset.drop), 1);
    renderPinned();
    paint();
  });
  $('#reset').addEventListener('click', () => {
    state.params = { ...DEFAULTS };
    state.scale = 1.5;
    $('#scale').value = '1.5';
    document.querySelectorAll('[data-param]').forEach((el) => { el.value = DEFAULTS[el.dataset.param]; });
    rebuild();
  });
}

start();
