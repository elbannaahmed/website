/* ══════════════════════════════════════════════════════════════
   Wind turbine: interactive CAD viewer + test-data charts.
   Meshes in assets/turbine/mesh.js come straight from the
   SolidWorks files (tessellated display data, inches).
   ══════════════════════════════════════════════════════════════ */
const $ = (s, el = document) => el.querySelector(s);
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;

/* ---------- test data (from our lab sheets) ---------- */
const POWER = [ // V, mA, mW (load box), rpm
  [4.40, 83.5, 375, 6575], [4.24, 111.0, 475, 6400], [4.10, 136.0, 575, 6330], [4.05, 192.0, 775, 6140],
  [3.95, 251.0, 975, 6030], [3.53, 325.0, 1175, 5700], [2.71, 542.0, 1490, 4950], [2.57, 645.4, 1600, 4850],
  [2.44, 669.5, 1670, 4750], [2.26, 675.0, 1710, 4675], [1.80, 833.5, 1450, 4130], [1.40, 920.0, 1250, 3630]
];
const PEAK = 9;
const STIFF_TEST = [[0.03,0.98],[0.09,1.96],[0.16,2.94],[0.21,3.92],[0.29,4.91],[0.35,5.89],[0.41,6.87],[0.50,7.85],[0.56,8.83],[0.62,9.81],[0.69,10.79]];
const STIFF_FEA = [[0.09214,2],[0.18428,4],[0.27642,6],[0.36856,8],[0.43766,9.5]];
const fmt = n => n.toLocaleString("en-US");

/* ---------- small SVG charts ---------- */
const NS = "http://www.w3.org/2000/svg";
function el(tag, attrs, parent){ const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; }
function chart(svg, { xMax, yMax, xTicks, yTicks, xLabel, yLabel }){
  const W = 440, H = 250, L = 52, R = 14, T = 12, B = 40;
  const x = v => L + v / xMax * (W - L - R), y = v => H - B - v / yMax * (H - T - B);
  svg.innerHTML = "";
  const g = el("g", {}, svg);
  for (const t of yTicks) { el("line", { x1: L, x2: W - R, y1: y(t), y2: y(t), stroke: "var(--line)", "stroke-width": 1 }, g); el("text", { x: L - 8, y: y(t) + 4, "text-anchor": "end" }, g).textContent = fmt(t); }
  for (const t of xTicks) el("text", { x: x(t), y: H - B + 18, "text-anchor": "middle" }, g).textContent = t;
  el("line", { x1: L, x2: W - R, y1: y(0), y2: y(0), stroke: "var(--muted)", "stroke-width": 1 }, g);
  el("text", { x: (L + W - R) / 2, y: H - 4, "text-anchor": "middle" }, g).textContent = xLabel;
  const yl = el("text", { x: 4, y: (T + H - B) / 2, "text-anchor": "middle", transform: `rotate(-90 4 ${(T + H - B) / 2})` }, g); yl.textContent = yLabel;
  return { x, y, g };
}
function tipFor(fig){
  let t = fig.querySelector(".ch-tip"); if (!t) { t = document.createElement("div"); t.className = "ch-tip"; fig.appendChild(t); }
  return {
    show(svg, px, py, html){ const r = svg.getBoundingClientRect(), f = fig.getBoundingClientRect(), s = r.width / 440;
      t.innerHTML = html; t.style.left = (r.left - f.left + px * s) + "px"; t.style.top = (r.top - f.top + py * s) + "px"; t.classList.add("on"); },
    hide(){ t.classList.remove("on"); }
  };
}
let powerMarks = [], powerRing;
function drawPower(){
  const svg = $("#ch-power"); if (!svg) return;
  const c = chart(svg, { xMax: 1000, yMax: 2000, xTicks: [0, 200, 400, 600, 800, 1000], yTicks: [0, 500, 1000, 1500, 2000], xLabel: "current (mA)", yLabel: "power (mW)" });
  const acc = "var(--accent)";
  el("polyline", { points: POWER.map(p => `${c.x(p[1])},${c.y(p[2])}`).join(" "), fill: "none", stroke: acc, "stroke-width": 2, "stroke-linejoin": "round" }, c.g);
  powerRing = el("circle", { r: 9, fill: "none", stroke: "var(--ink)", "stroke-width": 2, opacity: 0 }, c.g);
  const tip = tipFor(svg.parentElement);
  powerMarks = POWER.map((p, i) => {
    const cx = c.x(p[1]), cy = c.y(p[2]);
    el("circle", { cx, cy, r: i === PEAK ? 6 : 4.5, fill: acc, stroke: "var(--paper)", "stroke-width": 2 }, c.g);
    const hit = el("circle", { cx, cy, r: 14, fill: "transparent", style: "cursor:default" }, c.g);
    const html = `${fmt(p[2])} mW · ${p[1]} mA · ${p[0].toFixed(2)} V · ${fmt(p[3])} rpm`;
    hit.addEventListener("pointerenter", () => tip.show(svg, cx, cy, html));
    hit.addEventListener("pointerleave", () => tip.hide());
    return [cx, cy];
  });
  const [px, py] = powerMarks[PEAK];
  el("text", { x: px + 12, y: py - 10, class: "lbl" }, c.g).textContent = "peak: 1,710 mW";
}
function markPower(i){
  if (!powerRing) return;
  if (i < 0) { powerRing.setAttribute("opacity", 0); return; }
  powerRing.setAttribute("cx", powerMarks[i][0]); powerRing.setAttribute("cy", powerMarks[i][1]); powerRing.setAttribute("opacity", 1);
}
function drawStiff(){
  const svg = $("#ch-stiff"); if (!svg) return;
  const c = chart(svg, { xMax: 0.8, yMax: 12, xTicks: [0, 0.2, 0.4, 0.6, 0.8], yTicks: [0, 4, 8, 12], xLabel: "top displacement (mm)", yLabel: "load (N)" });
  const tip = tipFor(svg.parentElement);
  // fits
  el("line", { x1: c.x(0), y1: c.y(0), x2: c.x(12 / 21.71), y2: c.y(12), stroke: "var(--muted)", "stroke-width": 2, "stroke-dasharray": "6 5" }, c.g);
  el("line", { x1: c.x(0), y1: c.y(0.652), x2: c.x(0.77), y2: c.y(14.72 * 0.77 + 0.652), stroke: "var(--accent)", "stroke-width": 2 }, c.g);
  const pts = (arr, color, sq, name) => arr.forEach(([d, f]) => {
    const cx = c.x(d), cy = c.y(f);
    if (sq) el("rect", { x: cx - 4.5, y: cy - 4.5, width: 9, height: 9, fill: color, stroke: "var(--paper)", "stroke-width": 2 }, c.g);
    else el("circle", { cx, cy, r: 4.5, fill: color, stroke: "var(--paper)", "stroke-width": 2 }, c.g);
    const hit = el("circle", { cx, cy, r: 12, fill: "transparent" }, c.g);
    hit.addEventListener("pointerenter", () => tip.show(svg, cx, cy, `${name}: ${f} N → ${d} mm`));
    hit.addEventListener("pointerleave", () => tip.hide());
  });
  pts(STIFF_FEA, "var(--muted)", true, "FEA");
  pts(STIFF_TEST, "var(--accent)", false, "test");
  el("text", { x: c.x(0.30), y: c.y(9.3), class: "lbl", "text-anchor": "end" }, c.g).textContent = "FEA · 21.7 N/mm";
  el("text", { x: c.x(0.6), y: c.y(6.6), class: "lbl" }, c.g).textContent = "test · 14.7 N/mm";
}
drawPower(); drawStiff();

/* ---------- 3D viewer ---------- */
const view = $("#tb-view");
if (view) {
  let started = false;
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && !started) { started = true; io.disconnect(); boot().catch(err => { console.error(err); showStill(); }); } }, { rootMargin: "400px 0px" });
  io.observe(view);
}

/* only when the browser can't run 3D: swap the viewer for a still picture and hide the controls that need it */
function showStill(){
  const img = new Image(); img.className = "tb-still"; img.alt = "The assembled wind turbine: lattice tower, DC motor and three-blade rotor";
  img.src = "assets/portfolio/turbine-still.png"; view.appendChild(img);
  for (const s of ["#tb-canvas", "#tb-load", "#tb-hint", "#tb-read", "#tb-labels", ".tb-ctrl"]) $(s)?.remove();
  $(".tb-cap").textContent = "The full SolidWorks assembly, pulled from our CAD files.";
}

async function boot(){
  const THREE = await import("three");
  const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
  const b64 = (await import("./assets/turbine/mesh.js")).default;
  const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const buf = u8.buffer;

  /* parse meshes */
  const dv = new DataView(buf); let o = 4; const meshes = [];
  const al = () => { o = (o + 3) & ~3; };
  for (let k = 0, n = dv.getUint32(0, true); k < n; k++) {
    const nv = dv.getUint32(o, true), nt = dv.getUint32(o + 4, true); o += 8;
    const lo = [0, 1, 2].map(i => dv.getFloat32(o + i * 4, true)), sc = [0, 1, 2].map(i => dv.getFloat32(o + 12 + i * 4, true)); o += 24;
    const q = new Uint16Array(buf, o, nv * 3); o += nv * 6; al();
    const nn = new Int8Array(buf, o, nv * 3); o += nv * 3; al();
    const big = nv >= 65536, idx = big ? new Uint32Array(buf, o, nt * 3) : new Uint16Array(buf, o, nt * 3); o += nt * 3 * (big ? 4 : 2); al();
    const pos = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) pos[i] = lo[i % 3] + q[i] * sc[i % 3];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nn, 3, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    meshes.push(g);
  }
  const [gBottom, gTop, gHub] = meshes;

  /* scene */
  const canvas = $("#tb-canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
  const TARGET = new THREE.Vector3(0, 10.2, 0), HOME = new THREE.Vector3(-0.6, 0.34, 0.72).normalize().multiplyScalar(54).add(TARGET);
  camera.position.copy(HOME);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8170, 1.15));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-12, 30, 18); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45); fill.position.set(20, 6, -14); scene.add(fill);

  const edgeMat = new THREE.LineBasicMaterial({ color: css("--ink"), transparent: true, opacity: 0.55 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xefe6cf, roughness: 0.78, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const solid = (geo, mat, angle = 30) => { const m = new THREE.Mesh(geo, mat); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), edgeMat)); return m; };

  const root = new THREE.Group(); scene.add(root);
  // base plate
  const plate = solid(new THREE.BoxGeometry(10, 0.25, 10), new THREE.MeshStandardMaterial({ color: 0x232326, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  plate.position.y = -0.125;
  const bottom = solid(gBottom, ivory), top = solid(gTop, ivory);
  // motor (26 mm × 45 mm can) along x, shaft toward -x
  const motor = new THREE.Group(); motor.position.set(0, 16, 0);
  const can = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.75, roughness: 0.32 });
  const cyl = (r, l, mat, x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 48), mat); m.rotation.z = Math.PI / 2; m.position.x = x; motor.add(m); return m; };
  cyl(0.51, 1.77, can, 0);
  cyl(0.515, 0.86, new THREE.MeshStandardMaterial({ color: 0x2f6fd8, roughness: 0.5 }), 0.05);
  cyl(0.2, 0.09, can, -0.93);
  const shaft = cyl(0.062, 0.5, new THREE.MeshStandardMaterial({ color: 0x9da2aa, metalness: 0.9, roughness: 0.25 }), -1.2);
  for (const z of [-0.2, 0.2]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.06), new THREE.MeshStandardMaterial({ color: 0xd8b45a, metalness: 0.8, roughness: 0.3 })); t.position.set(0.72, 0.54, z); motor.add(t); }
  const wires = new THREE.Group(); motor.add(wires);
  const wire = (z, color, off) => {
    const pts = [[0.72, 0.62, z], [1.3, 0.9, z * 1.4], [2.4, 0.1, z + off], [3.4, -6, z + off * 2], [4.2, -14.5, z + off * 3], [4.6, -15.9, z + off * 3]].map(p => new THREE.Vector3(...p));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.05, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.5, transparent: true }));
    wires.add(m);
  };
  wire(0.2, 0xd23a2e, 0.25); wire(-0.2, 0x1c1c1e, 0.15);
  // rotor: hub + 3 blades, one printed piece; local +y → world -x
  const rotor = new THREE.Group(); rotor.position.set(-1.02, 16, 0);
  const hub = solid(gHub, ivory, 35); hub.rotation.z = Math.PI / 2; rotor.add(hub);
  const blur = new THREE.Mesh(new THREE.RingGeometry(0.6, 3.0, 64), new THREE.MeshBasicMaterial({ color: 0xefe6cf, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  blur.rotation.y = Math.PI / 2; blur.position.x = -0.12; rotor.add(blur);
  root.add(plate, bottom, top, motor, rotor);

  // wind streaks for run mode
  const NW = 110, wpos = new Float32Array(NW * 6), wdat = [];
  const spawn = (i, x) => { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 3.1; wdat[i] = { x: x ?? -14 - Math.random() * 6, y: 16 + Math.sin(a) * r, z: Math.cos(a) * r, v: 16 + Math.random() * 8, l: 0.7 + Math.random() * 0.9 }; };
  for (let i = 0; i < NW; i++) spawn(i, -14 + Math.random() * 13);
  const wgeo = new THREE.BufferGeometry(); wgeo.setAttribute("position", new THREE.BufferAttribute(wpos, 3));
  const wmat = new THREE.LineBasicMaterial({ color: css("--accent"), transparent: true, opacity: 0 });
  const wind = new THREE.LineSegments(wgeo, wmat); wind.frustumCulled = false; root.add(wind);

  // exploded offsets (inches)
  const EX = { plate: [0, -1.6, 0], top: [0, 3.6, 0], motor: [0, 5.0, 0], rotor: [-5.2, 3.6, 0] };
  const BASE = { plate: plate.position.clone(), top: top.position.clone(), motor: motor.position.clone(), rotor: rotor.position.clone() };
  const PARTS = { plate, top, motor, rotor };
  // dashed guide lines
  const guideMat = new THREE.LineDashedMaterial({ color: css("--ink"), dashSize: 0.28, gapSize: 0.22, transparent: true, opacity: 0 });
  const guides = [
    [[3.5, 9, 3.5], "top"], [[-3.5, 9, -3.5], "top"], [[0.0, 16.55, 0], "motor"], [[-1.3, 16, 0], "rotor"], [[3.5, -0.25, 3.5], "plate"]
  ].map(([a, k]) => { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...a)]); const l = new THREE.Line(g, guideMat); l.userData = { a: new THREE.Vector3(...a), k }; root.add(l); return l; });

  // labels (exploded)
  const labelsEl = $("#tb-labels");
  const LABELS = [
    ["base plate", "plate", [0, 0, 5.4], "c"],
    ["lower tier · 9 in", null, [0, 4.2, 3.4], "c"],
    ["middle tier + mast · 7 in", "top", [0.9, 12.2, 0.9], "r"],
    ["26 mm DC motor", "motor", [0.95, 16.3, 0.5], "r"],
    ["rotor · 6 in, 3 blades", "rotor", [-1.3, 12.5, 0], "c"]
  ].map(([t, k, p, a]) => { const s = document.createElement("span"); s.textContent = t; if (a === "r") s.style.transform = "translate(12px,-50%)"; labelsEl.appendChild(s); return { s, k, p: new THREE.Vector3(...p) }; });

  /* controls */
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET); controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false; controls.minDistance = 14; controls.maxDistance = 70; controls.enableZoom = false;
  controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.7;
  controls.update();
  const hint = $("#tb-hint");
  canvas.addEventListener("pointerdown", () => { controls.enableZoom = true; controls.autoRotate = false; hint.style.opacity = 0; });
  canvas.addEventListener("pointerleave", () => { controls.enableZoom = false; });
  if (coarse) {
    controls.enabled = false; canvas.style.touchAction = "pan-y"; hint.textContent = "tap to rotate";
    canvas.addEventListener("click", () => { if (!controls.enabled) { controls.enabled = true; canvas.style.touchAction = "none"; hint.style.opacity = 0; } });
    document.addEventListener("touchstart", e => { if (controls.enabled && !view.contains(e.target)) { controls.enabled = false; canvas.style.touchAction = "pan-y"; hint.textContent = "tap to rotate"; hint.style.opacity = 1; } }, { passive: true });
  }

  /* modes */
  let mode = "run", ex = 0, exTarget = 0, spin = 0, spinTarget = 1, step = -1, stepTimer = 0, runFade = 0;
  const read = $("#tb-read");
  const btns = [...document.querySelectorAll(".tb-b[data-mode]")];
  function setMode(m){
    if (m === "run" && mode === "run") m = "assembled";
    mode = m; btns.forEach(b => b.classList.toggle("on", b.dataset.mode === m));
    btns.find(b => b.dataset.mode === "run").textContent = m === "run" ? "■ stop the motor" : "▶ run the motor";
    exTarget = m === "exploded" ? 1 : 0;
    spinTarget = m === "run" ? 1 : 0;
    if (m === "run") { step = -1; stepTimer = 0; } else { step = -1; markPower(-1); read.classList.remove("on"); }
    kick();
  }
  btns.forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
  $("#tb-reset").addEventListener("click", () => { camera.position.copy(HOME); controls.target.copy(TARGET); controls.autoRotate = !reduced; controls.update(); kick(); });
  function showStep(i){
    const [V, I, P, rpm] = POWER[i];
    read.innerHTML = `<b>load step</b><em>${i + 1} / 12</em><b>current</b><em>${I} mA</em><b>voltage</b><em>${V.toFixed(2)} V</em><b>rotor</b><em>${fmt(rpm)} rpm</em><b>power</b><em>${fmt(P)} mW</em>` + (i === PEAK ? `<span class="pk">★ peak power</span>` : "");
    read.classList.add("on"); markPower(i);
  }

  /* theme */
  document.addEventListener("themechange", () => { edgeMat.color.set(css("--ink")); guideMat.color.set(css("--ink")); wmat.color.set(css("--accent")); kick(); });

  /* sizing + visibility */
  function size(){ const r = view.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); kick(); }
  let visible = true, raf = 0, last = performance.now();
  new ResizeObserver(size).observe(view); size();
  new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) kick(); }).observe(view);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
  controls.addEventListener("change", kick);
  function kick(){ if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const v3 = new THREE.Vector3();
  $("#tb-load").remove();

  function frame(now){
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // explode
    ex += Math.sign(exTarget - ex) * Math.min(Math.abs(exTarget - ex), dt * 1.4);
    const e = ease(ex);
    for (const k in PARTS) PARTS[k].position.copy(BASE[k]).add(v3.set(...EX[k]).multiplyScalar(e));
    guideMat.opacity = Math.min(1, e * 1.6) * 0.7;
    for (const l of guides) { const a = l.userData.a, b = a.clone().add(v3.set(...EX[l.userData.k]).multiplyScalar(e)); l.geometry.setFromPoints([a, b]); l.computeLineDistances(); }
    wires.children.forEach(w => { w.material.opacity = 1 - Math.min(1, e * 3); w.visible = e < 0.34; });
    labelsEl.classList.toggle("on", e > 0.8);
    if (e > 0.01) {
      const r = view.getBoundingClientRect();
      for (const L of LABELS) {
        v3.copy(L.p); if (L.k) v3.add(new THREE.Vector3(...EX[L.k]).multiplyScalar(e));
        v3.project(camera);
        L.s.style.left = ((v3.x + 1) / 2 * r.width) + "px"; L.s.style.top = ((1 - v3.y) / 2 * r.height) + "px";
      }
    }
    // run
    if (spinTarget && e < 0.02) {
      stepTimer -= dt;
      if (stepTimer <= 0) { step = (step + 1) % POWER.length; showStep(step); stepTimer = step === PEAK ? 2.6 : 1.15; }
    }
    const rpm = step >= 0 && spinTarget ? POWER[step][3] : 0;
    const want = spinTarget ? (rpm || 5000) / 6575 : 0;
    spin += (want - spin) * Math.min(1, dt * (spinTarget ? 1.6 : 0.9));
    if (reduced) spin = want * 0.25;
    rotor.rotation.x -= spin * 2.6 * Math.PI * 2 * dt;
    shaft.rotation.x = rotor.rotation.x;
    blur.material.opacity = Math.max(0, spin - 0.35) * 0.2;
    runFade += ((spinTarget ? 1 : 0) - runFade) * Math.min(1, dt * 2.5);
    wmat.opacity = runFade * 0.55;
    wind.visible = runFade > 0.01;
    if (wind.visible) {
      for (let i = 0; i < NW; i++) {
        const w = wdat[i]; w.x += w.v * dt; if (w.x > -1.3) spawn(i);
        wpos.set([w.x - w.l, w.y + e * 3.6, w.z, w.x, w.y + e * 3.6, w.z], i * 6);
      }
      wgeo.attributes.position.needsUpdate = true;
    }
    controls.update();
    renderer.render(scene, camera);
    const moving = Math.abs(exTarget - ex) > 1e-4 || spin > 0.002 || runFade > 0.01 || controls.autoRotate;
    if (visible && !document.hidden && (moving || dampingActive())) kick();
  }
  let dampUntil = 0;
  controls.addEventListener("end", () => dampUntil = performance.now() + 1200);
  const dampingActive = () => performance.now() < dampUntil;
  kick();
}
