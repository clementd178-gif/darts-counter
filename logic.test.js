// Tests de la logique de index.html (sans navigateur). Lancer : node test/logic.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/)[1].replace(/\nR\(\);\s*$/, '\n');

const el = () => ({ innerHTML: '', style: {}, setAttribute() {}, addEventListener() {}, getContext: () => ({}), appendChild() {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }) });
const ctx = { localStorage: { getItem: () => null, setItem() {} }, navigator: {},
  document: { querySelector: el, createElement: el }, window: { addEventListener() {} },
  requestAnimationFrame() {}, setInterval() {}, setTimeout() {}, clearTimeout() {}, console };
vm.createContext(ctx);
vm.runInContext(js + `
;this.api = { co, sc, lab, cfg, thr, newG, homog, find, foot, proj, BP, CAL, N, cam,
  get G() { return G },
  setup(p, s) { players = p; sel = s } };`, ctx);
const a = ctx.api;
const route = (r, k = 3, dout = true) => { a.cfg.dout = dout; const x = a.co(r, k); return x && x.map(a.lab).join(' '); };

// --- Finish
assert.strictEqual(route(40), 'D20');
assert.strictEqual(route(50), 'Bull');
assert.strictEqual(route(120), 'T20 S20 D20');
assert.strictEqual(route(120, 3, false), 'T20 T20');
assert.strictEqual(route(170), 'T20 T20 Bull');
assert.strictEqual(route(120, 2), null);
assert.strictEqual(route(1), null);
const bogeys = []; for (let r = 2; r <= 170; r++) if (!route(r)) bogeys.push(r);
assert.deepStrictEqual(bogeys, [159, 162, 163, 165, 166, 168, 169]);

// --- Score sur la cible
const at = (x, y) => a.lab(a.sc(x, y));
assert.strictEqual(at(0, 0), 'Bull'); assert.strictEqual(at(0, -0.07), '25');
assert.strictEqual(at(0, -0.3), 'S20'); assert.strictEqual(at(0.3, 0), 'S6');
assert.strictEqual(at(0, 0.3), 'S3'); assert.strictEqual(at(-0.3, 0), 'S11');
assert.strictEqual(at(0, -0.6), 'T20'); assert.strictEqual(at(0, -0.98), 'D20');
assert.strictEqual(at(0, -1.1), 'Raté');

// --- Moteur X01
a.setup([{ id: '1', n: 'A' }, { id: '2', n: 'B' }], ['1', '2']);
a.cfg.dout = true; a.cfg.start = 40; a.newG();
assert.strictEqual(a.thr({ s: 20, m: 2 }), 'win');
a.cfg.start = 20; a.newG();
assert.strictEqual(a.thr({ s: 20, m: 1 }), 'bust');          // finir sur un simple = bust
assert.strictEqual(a.G.p[0].r, 20);
a.cfg.start = 501; a.newG();
a.thr({ s: 20, m: 3 }); a.thr({ s: 20, m: 3 }); a.thr({ s: 20, m: 3 });
assert.strictEqual(a.G.p[0].r, 321); assert.strictEqual(a.G.cur, 1);

// --- Homographie (4 repères -> image)
const rd = Math.PI / 180, src = a.CAL.map(c => [Math.sin(c[1] * rd), -Math.cos(c[1] * rd)]);
const Ht = [200, 30, 240, -20, 190, 180, 0.0002, -0.0001];
const proj = (u, v) => { const w = Ht[6] * u + Ht[7] * v + 1; return [(Ht[0] * u + Ht[1] * v + Ht[2]) / w, (Ht[3] * u + Ht[4] * v + Ht[5]) / w]; };
const H = a.homog(src, src.map(p => proj(p[0], p[1])));
assert.ok(H.every((v, i) => Math.abs(v - Ht[i]) < 1e-6));

// --- Détection caméra sur images synthétiques
const N = a.N, L = N * N, ref = new Uint8Array(L).fill(120);
const px = (u, v) => [Math.floor((u + 1.1) / 2.2 * N), Math.floor((v + 1.1) / 2.2 * N)];
const dart = (u, v, dx, dy) => { const c = new Uint8Array(L).fill(120);
  for (let t = 0; t < 26; t += 2) { const [i, j] = px(u + dx * (2.2 / N) * t, v + dy * (2.2 / N) * t); c[j * N + i] = 20; } return c; };
a.cam.F = [0, 0];
const detect = c => { const p = a.find(c, ref, 20); return p && a.lab(a.sc(p.x, p.y)); };
assert.strictEqual(detect(dart(0, -0.6, 0, -1)), 'T20');
assert.strictEqual(detect(dart(0, 0.3, 0, 1)), 'S3');
assert.strictEqual(detect(new Uint8Array(L).fill(140)), null);   // changement de luminosité seul
assert.strictEqual(a.find(new Uint8Array(L).map(() => 118 + Math.floor(Math.random() * 5)), ref, 20), null);

// --- Position du téléphone estimée à partir du calibrage
const W = 640, Hh = 480, f = 550;
function pose(C0) {                                     // caméra en C0 (repère cible : x droite, y bas, z vers l'intérieur) qui vise le centre
  const n = Math.hypot(...C0), z = C0.map(v => -v / n);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  let x = cross([0, 1, 0], z); const nx = Math.hypot(...x); x = x.map(v => v / nx); const y = cross(z, x);
  const Rm = [x, y, z], col = e => Rm.map(r => r[e]);
  const t = Rm.map(r => -(r[0]*C0[0] + r[1]*C0[1] + r[2]*C0[2]));
  const Kc = v => [f*v[0] + W/2*v[2], f*v[1] + Hh/2*v[2], v[2]], c1 = Kc(col(0)), c2 = Kc(col(1)), c3 = Kc(t);
  return [c1[0]/c3[2], c2[0]/c3[2], c3[0]/c3[2], c1[1]/c3[2], c2[1]/c3[2], c3[1]/c3[2], c1[2]/c3[2], c2[2]/c3[2]];
}
for (const C0 of [[0.3, 2.2, -4], [-1.5, 0.4, -3.5], [0, 3, -5]]) {
  const F = a.foot(pose(C0), W, Hh);
  assert.ok(F && Math.abs(F[0] - C0[0]) < 0.05 && Math.abs(F[1] - C0[1]) < 0.05, 'foot ' + C0 + ' -> ' + F);
}

console.log('Tous les tests passent ✔');
