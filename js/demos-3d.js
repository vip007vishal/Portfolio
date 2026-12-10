import { h, seg, bindSeg, range, bindRange, clamp } from './demo-kit.js';
import { getRenderer, releaseRenderer } from './gl3d.js';
import { prismSwap, prismCancel } from './prism.js';
import { env as site } from './util.js';

/* 03 · INTERACTIVE 3D: a procedural sculpture in a studio. Drag to orbit; switch material and lighting. */
export async function threed(host) {
  const { T, renderer, env } = await getRenderer();
  const root = h(`<div class="d d-3d">
    <div class="g3__view d__grow" id="g3-v" tabindex="0" role="img" aria-label="A real-time 3D sculpture, a torus knot with an orbiting ring. Drag or use the arrow keys to rotate the camera."></div>
    <div class="d__tools">${seg('mat', 'Material', [['chrome', 'Chrome'], ['clay', 'Clay'], ['wire', 'Wireframe']], 'chrome')}${seg('lit', 'Lighting', [['studio', 'Studio'], ['rim', 'Rim'], ['warm', 'Warm']], 'studio')}</div>
    <p class="d__cap mono">Drag to orbit · arrow keys rotate · real-time WebGL (Three.js)</p></div>`);
  host.appendChild(root);
  const view = root.querySelector('#g3-v');
  const scene = new T.Scene(); scene.background = new T.Color(0x0c0a13); scene.environment = env; scene.fog = new T.Fog(0x0c0a13, 9, 20);
  const cam = new T.PerspectiveCamera(38, 1, 0.1, 50);
  const mats = {
    chrome: new T.MeshStandardMaterial({ color: 0xcfc4ff, metalness: 1, roughness: 0.16, envMapIntensity: 1.25 }),
    clay: new T.MeshStandardMaterial({ color: 0xddd6cb, metalness: 0, roughness: 0.82, envMapIntensity: 0.5 }),
    wire: new T.MeshBasicMaterial({ color: 0xb9a6ff, wireframe: true })
  };
  const knot = new T.Mesh(new T.TorusKnotGeometry(1, 0.3, 240, 36, 2, 3), mats.chrome);
  const ring = new T.Mesh(new T.TorusGeometry(2.1, 0.035, 16, 160), mats.chrome); ring.rotation.x = 1.25;
  const gem = new T.Mesh(new T.OctahedronGeometry(0.22), mats.chrome);
  const floor = new T.Mesh(new T.CircleGeometry(14, 64), new T.MeshStandardMaterial({ color: 0x0f0c18, roughness: 0.7, metalness: 0.3, envMapIntensity: 0.15 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.7;
  const group = new T.Group(); group.add(knot, ring, gem); scene.add(group, floor);
  const key = new T.DirectionalLight(0xffffff, 2.4), rim = new T.PointLight(0x7c4dff, 60, 12), fill = new T.AmbientLight(0x241c3f, 0.8);
  scene.add(key, rim, fill);
  const LIGHTS = {
    studio: { k: [4, 5, 5, 0xffffff, 2.4], r: [-4, 2, -3, 0x7c4dff, 60] },
    rim: { k: [-2, 2, 3, 0xd6ccff, 0.5], r: [-3, 3, -4, 0xd6ccff, 160] },
    warm: { k: [5, 3, 4, 0xffb27a, 3.0], r: [-4, 1, -3, 0xff7a4d, 40] }
  };
  const setLight = (n) => { const L = LIGHTS[n]; key.position.set(L.k[0], L.k[1], L.k[2]); key.color.setHex(L.k[3]); key.intensity = L.k[4]; rim.position.set(L.r[0], L.r[1], L.r[2]); rim.color.setHex(L.r[3]); rim.intensity = L.r[4]; };
  setLight('studio');
  bindSeg(root, 'mat', (v) => { knot.material = ring.material = gem.material = mats[v]; });
  bindSeg(root, 'lit', setLight);

  const st = { yaw: 0.6, pitch: 0.18, vy: 0, vp: 0, down: false, idle: 0 };
  const dpr = Math.min(devicePixelRatio || 1, site.lowPower ? 1 : 1.5);
  /* While stopped, the view holds a still copy of the last frame and the shared canvas is free for the CGI passes. */
  const still = document.createElement('canvas'); still.className = 'g3__still'; still.setAttribute('aria-hidden', 'true');
  view.appendChild(still);
  const cv = renderer.domElement;
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y';
  /* checked every frame: the CGI demonstration resizes the same renderer */
  const fit = () => {
    const w = view.clientWidth, hh = view.clientHeight;
    if (!w || !hh) return false;
    if (cv.width !== Math.floor(w * dpr) || cv.height !== Math.floor(hh * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(w, hh, false); }
    if (cam.aspect !== w / hh) { cam.aspect = w / hh; cam.updateProjectionMatrix(); }
    return true;
  };
  let lx = 0, ly = 0, time = 0;
  const draw = () => {
    if (!fit()) return;
    group.rotation.y = time * 0.15; ring.rotation.z = time * 0.3; gem.position.set(Math.cos(time * 0.9) * 2.1, Math.sin(time * 0.9) * 0.6, Math.sin(time * 0.9) * 2.1);
    const r = 7.2; cam.position.set(Math.sin(st.yaw) * Math.cos(st.pitch) * r, Math.sin(st.pitch) * r + 0.4, Math.cos(st.yaw) * Math.cos(st.pitch) * r); cam.lookAt(0, -0.2, 0);
    renderer.render(scene, cam);
  };
  const snapshot = () => { draw(); if (view.clientWidth) { still.width = cv.width; still.height = cv.height; still.getContext('2d').drawImage(cv, 0, 0); } };
  const down = (e) => { st.down = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!st.down) return; st.vy = (e.clientX - lx) * 0.006; st.vp = (e.clientY - ly) * 0.004; st.yaw += st.vy; st.pitch = clamp(st.pitch + st.vp, -0.4, 0.8); lx = e.clientX; ly = e.clientY; };
  const up = () => { st.down = false; st.idle = 0; };
  const events = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];   // removed on destroy: the canvas outlives this demo
  events.forEach(([n, f]) => cv.addEventListener(n, f));
  view.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.06], ArrowDown: [0, 0.06] }[e.key]; if (d) { e.preventDefault(); st.yaw += d[0]; st.pitch = clamp(st.pitch + d[1], -0.4, 0.8); st.idle = 0; if (!run) snapshot(); else draw(); } });
  const redraw = () => { draw(); snapshot(); };
  bindSeg(root, 'mat', () => run || redraw()); bindSeg(root, 'lit', () => run || redraw());

  let raf = 0, run = false, last = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!site.reduced) time += dt;                                        // reduced motion: it turns only when the visitor turns it
    if (!st.down && !site.reduced) { st.idle += 1; if (st.idle > 90) st.yaw += 0.003; st.yaw += st.vy * 0.9; st.vy *= 0.92; }
    draw();
  };
  const start = () => { if (run) return; run = true; view.appendChild(cv); last = performance.now(); draw(); raf = requestAnimationFrame(frame); };
  const stop = () => { if (!run) return; run = false; cancelAnimationFrame(raf); snapshot(); releaseRenderer(view); };
  const ro = new ResizeObserver(() => { if (run) draw(); else snapshot(); }); ro.observe(view);
  return {
    start, stop,
    destroy() {
      run = false; cancelAnimationFrame(raf); ro.disconnect(); events.forEach(([n, f]) => cv.removeEventListener(n, f)); releaseRenderer(view);
      [knot.geometry, ring.geometry, gem.geometry, floor.geometry, floor.material, ...Object.values(mats)].forEach((o) => o.dispose());
      root.remove();
    }
  };
}

/* 06 · CGI & VFX: render passes and a composite you build yourself. Prism Warp separates the channels as you switch pass. */
export async function cgi(host) {
  const { T, renderer, env } = await getRenderer();
  const W = 720, H = 440;
  const PASSES = [['beauty', 'Beauty', 'Full shading: lights, materials and reflections.'], ['depth', 'Depth', 'Distance from camera, near is bright. Used for fog and focus in compositing.'], ['wire', 'Wire', 'The mesh itself, before any shading.'], ['mask', 'Mask', 'A matte of the object: what a compositor uses to isolate it.'], ['ao', 'Occlusion', 'Occlusion-inspired shading: soft light with no colour, for grounding the object.'], ['comp', 'Composite', 'Beauty multiplied by occlusion, a soft glow, and a vignette: the passes combined.']];
  const root = h(`<div class="d d-cg">
    <div class="d__fit cg__fit"><div class="cg__out" id="cg-out"><canvas id="cg-cv" width="${W}" height="${H}" role="img" aria-label="Render of a glass-like vase and sphere on a studio floor. Current pass: Beauty."></canvas><span class="cg__lbl mono" id="cg-lbl">Beauty</span></div></div>
    <div class="d__tools">${seg('pass', 'Render pass', PASSES.map(([k, t]) => [k, t]), 'beauty')}</div>
    <div class="d__tools d__tools--grid">${range('cg-ang', 'Key light angle', 0, 360, 40, 1, '°')}${range('cg-int', 'Key intensity', 0, 100, 60)}${range('cg-ro', 'Roughness', 0, 100, 22)}${range('cg-me', 'Metallic', 0, 100, 70)}</div>
    <p class="d__cap mono" id="cg-cap" role="status">${PASSES[0][2]}</p></div>`);
  host.appendChild(root);
  const out = root.querySelector('#cg-out'), cv = root.querySelector('#cg-cv'), ctx = cv.getContext('2d'), lbl = root.querySelector('#cg-lbl'), cap = root.querySelector('#cg-cap');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, W / H, 4, 16); cam.position.set(0, 1.4, 8.2); cam.lookAt(0, 0.3, 0);
  const prof = [[0, 0], [0.9, 0], [1.1, 0.25], [0.95, 0.9], [0.55, 1.5], [0.3, 1.9], [0.32, 2.3], [0.42, 2.4]].map(([x, y]) => new T.Vector2(x, y - 1.3));
  const mat = new T.MeshStandardMaterial({ color: 0x9c86ff, metalness: 0.7, roughness: 0.22, envMapIntensity: 1.2 });
  const vase = new T.Mesh(new T.LatheGeometry(prof, 72), mat);
  const ball = new T.Mesh(new T.SphereGeometry(0.55, 48, 32), new T.MeshStandardMaterial({ color: 0xff7a4d, metalness: 0.2, roughness: 0.35, envMapIntensity: 0.8 })); ball.position.set(1.9, -0.75, 0.9);
  const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshStandardMaterial({ color: 0x241d38, roughness: 0.55, metalness: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.3;
  scene.add(vase, ball, floor);
  const key = new T.DirectionalLight(0xffffff, 2.4), hemi = new T.HemisphereLight(0xcfc8ff, 0x1a1428, 0.6); scene.add(key, hemi);
  const P = { ang: 40, int: 60, ro: 22, me: 70 };
  const passes = {}; ['beauty', 'depth', 'wire', 'mask', 'ao', 'comp'].forEach((k) => { const c = document.createElement('canvas'); c.width = W; c.height = H; passes[k] = c; });
  const shot = (k) => passes[k].getContext('2d').drawImage(renderer.domElement, 0, 0, W, H);
  const mDepth = new T.MeshDepthMaterial(), mWire = new T.MeshBasicMaterial({ color: 0xd6ccff, wireframe: true }), mMask = new T.MeshBasicMaterial({ color: 0xffffff }), mAO = new T.MeshStandardMaterial({ color: 0xbbbbbb, roughness: 1, metalness: 0 });
  function renderAll() {
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    const a = (P.ang * Math.PI) / 180; key.position.set(Math.cos(a) * 6, 5, Math.sin(a) * 6); key.intensity = (P.int / 100) * 4;
    mat.roughness = P.ro / 100; mat.metalness = P.me / 100;
    scene.environment = env; scene.background = new T.Color(0x14101f); scene.overrideMaterial = null; renderer.render(scene, cam); shot('beauty');
    scene.environment = null; scene.background = new T.Color(0x000000);
    scene.overrideMaterial = mDepth; renderer.render(scene, cam); shot('depth');
    scene.overrideMaterial = mWire; floor.visible = false; renderer.render(scene, cam); shot('wire');
    scene.overrideMaterial = mMask; renderer.render(scene, cam); shot('mask'); floor.visible = true;
    key.intensity *= 0.25; hemi.intensity = 2.2; scene.overrideMaterial = mAO; scene.background = new T.Color(0x0a0a0a); renderer.render(scene, cam); shot('ao'); hemi.intensity = 0.6;
    scene.overrideMaterial = null;
    /* composite: beauty x occlusion, plus glow and vignette */
    const c = passes.comp.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.drawImage(passes.beauty, 0, 0);
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.85; c.drawImage(passes.ao, 0, 0); c.globalAlpha = 1;
    c.globalCompositeOperation = 'screen'; c.filter = 'blur(14px) brightness(1.2)'; c.globalAlpha = 0.4; c.drawImage(passes.beauty, 0, 0); c.filter = 'none'; c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over'; const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  let cur = 'beauty', pend = 0, seq = 0;
  const paint = (k) => { ctx.drawImage(passes[k], 0, 0); };
  const queue = () => { cancelAnimationFrame(pend); pend = requestAnimationFrame(() => { renderAll(); paint(cur); }); };
  /* latest choice wins: a warp in progress is cancelled rather than swallowing the new click */
  async function show(k) {
    if (k === cur) return;
    const my = ++seq;
    prismCancel(out);
    const snap = document.createElement('canvas'); snap.width = W; snap.height = H; snap.getContext('2d').drawImage(cv, 0, 0);
    const meta = PASSES.find((p) => p[0] === k); lbl.textContent = meta[1]; cap.textContent = meta[2];
    cv.setAttribute('aria-label', `Render of a vase and sphere on a studio floor. Current pass: ${meta[1]}.`);
    cur = k;
    /* the spectral split is used where it relates to the craft: separating or recombining passes */
    await prismSwap({ host: out, from: snap, to: passes[k], dur: 0.85, intensity: 0.9, tilt: 0.15 });
    if (my === seq) paint(cur);
  }
  bindSeg(root, 'pass', show);
  bindRange(root, 'cg-ang', (v) => { P.ang = v; queue(); }); bindRange(root, 'cg-int', (v) => { P.int = v; queue(); }); bindRange(root, 'cg-ro', (v) => { P.ro = v; queue(); }); bindRange(root, 'cg-me', (v) => { P.me = v; queue(); });
  renderAll(); paint('beauty');
  return {
    start() {}, stop() {},
    destroy() { seq++; cancelAnimationFrame(pend); prismCancel(out); [vase.geometry, ball.geometry, ball.material, floor.geometry, floor.material, mat, mDepth, mWire, mMask, mAO].forEach((o) => o.dispose()); scene.overrideMaterial = null; root.remove(); }
  };
}
