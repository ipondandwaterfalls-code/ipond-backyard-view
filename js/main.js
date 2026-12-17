// iPond Backyard View: 3D preview, live camera AR (Android), Quick Look AR (iPhone), and photo placement.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';
import { loadKit, U } from './kit.js';
import { CATALOG, buildFeature } from './features.js';

const $ = s => document.querySelector(s), FT = .3048, A = 'assets/';
const ui = document.body.dataset, hint = t => { $('#hint').textContent = t; $('#hint').hidden = !t; };
const canvas = $('#view');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
let ratio = Math.min(devicePixelRatio, 2);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 1, .05, 300), root = new T.Group(); scene.add(root);
const orbit = new OrbitControls(camera, canvas); Object.assign(orbit, { enableDamping: true, maxPolarAngle: 1.52, minPolarAngle: .25, enablePan: false, autoRotateSpeed: .5 });

// ---------- light ----------
const SUN = new T.Vector3(.357, .90, .254), sun = new T.DirectionalLight(0xfff3e0, 3.1), sunDir = SUN.clone();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .018; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
const est = { on: false, sun: 1, env: 1, color: new T.Color(0xfff3e0) };
// Dims whatever is behind the feature (the sky photo or the live camera) when night lights are on.
const dome = new T.Mesh(new T.SphereGeometry(80, 24, 16), new T.MeshBasicMaterial({ color: 0, opacity: .80, side: T.BackSide, depthTest: false, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor }));
dome.renderOrder = -5; dome.visible = false; dome.frustumCulled = false; scene.add(dome);
let sky = null, night = false, feature = null, kit = null, mode = 'view', current = null;
const cache = new Map();

function relight() {
  const n = night, f = feature; U.uGlow.value = n ? 1 : 0; dome.visible = n;
  sun.intensity = n ? .16 : 3.1 * est.sun; sun.color.set(n ? 0x9db8ff : 0xfff3e0); if (!n && est.on) sun.color.copy(est.color);
  scene.environmentIntensity = n ? .05 : .95 * est.env;
  if (kit) kit.spray.uniforms.uLit.value = n ? .8 : Math.min(1, .55 + .4 * est.env);
  if (f) { f.userData.lights.forEach(l => l.visible = n); aimSun(); }
}
function aimSun() {
  const b = feature.userData.foot, r = Math.hypot(b[1] - b[0], b[3] - b[2]) / 2 + .5, c = new T.Vector3((b[0] + b[1]) / 2, 0, (b[2] + b[3]) / 2).applyMatrix4(root.matrixWorld);
  sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 14);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 4, far: 26 }); sun.shadow.camera.updateProjectionMatrix(); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true;
}

// ---------- size overlay ----------
const ruler = new T.Group(); ruler.visible = false; root.add(ruler);
function label(text) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = 'rgba(8,38,44,.88)'; x.beginPath(); x.roundRect(4, 4, 312, 88, 44); x.fill(); x.fillStyle = '#fff'; x.font = '600 48px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 160, 50);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); s.renderOrder = 20; return s;
}
function measure() {
  ruler.clear(); const [x0, x1, z0, z1] = feature.userData.foot, y = .03, m = new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: .95, toneMapped: false });
  const bar = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), b = new T.Mesh(new T.BoxGeometry(Math.max(.018, Math.abs(bx - ax)), .006, Math.max(.018, Math.abs(bz - az))), m); b.position.set((ax + bx) / 2, y, (az + bz) / 2); b.renderOrder = 19; ruler.add(b); return l; };
  const p = .12, w = bar(x0, z1 + p, x1, z1 + p), d = bar(x1 + p, z0, x1 + p, z1); bar(x0, z1 + p - .06, x0, z1 + p + .06); bar(x1, z1 + p - .06, x1, z1 + p + .06); bar(x1 + p - .06, z0, x1 + p + .06, z0); bar(x1 + p - .06, z1, x1 + p + .06, z1);
  const k = .24 + Math.max(w, d) * .075, put = (t, x, z) => { const s = label(t); s.position.set(x, .12, z); s.scale.set(k, k * .3, 1); ruler.add(s); };
  put(Math.round(w / FT) + ' ft', (x0 + x1) / 2, z1 + p); put(Math.round(d / FT) + ' ft', x1 + p, (z0 + z1) / 2);
}

// ---------- choosing a feature ----------
async function choose(id) {
  const def = CATALOG.find(d => d.id === id) || CATALOG[0]; current = def;
  ui.group = def.group; document.querySelectorAll('[data-id]').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === def.id)); document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === def.group)); document.querySelectorAll('[data-id]').forEach(b => b.hidden = b.dataset.group !== def.group);
  $('#name').textContent = def.name + (def.group === 'Pondless' ? ' pondless waterfall' : def.group === 'Ponds' ? ' pond' : ' fountainscape'); $('#size').textContent = def.size + '. ' + def.note + '.';
  if (!kit) return;
  if (!cache.has(def.id)) { ui.busy = '1'; await new Promise(r => setTimeout(r, 30)); cache.set(def.id, buildFeature(kit, def)); delete ui.busy; }
  if (current !== def) return;
  if (feature) root.remove(feature);
  feature = cache.get(def.id); root.add(feature); root.updateMatrixWorld(true); measure(); relight(); volume(); usdz.reset();
  if (mode === 'view') frameView();
}
function frameView() {
  const b = feature.userData.foot, r = Math.hypot(b[1] - b[0], b[3] - b[2]) / 2, top = feature.userData.top, tall = innerHeight > innerWidth;
  const d = r * (tall ? 2.5 : 1.75) + .5, c = new T.Vector3((b[0] + b[1]) / 2, Math.max(.15, top * .3) - (tall ? r * .28 : r * .12), (b[2] + b[3]) / 2);
  orbit.target.copy(c); orbit.minDistance = Math.max(.7, r * .6); orbit.maxDistance = d * 2.2; camera.position.set(c.x + d * .30, c.y + d * .40, c.z + d * .88); orbit.update();
}

// ---------- sound ----------
let snd = null;
function volume() { if (snd) snd.gain.gain.setTargetAtTime(snd.on ? (feature?.userData.sound || .4) * .55 * near() : 0, snd.ctx.currentTime, .25); }
const camPos = new T.Vector3(), near = () => { cam().getWorldPosition(camPos); return 1 / (1 + (camPos.distanceTo(root.position) / 4) ** 2) * 1.5; };
function toggleSound() {
  if (!snd) {
    const ctx = new AudioContext(), len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = .96 * b + .04 * w; d[i] = w * .22 + b * 2.4; } for (let i = 0; i < 4000; i++) { const t = i / 4000; d[i] = d[i] * t + d[len - 4000 + i] * (1 - t); } }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = 4 - 4000 / ctx.sampleRate; const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination);
    [[420, .7, .9, .23], [1500, .6, .5, .61], [3800, .8, .26, 1.7]].forEach(([f, q, g, l]) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const a = ctx.createGain(); a.gain.value = g; const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = l; og.gain.value = g * .22; o.connect(og).connect(a.gain); o.start(); src.connect(b).connect(a).connect(gain); });
    src.start(); snd = { ctx, gain, on: false };
  }
  snd.on = !snd.on; snd.ctx.resume(); volume(); $('#sound').setAttribute('aria-pressed', snd.on);
}

// ---------- live AR (Android Chrome) ----------
const ar = { session: null, src: null, placed: false, wantPlace: false, anchor: null, probe: null, seen: false, base: new T.Vector3(), off: new T.Vector3(), yaw: 0 };
const cam = () => mode === 'ar' && renderer.xr.isPresenting ? (renderer.xr.getCamera().cameras[0] || renderer.xr.getCamera()) : camera;
async function startAR() {
  let s; try { s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'light-estimation', 'anchors'], domOverlay: { root: $('#app') } }); }
  catch (e) { hint(e.name === 'NotAllowedError' ? 'Camera access is off. Allow it for this site, then try again.' : 'Live view could not start: ' + e.message); return; }
  Object.assign(ar, { session: s, src: null, placed: false, wantPlace: false, anchor: null, probe: null, seen: false, yaw: 0 }); setMode('ar');
  renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local'); s.addEventListener('end', endAR);
  await renderer.xr.setSession(s);
  ar.src = await s.requestHitTestSource({ space: await s.requestReferenceSpace('viewer') });
  if (s.requestLightProbe) s.requestLightProbe().then(p => ar.probe = p).catch(() => {});
  hint('Point at the ground and move the phone slowly side to side');
}
function endAR() { ar.session = null; est.on = false; est.sun = est.env = 1; sunDir.copy(SUN); renderer.xr.enabled = false; setMode('view'); }
const V1 = new T.Vector3(), V2 = new T.Vector3(), Q1 = new T.Quaternion();
function arFrame(frame, t) {
  const ref = renderer.xr.getReferenceSpace();
  if (ar.probe && frame.getLightEstimate && t - (est.t || 0) > .6) { est.t = t; const e = frame.getLightEstimate(ar.probe); if (e) readLight(e); }
  if (!ar.placed && ar.src) {
    const hit = frame.getHitTestResults(ar.src).find(h => { const p = h.getPose(ref); if (!p) return false; V1.set(0, 1, 0).applyQuaternion(Q1.copy(p.transform.orientation)); return V1.y > .8; });
    if (hit) {
      const p = hit.getPose(ref).transform.position; cam().getWorldPosition(V2);
      if (!ar.seen) { ar.seen = true; root.position.copy(p); root.visible = true; $('#place').disabled = false; hint('Aim where you want it, then tap Place it here'); } else root.position.lerp(V1.copy(p), .22);
      root.rotation.y = Math.atan2(V2.x - root.position.x, V2.z - root.position.z) + ar.yaw; root.updateMatrixWorld(true); aimSun();
      if (ar.wantPlace) {
        ar.wantPlace = false; ar.placed = true; ui.placed = '1'; ar.yaw = 0; navigator.vibrate?.(25); hint('Drag to move. Twist with two fingers to turn.'); setTimeout(() => ar.placed && hint(''), 5000);
        hit.createAnchor?.().then(a => { ar.anchor = a; ar.base = null; }).catch(() => {});
      }
    } else if (ar.wantPlace) { ar.wantPlace = false; hint('No ground found there yet. Aim at the lawn a few steps ahead.'); }
  }
  if (ar.placed && ar.anchor && frame.trackedAnchors?.has(ar.anchor)) { // follow small tracking corrections
    const p = frame.getPose(ar.anchor.anchorSpace, ref)?.transform.position;
    if (p) { if (ar.base) { V1.set(p.x - ar.base.x, p.y - ar.base.y, p.z - ar.base.z); if (V1.length() > .004) { root.position.add(V1); ar.base.copy(p); root.updateMatrixWorld(true); aimSun(); } } else ar.base = new T.Vector3().copy(p); }
  }
}
function readLight(e) { // match the sun direction, color and brightness the camera sees
  const i = e.primaryLightIntensity, d = e.primaryLightDirection, c = e.sphericalHarmonicsCoefficients, m = Math.max(i.x, i.y, i.z, .001), amb = (c[0] + c[1] + c[2]) / 3;
  est.on = true; est.sun = T.MathUtils.clamp(m / 3.2, .10, 1.25); est.env = T.MathUtils.clamp(amb * .9, .30, 1.5);
  est.color.setRGB(i.x / m, i.y / m, i.z / m).lerp(new T.Color(1, 1, 1), .4); V1.set(d.x, Math.max(.35, d.y), d.z).normalize(); if (V1.angleTo(sunDir) > .12) sunDir.copy(V1); relight();
}

// ---------- touch: drag to move, twist to turn (live AR and photo) ----------
const touches = new Map(), ray = new T.Raycaster(), plane = new T.Plane(), ndc = new T.Vector2(); let grab = null, twist = 0;
function ground(e) {
  const r = canvas.getBoundingClientRect(), w = mode === 'ar' ? innerWidth : r.width, h = mode === 'ar' ? innerHeight : r.height; ndc.set(((e.clientX - (mode === 'ar' ? 0 : r.left)) / w) * 2 - 1, 1 - ((e.clientY - (mode === 'ar' ? 0 : r.top)) / h) * 2);
  const c = cam(), inv = new T.Matrix4().copy(c.projectionMatrix).invert(); ray.ray.origin.setFromMatrixPosition(c.matrixWorld); ray.ray.direction.set(ndc.x, ndc.y, .5).applyMatrix4(inv).applyMatrix4(c.matrixWorld).sub(ray.ray.origin).normalize();
  plane.set(V2.set(0, 1, 0), -root.position.y); const p = ray.ray.intersectPlane(plane, new T.Vector3()); return p && p.distanceTo(ray.ray.origin) < 30 ? p : null;
}
const stage = $('#stage'), angle = () => { const [a, b] = [...touches.values()]; return Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX); };
stage.addEventListener('pointerdown', e => { if (mode === 'view') return; stage.setPointerCapture(e.pointerId); touches.set(e.pointerId, e); const g = ground(e); grab = touches.size === 1 && g ? g.sub(root.position) : null; if (touches.size === 2) twist = angle(); });
stage.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, e);
  if (touches.size === 2) { const a = angle(); let d = a - twist; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; twist = a; if (mode === 'ar' && !ar.placed) ar.yaw -= d; root.rotation.y -= d; }
  else if (grab && (mode === 'photo' || ar.placed)) { const g = ground(e); if (g) { g.sub(grab); root.position.set(g.x, root.position.y, g.z); } }
  root.updateMatrixWorld(true); aimSun();
});
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { touches.delete(e.pointerId); grab = null; });
stage.addEventListener('wheel', e => { if (mode === 'photo') { root.rotation.y += e.deltaY * .0015; root.updateMatrixWorld(true); aimSun(); } }, { passive: true });

// ---------- photo of the yard ----------
const photo = { img: $('#photo'), tilt: 14 };
$('#file').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return; photo.img.src = URL.createObjectURL(f); e.target.value = '';
  try { await photo.img.decode(); } catch { hint('That file would not open as a photo. Try a JPG.'); return; }
  setMode('photo'); hint('Drag to move. Twist with two fingers to turn. Slide until it sits flat on the lawn.'); setTimeout(() => mode === 'photo' && hint(''), 6000);
});
function photoCam() { camera.position.set(0, 1.55, 0); camera.rotation.set(-photo.tilt * Math.PI / 180, 0, 0); camera.updateMatrixWorld(); }
$('#tilt').addEventListener('input', e => { photo.tilt = +e.target.value; photoCam(); });
async function savePhoto() {
  const c = document.createElement('canvas'), i = photo.img, k = Math.min(1, 2400 / Math.max(i.naturalWidth, i.naturalHeight)); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k;
  const old = renderer.getPixelRatio(), r = canvas.getBoundingClientRect(); renderer.setPixelRatio(Math.min(3, c.width / r.width)); tick(performance.now()); // sharper still frame
  const x = c.getContext('2d'); x.drawImage(i, 0, 0, c.width, c.height); x.drawImage(canvas, 0, 0, c.width, c.height);
  x.font = `600 ${c.width * .026}px system-ui,sans-serif`; x.fillStyle = 'rgba(255,255,255,.92)'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 8; x.fillText('iPond and Landscapes   ' + $('#name').textContent + ', ' + current.size, c.width * .03, c.height - c.width * .03);
  renderer.setPixelRatio(old); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)), file = new File([b], 'ipond-' + current.id + '.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Your water feature' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  $('#shot img').src = URL.createObjectURL(b); $('#shot').hidden = false;
}

// ---------- iPhone: Apple Quick Look ----------
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const usdz = {
  url: null, reset() { if (this.url) URL.revokeObjectURL(this.url); this.url = null; if (caps.ios) $('#go').textContent = 'See it in the yard'; },
  async go() {
    if (!this.url) { $('#go').disabled = true; $('#go').textContent = 'Getting it ready'; const id = current.id; try { const { exportUSDZ } = await import('./usdz.js'); const b = await exportUSDZ(kit, current); if (id === current.id) { this.url = URL.createObjectURL(b); $('#ql').href = this.url + '#allowsContentScaling=0'; $('#go').textContent = 'Open the camera'; } } catch (e) { hint('Camera view failed to build: ' + e.message); $('#go').textContent = 'See it in the yard'; } $('#go').disabled = false; }
    else $('#ql').click();
  }
};

// ---------- modes ----------
const caps = { xr: false, ios: false };
function setMode(m) {
  mode = ui.mode = m; delete ui.placed; hint(''); orbit.enabled = m === 'view'; if (sky) sky.visible = m === 'view'; photo.img.hidden = m !== 'photo'; $('#place').disabled = true; touches.clear();
  root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); root.visible = m !== 'ar';
  if (m === 'photo') { sunDir.set(.45, .80, .40).normalize(); const r = feature.userData.foot; root.position.set(0, 0, -(2.6 + (r[3] - r[2]))); }
  else if (m === 'view') sunDir.copy(SUN).normalize();
  root.updateMatrixWorld(true); fit(); if (feature) { relight(); if (m === 'view') frameView(); }
}
function fit() {
  if (renderer.xr.isPresenting) return; let w = innerWidth, h = innerHeight; const i = photo.img;
  if (mode === 'photo' && i.naturalWidth) { const k = Math.min(w / i.naturalWidth, h / i.naturalHeight); w = i.naturalWidth * k; h = i.naturalHeight * k; }
  renderer.setPixelRatio(ratio); renderer.setSize(w, h); for (const e of [canvas, i]) { e.style.width = w + 'px'; e.style.height = h + 'px'; e.style.left = (innerWidth - w) / 2 + 'px'; e.style.top = (innerHeight - h) / 2 + 'px'; }
  camera.aspect = w / h; if (mode === 'photo') { const long = 68 * Math.PI / 180; camera.fov = (w > h ? 2 * Math.atan(Math.tan(long / 2) / camera.aspect) : long) * 180 / Math.PI; photoCam(); } else camera.fov = 46; camera.updateProjectionMatrix();
}
addEventListener('resize', fit);

// ---------- loop ----------
let slow = 0, last = 0;
function tick(ms, frame) {
  const t = ms / 1000, dt = t - last; last = t; U.uTime.value = t % 3600;
  if (!feature) return;
  if (mode === 'view') { orbit.update(); if (camera.position.y < .12) camera.position.y = .12; }
  if (frame && ar.session) arFrame(frame, t);
  feature.userData.update(t); dome.position.setFromMatrixPosition(cam().matrixWorld);
  U.uPix.value = (renderer.xr.isPresenting ? 1800 : canvas.height) * cam().projectionMatrix.elements[5] * .5;
  if (snd?.on && Math.floor(t * 3) !== Math.floor((t - dt) * 3)) volume();
  renderer.render(scene, camera);
  if (mode !== 'ar' && dt > .04 && dt < .3) { if (++slow > 40 && ratio > 1) { ratio = Math.max(1, ratio - .5); slow = 0; fit(); } } else slow = Math.max(0, slow - .5);
}

// ---------- interface ----------
$('#tabs').innerHTML = [...new Set(CATALOG.map(d => d.group))].map(g => `<button role="tab" data-tab="${g}">${g}</button>`).join('');
$('#cards').innerHTML = CATALOG.map(d => `<button data-id="${d.id}" data-group="${d.group}"><img src="${A}thumbs/${d.id}.webp" alt="" width="120" height="90" loading="lazy"><b>${d.name}</b><span>${d.size}</span></button>`).join('');
$('#tabs').onclick = e => { const g = e.target.dataset.tab; if (g) pickFeature(CATALOG.find(d => d.group === g).id); };
$('#cards').onclick = e => { const b = e.target.closest('[data-id]'); if (b) pickFeature(b.dataset.id); };
const pickFeature = id => { choose(id); try { history.replaceState(null, '', '#' + id); } catch {} };
$('#night').onclick = () => { night = !night; $('#night').setAttribute('aria-pressed', night); relight(); };
$('#sound').onclick = toggleSound;
$('#ruler').onclick = () => { ruler.visible = !ruler.visible; $('#ruler').setAttribute('aria-pressed', ruler.visible); };
$('#go').onclick = () => caps.xr ? startAR() : caps.ios ? usdz.go() : $('#file').click();
$('#usephoto').onclick = () => $('#file').click();
$('#place').onclick = () => { ar.wantPlace = true; };
$('#move').onclick = () => { ar.placed = false; ar.anchor = null; ar.seen = false; delete ui.placed; hint('Aim where you want it, then tap Place it here'); };
$('#save').onclick = savePhoto; $('#shot button').onclick = () => { $('#shot').hidden = true; };
$('#back').onclick = () => { if (ar.session) ar.session.end(); else setMode('view'); };
$('#app').addEventListener('beforexrselect', e => { e.preventDefault(); });

async function boot() {
  fit(); choose(location.hash.slice(1));
  caps.xr = !!(await navigator.xr?.isSessionSupported?.('immersive-ar').catch(() => false)); caps.ios = !caps.xr && isIOS && document.createElement('a').relList.supports('ar');
  ui.caps = caps.xr ? 'xr' : caps.ios ? 'ios' : 'photo'; $('#go').textContent = caps.xr || caps.ios ? 'See it in the yard' : 'Place it in a yard photo';
  const bar = p => { $('#bar').style.width = Math.round(p * 100) + '%'; };
  try {
    const [k, hdr, bg] = await Promise.all([loadKit(A, p => bar(p * .9)), new HDRLoader().setDataType(T.FloatType).loadAsync(A + 'garden.hdr'), new T.TextureLoader().loadAsync(A + 'yard.webp')]);
    const d = hdr.image.data; for (let i = 0; i < d.length; i++) if (d[i] > 6) d[i] = 6; // the sun itself is the directional light
    hdr.mapping = T.EquirectangularReflectionMapping; const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose();
    bg.colorSpace = T.SRGBColorSpace; bg.anisotropy = 8; sky = new GroundedSkybox(bg, 2.0, 90); sky.material.toneMapped = false; sky.position.y = 2.0 - .01; sky.renderOrder = -10; scene.add(sky);
    kit = k; bar(1); await choose(current.id); ui.ready = '1'; renderer.setAnimationLoop(tick);
  } catch (e) { console.error(e); $('#loadmsg').textContent = 'Could not load the 3D models. Check your signal and reload. (' + e.message + ')'; }
}
window.app = { renderer, scene, camera, orbit, root, choose, tick, setMode, get feature() { return feature; }, get kit() { return kit; }, get mode() { return mode; }, ar, caps, est, photo };
boot();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
