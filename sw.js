// Offline cache so the app opens in a backyard with weak signal.
// Bump VERSION whenever any app file changes, so phones pick up the new copy.
const VERSION = 'ipond-ar-2026-12-17a';
const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'js/main.js', 'js/kit.js', 'js/features.js', 'js/usdz.js',
  'vendor/three.module.js', 'vendor/three.core.js',
  'vendor/addons/controls/OrbitControls.js', 'vendor/addons/exporters/USDZExporter.js', 'vendor/addons/libs/fflate.module.js',
  'vendor/addons/loaders/GLTFLoader.js', 'vendor/addons/loaders/HDRLoader.js', 'vendor/addons/objects/GroundedSkybox.js',
  'vendor/addons/utils/BufferGeometryUtils.js', 'vendor/addons/utils/SkeletonUtils.js', 'vendor/addons/utils/WebGLTextureUtils.js',
  'assets/icon-192.png', 'assets/icon-512.png', 'assets/garden.hdr', 'assets/yard.webp',
  ...['rock_moss_set_01', 'rock_moss_set_02', 'namaqualand_boulder_05', 'namaqualand_boulders_01', 'fern_02', 'anthurium_botany_01', 'periwinkle_plant', 'flower_empodium', 'shrub_sorrel_01'].map(f => `assets/${f}.glb`),
  ...['yellow_flower_mulch', 'ganges_river_pebbles', 'dark_rock', 'rock_boulder_dry'].flatMap(f => [`assets/${f}_Diffuse.webp`, `assets/${f}_nor_gl.webp`]),
  ...['pw-stream', 'pw-cascade', 'pw-falls', 'wg-garden', 'wg-retreat', 'wg-estate', 'fs-petite', 'fs-classic', 'fs-grand'].map(id => `assets/thumbs/${id}.webp`),
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return r;
  })));
});
