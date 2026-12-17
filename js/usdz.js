// iPhone version: bakes one feature into a plain USDZ file for Apple Quick Look.
// Quick Look runs no custom shaders, so water here is a still, reflective surface.
import * as T from 'three';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { mergeGeometries } from './kit.js';
import { buildFeature } from './features.js';

const strip = g => { const o = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) o.setAttribute(k, g.attributes[k].clone()); o.setIndex(g.index ? g.index.clone() : [...Array(g.attributes.position.count).keys()]); return o; };
function streaks() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${.08 + Math.random() * .35})`; x.fillRect(Math.random() * 256, Math.random() * 60 - 30, 1 + Math.random() * 3, 120 + Math.random() * 180); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
export async function exportUSDZ(kit, def) {
  const src = buildFeature(kit, def, { shallow: true }), out = new T.Scene(), groups = new Map();
  const add = (key, mat, g) => { if (!groups.has(key)) groups.set(key, [mat, []]); groups.get(key)[1].push(g); };
  const plain = (m, over = {}) => new T.MeshStandardMaterial({ map: m.map || null, normalMap: m.normalMap || null, roughness: m.roughness ?? .8, metalness: 0, color: m.color || 0xffffff, side: m.side, alphaTest: m.alphaTest || 0, ...over });
  const M = new T.Matrix4(), C = new T.Color();
  for (const o of src.children) {
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) {
      if (o.name === 'pebble' && i % 5 > 1) continue; // Quick Look gets 40% of the cobbles
      o.getMatrixAt(i, M); const g = strip(o.geometry).applyMatrix4(M); let key = o.material.uuid, over = {};
      if (o.name === 'pebble') { o.getColorAt(i, C); const b = Math.round((C.r + C.g + C.b) / 3 * 4); key += b + (C.r > C.b * 1.6); over = { color: C.clone() }; }
      else if (o.material.vertexColors) over = { color: o.material.color.clone().multiply(new T.Color(.55, .62, .28)), vertexColors: false };
      if (!groups.has(key)) add(key, plain(o.material, over), g); else groups.get(key)[1].push(g);
    }
    else if (o.name === 'bed') {
      const aB = o.geometry.attributes.aB, ix = o.geometry.index.array, a = [], b = [];
      for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (Math.max(...t.map(k => aB.getY(k))) > .95) continue; (t.reduce((s, k) => s + aB.getX(k), 0) / 3 > .5 ? b : a).push(...t); }
      for (const [list, m, n, c] of [[a, kit.tex.mulch, kit.tex.mulchN, 0xe8b8a0], [b, kit.tex.gravel, kit.tex.gravelN, 0xffffff]]) if (list.length) { const g = strip(o.geometry); g.setIndex(list); add('bed' + c, new T.MeshStandardMaterial({ map: m, normalMap: n, roughness: .95, color: c }), g); }
    }
    else if (o.name === 'solid') add(o.material.uuid, plain(o.material, { color: o.material.map ? 0xb8b8b4 : 0x1f5a66, roughness: o.material.clearcoat ? .15 : .4 }), strip(o.geometry));
    else if (o.name === 'water') add('water', new T.MeshPhysicalMaterial({ color: 0x1c2b24, roughness: .04, transparent: true, opacity: .62, side: T.FrontSide }), strip(o.geometry));
    else if (o.name === 'fall') add('fall', new T.MeshStandardMaterial({ map: kit.streaks ||= streaks(), color: 0xffffff, roughness: .1, transparent: true, opacity: .8, side: T.DoubleSide }), strip(o.geometry));
  }
  for (const [, [mat, list]] of groups) {
    for (const t of [mat.map, mat.normalMap]) if (t && !mat.alphaTest && !mat.transparent) { t.userData.mimeType = 'image/jpeg'; }
    out.add(new T.Mesh(mergeGeometries(list), mat));
  }
  const buf = await new USDZExporter().parseAsync(out, { quickLookCompatible: true, maxTextureSize: 512 });
  return new Blob([buf], { type: 'model/vnd.usdz+zip' });
}
