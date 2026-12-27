// Draws the minimap, one pixel a metre: shaded ground, contour lines and the
// trail. Run after tools/land.mjs: node tools/map.mjs
import fs from 'node:fs';
import { encode } from './png.mjs';
const b = fs.readFileSync(new URL('../assets/land/land.glb', import.meta.url));
const n = b.readUInt32LE(12), g = JSON.parse(b.toString('utf8', 20, 20 + n)), bin = 28 + n;
const list = name => { const a = g.accessors[g.meshes[g.nodes.find(q => q.name === name).mesh].primitives[0].attributes.POSITION], v = g.bufferViews[a.bufferView]; const at = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new Float32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + a.count * 12)); };
const N = 2560, M = 2048, HALF = 1280, F = list('far'), near = list('heights'), T = list('trail'), info = JSON.parse(fs.readFileSync(new URL('../assets/land/info.json', import.meta.url)));
const out = new Uint8Array(N * N * 3);
// The near land in the middle, the coarse far land all round it.
const far = (x, z) => { const u = (x + 6144) / 12 - .5, v = (z + 6144) / 12 - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, q = j * 1024 + i; return (F[q] * (1 - f) + F[q + 1] * f) * (1 - g) + (F[q + 1024] * (1 - f) + F[q + 1025] * f) * g; };
const H = new Float32Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x - 256, b = y - 256; H[y * N + x] = a >= 0 && b >= 0 && a < M && b < M ? near[b * M + a] : far(x + .5 - HALF, y + .5 - HALF); }
const soft = new Float32Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, c = 0; for (let j = -4; j <= 4; j += 2) for (let i = -4; i <= 4; i += 2) { const a = x + i, d = y + j; if (a < 0 || d < 0 || a >= N || d >= N) continue; s += H[d * N + a]; c++; } soft[y * N + x] = s / c; }
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x, h = soft[o], r = soft[y * N + Math.min(N - 1, x + 1)], d = soft[Math.min(N - 1, y + 1) * N + x];
    const slope = Math.hypot(r - h, d - h), lit = Math.max(-1, Math.min(1, ((h - r) * -.7 + (h - d) * .7) * 1.1));
    const step = 5, line = Math.floor(h / step) !== Math.floor(r / step) || Math.floor(h / step) !== Math.floor(d / step);
    const k = (1 + lit * .62) * (line && slope < 3 ? .56 : 1);
    out[o * 3] = 62 * k; out[o * 3 + 1] = 55 * k; out[o * 3 + 2] = 48 * k;
}
for (let k = 0; k < info.trail; k++) { const cx = T[k * 3] + N / 2, cz = T[k * 3 + 1] + N / 2; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = Math.floor(cx) + i, y = Math.floor(cz) + j, d = Math.hypot(x + .5 - cx, y + .5 - cz); if (x < 0 || y < 0 || x >= N || y >= N || d > 3.1) continue; const a = Math.min(1, 3.1 - d), o = (y * N + x) * 3; [238, 160, 58].forEach((v, c) => out[o + c] = Math.max(out[o + c], out[o + c] * (1 - a) + v * a)); } }
fs.mkdirSync(new URL('../assets/ui/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../assets/ui/map.png', import.meta.url), encode(N, N, 3, out, 6));
