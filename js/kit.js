// Loads the scanned rocks and plants once, and holds every material the water features share.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Shared shader inputs. uGlow: 0 day, 1 night lights on.
export const U = { uTime: { value: 0 }, uGlow: { value: 0 }, uNoise: { value: null }, uPix: { value: 900 } };

// ---------- tileable noise: RG = slope, B = height, A = fine height ----------
function noiseTexture(n = 256) {
  const layer = (cells, seed) => {
    const r = new Float32Array(cells * cells);
    let s = seed;
    for (let i = 0; i < r.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; r[i] = s / 4294967296; }
    const f = t => t * t * t * (t * (t * 6 - 15) + 10);
    return (x, y) => {
      x = x * cells / n; y = y * cells / n;
      const i = Math.floor(x), j = Math.floor(y), u = f(x - i), v = f(y - j), a = i % cells, b = j % cells, c = (a + 1) % cells, d = (b + 1) % cells;
      return (r[b * cells + a] * (1 - u) + r[b * cells + c] * u) * (1 - v) + (r[d * cells + a] * (1 - u) + r[d * cells + c] * u) * v;
    };
  };
  const oct = [[8, .5], [16, .27], [32, .15], [64, .08]].map(([c, w], i) => [layer(c, 77 + i * 991), w]);
  const fine = [[32, .55], [64, .3], [128, .15]].map(([c, w], i) => [layer(c, 4021 + i * 37), w]);
  const h = new Float32Array(n * n), g = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    h[y * n + x] = oct.reduce((a, [f, w]) => a + f(x, y) * w, 0);
    g[y * n + x] = fine.reduce((a, [f, w]) => a + f(x, y) * w, 0);
  }
  const px = new Uint8Array(n * n * 4), q = v => Math.max(0, Math.min(255, v * 255));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, r = y * n + (x + 1) % n, u = ((y + 1) % n) * n + x;
    px.set([q(.5 + (h[r] - h[i]) * 7), q(.5 + (h[u] - h[i]) * 7), q((h[i] - .5) * 1.7 + .5), q((g[i] - .5) * 1.7 + .5)], i * 4);
  }
  const t = new T.DataTexture(px, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const patch = (m, key, fn) => {
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, m.userData.uniforms || {}); fn(s); };
  return m;
};
const sub = (src, pairs) => pairs.reduce((a, [k, v]) => {
  if (!a.includes(k)) throw new Error('shader hook missing: ' + k);
  return a.replace(k, v);
}, src);
const CAUSTIC = `
 float caustic(vec2 p){
  float a=texture2D(uNoise,p*.75+vec2(uTime*.021,uTime*.013)).b,b=texture2D(uNoise,p*.83+vec2(-uTime*.017,uTime*.019)+.37).b;
  return pow(1.-min(1.,abs(a-b)*3.4),5.);
 }`;

// ---------- rock: warm buff tone, wet line, contact shading, caustics ----------
export function rockMaterial(src) {
  const m = new T.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap || null, roughness: .9, metalness: 0, normalScale: new T.Vector2(1.15, 1.15) });
  return patch(m, 'rock', s => {
    s.vertexShader = sub(s.vertexShader, [
      ['#include <common>', '#include <common>\nattribute vec4 iW;varying vec4 vI;varying vec3 vL;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvI=iW;vL=(instanceMatrix*vec4(transformed,1.)).xyz;']]);
    s.fragmentShader = sub(s.fragmentShader, [
      ['#include <common>', '#include <common>\nvarying vec4 vI;varying vec3 vL;uniform sampler2D uNoise;uniform float uTime;float wet;' + CAUSTIC],
      ['#include <map_fragment>', `#include <map_fragment>
       float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
       diffuseColor.rgb=mix(vec3(lum)*vec3(1.16,1.,.76),diffuseColor.rgb,vI.z);
       float nz=texture2D(uNoise,vL.xz*.9+vL.y*.6).b;
       diffuseColor.rgb*=.86+.28*nz;
       wet=vI.y*(1.-smoothstep(vI.x+.015,vI.x+.09+nz*.13,vL.y));
       diffuseColor.rgb*=mix(1.,.5,wet);
       diffuseColor.rgb*=mix(.36,1.,smoothstep(vI.w-.03,vI.w+.15,vL.y));
       if(vL.y<vI.x)diffuseColor.rgb*=1.+1.5*vI.y*caustic(vL.xz);`],
      ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.30,wet);']]);
  });
}

// ---------- ground: mulch blended into river gravel, ragged edge into the lawn ----------
export function bedMaterial(kit) {
  const m = new T.MeshStandardMaterial({ map: kit.tex.mulch, normalMap: kit.tex.mulchN, roughness: .95, normalScale: new T.Vector2(1.5, 1.5) });
  m.userData.uniforms = { uGrav: { value: kit.tex.gravel }, uGravN: { value: kit.tex.gravelN } };
  return patch(m, 'bed', s => {
    s.vertexShader = sub(s.vertexShader, [
      ['#include <common>', '#include <common>\nattribute vec4 aB;varying vec4 vB;varying vec3 vL;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvB=aB;vL=position;']]);
    s.fragmentShader = sub(s.fragmentShader, [
      ['#include <common>', '#include <common>\nvarying vec4 vB;varying vec3 vL;uniform sampler2D uNoise,uGrav,uGravN;uniform float uTime;float gk;vec2 gp;float wet;' + CAUSTIC],
      ['#include <map_fragment>', `
       vec4 nz=texture2D(uNoise,vL.xz*.7);vec4 nf=texture2D(uNoise,vL.xz*2.9+.3);
       if(vB.y+(nz.b-.5)*.24+(nf.a-.5)*.3>.94)discard;
       gp=vL.xz*1.25+vec2(vL.y*.8,-vL.y*.6);
       gk=smoothstep(.36,.62,vB.x+(nf.b-.5)*.5);
       vec3 mul=texture2D(map,vMapUv).rgb*vec3(.60,.47,.40)*(.66+.50*nz.b);
       vec3 gra=texture2D(uGrav,gp).rgb*vec3(1.25,1.17,1.04);
       diffuseColor.rgb*=mix(mul,gra,gk)*vB.w;
       float under=vB.z-vL.y;
       wet=smoothstep(-.1,0.,under)*gk;
       diffuseColor.rgb*=mix(1.,.55,wet);
       if(under>0.)diffuseColor.rgb*=1.+1.7*caustic(vL.xz)*smoothstep(0.,.08,under);`],
      ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.25,wet);'],
      ['#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'mix(texture2D(normalMap,vNormalMapUv),texture2D(uGravN,gp),gk)')]]);
  });
}

// ---------- water: one material for surfaces, one for falling sheets ----------
// aW = flow.x, flow.z, foam, depth(m). aF = edge fade.
export function waterMaterial(kind, opt = {}) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: kind === 'fall' ? .16 : .05, metalness: 0, side: T.DoubleSide, transparent: true, depthWrite: false,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
  m.envMapIntensity = kind === 'fall' ? .9 : 1;
  m.userData.uniforms = { uImp: { value: opt.impact || new T.Vector4(0, 0, 0, 0) }, uMurk: { value: opt.murk || 2.2 }, uAmt: { value: opt.amount ?? 1 }, uRep: { value: opt.repeat || 1 } };
  const fall = kind === 'fall';
  return patch(m, 'water-' + kind, s => {
    s.vertexShader = sub(s.vertexShader, [
      ['#include <common>', `#include <common>
       attribute vec4 aW;attribute float aF;varying vec4 vW;varying float vF;varying vec3 vL,vNx,vNz;varying vec2 vS;uniform float uTime;uniform vec4 uImp;`],
      ['#include <begin_vertex>', `#include <begin_vertex>
       vW=aW;vF=aF;vL=position;vS=uv;
       ${fall ? `transformed+=objectNormal*(.010*sin(uv.x*31.+uTime*5.)+.007*sin(uv.x*73.-uTime*8.+uv.y*9.))*uv.y*step(.5,aW.x);`
        : `float di=distance(position.xz,uImp.xy);
           transformed.y+=uImp.z*.012*sin(di*23.-uTime*8.5)*exp(-di*1.7)+.0022*sin(position.x*31.+uTime*4.)*cos(position.z*27.-uTime*5.);`}`],
      ['#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvNx=normalMatrix*vec3(1.,0.,0.);vNz=normalMatrix*vec3(0.,0.,1.);']]);
    const common = `#include <common>
      varying vec4 vW;varying float vF;varying vec3 vL,vNx,vNz;varying vec2 vS;uniform sampler2D uNoise;uniform float uTime,uMurk,uAmt,uRep,uGlow;uniform vec4 uImp;float foam,body,fA;vec2 slope;`;
    s.fragmentShader = sub(s.fragmentShader, fall ? [
      ['#include <common>', common],
      ['#include <map_fragment>', `
       float v=vS.y,t=uTime;vec2 q=vec2(vS.x*uRep,v);
       float wob=(texture2D(uNoise,vec2(q.x*.6,v*.35-t*.5)).b-.5);
       float flux=texture2D(uNoise,vec2(q.x*.83+.2,t*.045)).b;
       vec4 a=texture2D(uNoise,vec2(q.x*2.1+wob*.10,v*.22-t*.92)),b=texture2D(uNoise,vec2(q.x*4.7+wob*.16,v*.31-t*1.17)),c=texture2D(uNoise,vec2(q.x*9.5,v*.5-t*1.5));
       float thread=a.b*.45+b.b*.35+c.a*.2;
       float thick=smoothstep(.16,.62,flux*.55+thread*.62-v*.12*vW.y);
       float side=vF+(thread-.5)*.25;
       foam=smoothstep(.50,.80,thread+v*.22*vW.y);
       foam=max(foam*(.35+.65*v),smoothstep(.80,1.,v)*vW.y*.85);
       slope=(a.rg-.5)*1.5+(b.rg-.5)*1.3;
       body=thick*smoothstep(.0,.22,side)*uAmt;
       fA=body*clamp(.12+foam*.86,0.,.93);
       diffuseColor.rgb=mix(vec3(.50,.57,.58),vec3(.97,.985,1.),foam);`],
      ['#include <normal_fragment_maps>', 'normal=normalize(normal+vNx*slope.x+vec3(0.,slope.y*.5,0.));']
    ] : [
      ['#include <common>', common],
      ['#include <map_fragment>', `
       vec2 p=vL.xz,fl=vW.xy;float sp=length(fl);
       float ph=fract(uTime*.7),p2=fract(ph+.5),k=abs(ph*2.-1.);
       vec4 n1=mix(texture2D(uNoise,p*1.7-fl*ph*1.4),texture2D(uNoise,p*1.7-fl*p2*1.4+.41),k);
       vec4 n2=mix(texture2D(uNoise,p*4.3-fl*ph*2.2+.2),texture2D(uNoise,p*4.3-fl*p2*2.2+.73),k);
       vec4 n3=texture2D(uNoise,p*1.1+vec2(uTime*.018,-uTime*.023));
       slope=(n1.rg-.5)*(.12+sp*.75)+(n2.rg-.5)*(.07+sp*.75)+(n3.rg-.5)*.13;
       vec2 dv=p-uImp.xy;float di=length(dv);
       slope+=uImp.z*.20*normalize(dv+1e-4)*cos(di*23.-uTime*8.5)*exp(-di*1.6);
       float cells=n2.b*.55+n2.a*.25+n1.b*.2;
       foam=smoothstep(1.-vW.z*.78,1.12-vW.z*.42,cells+vW.z*.16)*step(.02,vW.z);
       float ab=1.-exp(-vW.w*uMurk);
       body=ab;
       diffuseColor.rgb=mix(mix(vec3(.30,.30,.22),vec3(.045,.075,.058),ab),vec3(.93,.96,.97),foam);`],
      ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,foam);'],
      ['#include <normal_fragment_maps>', 'normal=normalize(normal+vNx*slope.x+vNz*slope.y);']
    ]);
    s.fragmentShader = sub(s.fragmentShader, [
      ['#include <opaque_fragment>', fall
        ? `gl_FragColor=vec4(totalDiffuse*fA+totalSpecular*fA*.55,fA);`
        : `float fr=.02+.98*pow(1.-saturate(dot(normal,normalize(vViewPosition))),5.);
           float al=clamp(body*.80+fr*.50+.06,0.,.95);al=mix(al,.92,foam)*vF;
           gl_FragColor=vec4(totalDiffuse*al+totalSpecular*vF*(1.-foam*.6),al);`],
      ['#include <premultiplied_alpha_fragment>', '']]);
  });
}

// ---------- spray ----------
export function sprayMaterial() {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uLit: { value: 1 } },
    vertexShader: `attribute vec4 aV;uniform float uTime,uPix;varying float vA;
     void main(){float life=.22+aV.w*.3,t=fract(uTime/life*.8+aV.w*17.3)*life;
      vec3 p=position+aV.xyz*t+vec3(0.,-4.9*t*t,0.);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(uPix*(.005+.006*fract(aV.w*91.))/-mv.z,1.,9.);vA=(1.-t/life)*.6;}`,
    fragmentShader: `uniform float uGlow,uLit;varying float vA;
     void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.15,.5,d))*vA;
      gl_FragColor=vec4(mix(vec3(1.),vec3(1.,.72,.38),uGlow)*uLit,a);}` });
}

// ---------- plants ----------
function plantMaterial(src, tint) {
  return new T.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap || null, roughness: .72, side: T.DoubleSide, alphaTest: .45, color: tint });
}
const swayPatch = (m, key) => patch(m, key, s => {
  s.vertexShader = sub(s.vertexShader, [['#include <common>', '#include <common>\nuniform float uTime;'],
    ['#include <begin_vertex>', `#include <begin_vertex>
     vec3 io=vec3(instanceMatrix[3]);float sw=transformed.y*transformed.y*.16;
     transformed.x+=sw*sin(uTime*1.3+io.x*3.+io.z*2.);transformed.z+=sw*cos(uTime*1.1+io.z*3.);`]]);
});

function tuftGeometry(blades, spread, lean, seed) {
  let s = seed; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pos = [], col = [], idx = [], seg = 5;
  for (let b = 0; b < blades; b++) {
    const a = R() * 6.283, h = .62 + R() * .42, out = lean * (.35 + R()), w = .008 + R() * .007, ox = (R() - .5) * spread, oz = (R() - .5) * spread, base = pos.length / 3, tone = .75 + R() * .5;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, r = out * t ** 1.9, y = h * (t - .30 * lean * t * t * t), ww = w * (1 - t ** 2.2);
      for (const k of [-1, 1]) {
        pos.push(ox + Math.sin(a) * r + Math.cos(a) * ww * k, y, oz + Math.cos(a) * r - Math.sin(a) * ww * k);
        const g = tone * (.35 + .75 * t); col.push(g * (.75 + .35 * t), g, g * .42);
      }
      if (i) { const q = base + i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

function pebbleGeometry(seed) {
  const src = new T.IcosahedronGeometry(1, 1), p = src.attributes.position, n = p.count, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < n; i++) {
    const v = new T.Vector3().fromBufferAttribute(p, i), k = v.toArray().map(x => x.toFixed(3)).join();
    if (!map.has(k)) {
      map.set(k, pos.length / 3);
      const r = 1 + .13 * Math.sin(v.x * 2.3 + seed) + .10 * Math.sin(v.y * 3.1 + seed * 2) + .12 * Math.sin(v.z * 2.7 - seed);
      pos.push(v.x * r, v.y * r * .56, v.z * r * (.70 + .08 * seed));
    }
    idx.push(map.get(k));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * .22 + .5 + seed * .13, pos[i + 2] * .22 + pos[i + 1] * .1 + .5);
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g;
}

function lilyGeometry() {
  const pos = [0, 0, 0], col = [.30, .42, .13], idx = [], n = 30;
  for (let r = 1; r <= 3; r++) for (let i = 0; i <= n; i++) {
    const a = .16 + (6.283 - .32) * i / n, rr = r / 3 * (1 + .015 * Math.sin(a * 9));
    pos.push(Math.cos(a) * rr, r === 3 ? .02 + .012 * Math.sin(a * 7) : .004 * r, Math.sin(a) * rr);
    const v = .8 + .25 * Math.abs(Math.sin(a * 8)); col.push(.16 * v + (r === 3 ? .08 : 0), .32 * v, .09 * v);
  }
  for (let i = 0; i < n; i++) { idx.push(0, 1 + i + 1, 1 + i); for (let r = 0; r < 2; r++) { const a = 1 + r * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bloomGeometry() {
  const pos = [], col = [], idx = [];
  [[9, 1, .22], [8, .82, .62], [6, .55, 1.05]].forEach(([n, len, up], ring) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + ring * .35, b = pos.length / 3;
      for (let k = 0; k <= 4; k++) {
        const t = k / 4, r = len * t * Math.cos(up), y = len * t * Math.sin(up) + .12 * t * t, w = .20 * len * Math.sin(Math.PI * Math.min(1, t * .86 + .12));
        for (const s of [-1, 1]) { pos.push(Math.cos(a) * r - Math.sin(a) * w * s, y, Math.sin(a) * r + Math.cos(a) * w * s); col.push(.95, .55 + .38 * (1 - t) + ring * .05, .70 + .22 * (1 - t)); }
        if (k) { const q = b + k * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
      }
    }
  });
  const c = new T.SphereGeometry(.17, 8, 6).toNonIndexed(), o = pos.length / 3, cp = c.attributes.position;
  for (let i = 0; i < cp.count; i++) { pos.push(cp.getX(i), cp.getY(i) + .2, cp.getZ(i)); col.push(1, .66, .08); idx.push(o + i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------- koi ----------
function koiGeometry() {
  const pos = [], idx = [], S = 22, N = 12;
  for (let i = 0; i <= S; i++) {
    const t = i / S, w = .118 * Math.sin(Math.PI * Math.min(1, t * .93 + .035)) ** .62 * (1 - .50 * t * t) * (t > .9 ? 1 - (t - .9) * 4 : 1), h = w * 1.14;
    for (let j = 0; j < N; j++) { const a = j / N * 6.283; pos.push(Math.cos(a) * w, Math.sin(a) * h, .40 - t * .74); }
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  const fin = pts => { const o = pos.length / 3; pts.forEach(p => pos.push(...p)); for (let i = 1; i < pts.length - 1; i++) idx.push(o, o + i, o + i + 1); };
  fin([[0, 0, -.30], [0, .13, -.52], [0, .03, -.46], [0, -.10, -.54]]);
  fin([[0, .10, .13], [0, .175, .06], [0, .12, -.10], [0, .07, -.14]]);
  for (const s of [-1, 1]) fin([[s * .085, -.05, .20], [s * .23, -.07, .11], [s * .20, -.07, .04], [s * .09, -.05, .12]]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function koiMaterial() {
  return patch(new T.MeshStandardMaterial({ roughness: .3, side: T.DoubleSide }), 'koi', s => {
    s.vertexShader = sub(s.vertexShader, [['#include <common>', '#include <common>\nattribute float iP;uniform float uTime;varying vec3 vL;varying float vP;'],
      ['#include <begin_vertex>', `#include <begin_vertex>
       vL=position;vP=iP;float tz=.4-position.z;transformed.x+=tz*tz*.16*sin(uTime*(3.6+iP)-tz*5.5+iP*40.);`]]);
    s.fragmentShader = sub(s.fragmentShader, [['#include <common>', '#include <common>\nvarying vec3 vL;varying float vP;uniform sampler2D uNoise;'],
      ['#include <map_fragment>', `
       float b=texture2D(uNoise,vL.zx*vec2(.34,.5)+vP*7.7).b,c=texture2D(uNoise,vL.zx*vec2(.55,.8)+vP*3.1+.5).b;
       vec3 o=vP>.72?vec3(.95,.55,.06):vec3(.88,.17,.02),w=vec3(.93,.90,.84);
       vec3 k=mix(w,o,smoothstep(.45,.52,b+vL.y*.6));
       if(vP<.34)k=mix(k,vec3(.03,.03,.04),smoothstep(.60,.66,c+vL.y*.5));
       if(vP>.72)k=o;
       float eye=1.-smoothstep(.012,.018,distance(vec3(abs(vL.x),vL.yz),vec3(.072,.028,.33)));
       diffuseColor.rgb*=mix(k,vec3(.01),eye);`]]);
  });
}

// ---------- load everything ----------
const toFloat = a => {
  if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) return a.clone();
  const o = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) o[i * a.itemSize + k] = a.getComponent(i, k);
  return new T.BufferAttribute(o, a.itemSize);
};
function parts(gltf, centerY) {
  const out = []; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const g = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, toFloat(o.geometry.attributes[k]));
    g.setIndex(o.geometry.index); g.applyMatrix4(o.matrixWorld); g.computeBoundingBox();
    const b = g.boundingBox, c = b.getCenter(new T.Vector3()), size = b.getSize(new T.Vector3());
    g.translate(-c.x, centerY ? -c.y : -b.min.y, -c.z); g.computeBoundingBox(); g.computeBoundingSphere();
    out.push({ geo: g, src: o.material, size, name: o.name });
  });
  return out;
}

export async function loadKit(base, onProgress) {
  U.uNoise.value = noiseTexture();
  const L = new GLTFLoader(), TL = new T.TextureLoader();
  const files = { r1: 'rock_moss_set_01', r2: 'rock_moss_set_02', slab: 'namaqualand_boulder_05', round: 'namaqualand_boulders_01', fern: 'fern_02', hosta: 'anthurium_botany_01', flower: 'periwinkle_plant', iris: 'flower_empodium', clover: 'shrub_sorrel_01' };
  const texs = { mulch: ['yellow_flower_mulch_Diffuse', 1], mulchN: ['yellow_flower_mulch_nor_gl'], gravel: ['ganges_river_pebbles_Diffuse', 1], gravelN: ['ganges_river_pebbles_nor_gl'], slate: ['dark_rock_Diffuse', 1], slateN: ['dark_rock_nor_gl'], stone: ['rock_boulder_dry_Diffuse', 1], stoneN: ['rock_boulder_dry_nor_gl'] };
  let done = 0; const total = Object.keys(files).length + Object.keys(texs).length, tick = x => (onProgress?.(++done / total), x);
  const G = {}, tex = {};
  await Promise.all([
    ...Object.entries(files).map(async ([k, f]) => { G[k] = parts(tick(await L.loadAsync(`${base}${f}.glb`)), /^(r1|r2|slab|round)$/.test(k)); }),
    ...Object.entries(texs).map(async ([k, [f, srgb]]) => {
      const t = tick(await TL.loadAsync(`${base}${f}.webp`)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; tex[k] = t;
    })]);
  const kit = { tex, rocks: [], plants: {} };
  const rock = (k, sat, tag) => { const m = rockMaterial(G[k][0].src); G[k].forEach(p => kit.rocks.push({ ...p, mat: m, sat, tag })); };
  rock('r1', .48, 'boulder'); rock('r2', .42, 'boulder'); rock('slab', .55, 'slab'); rock('round', .35, 'boulder');
  const pebM = rockMaterial({ map: tex.stone, normalMap: null }); pebM.roughness = .62;
  for (const s of [0, 1, 2]) { const geo = pebbleGeometry(s); geo.computeBoundingBox(); kit.rocks.push({ geo, size: new T.Vector3(2, 1.1, 1.5), mat: pebM, sat: 1, tag: 'pebble', src: {} }); }
  const tint = { fern: 0xd2e6b0, hosta: 0xc4dfae, flower: 0xffffff, iris: 0xe9f4c8, clover: 0xd9efbf };
  for (const k in tint) { const m = plantMaterial(G[k][0].src, tint[k]); kit.plants[k] = G[k].map(p => ({ ...p, mat: m })); }
  const gm = swayPatch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .6, color: 0x9fc95e }), 'sway');
  kit.plants.grass = [1, 2].map(i => ({ geo: tuftGeometry(90, .12, .42, i * 71), mat: gm, size: new T.Vector3(1.1, .9, 1.1) }));
  kit.plants.reed = [3, 4].map(i => ({ geo: tuftGeometry(34, .16, .24, i * 131), mat: gm, size: new T.Vector3(.5, 1, .5) }));
  kit.plants.lily = [{ geo: lilyGeometry(), mat: new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .42, color: 0xffffff }), size: new T.Vector3(2, .03, 2) }];
  kit.plants.bloom = [{ geo: bloomGeometry(), mat: new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .55 }), size: new T.Vector3(2, 1, 2) }];
  kit.koi = { geo: koiGeometry(), mat: koiMaterial() };
  kit.bed = bedMaterial(kit); kit.fall = waterMaterial('fall'); kit.spray = sprayMaterial();
  return kit;
}
export { mergeGeometries };
