import { BufferGeometry, DataTexture, FloatType, Mesh, NearestFilter, RGBAFormat, ShaderMaterial, Vector2, Vector3 } from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { assets, renderer, task } from "clay";
import { env, envSoft, shared, sheet, speckle } from "./shared";
import info from "../../assets/land/info.json";
import fullV from "../shaders/full.vert.glsl";
import common from "../shaders/common.glsl";
import fieldLib from "../shaders/field.glsl";
import reliefF from "../shaders/relief.frag.glsl";
import shrinkF from "../shaders/shrink.frag.glsl";
import skyLib from "../shaders/sky.glsl";
import envF from "../shaders/env.frag.glsl";
import gatherF from "../shaders/gather.frag.glsl";

export { info };
const root = assets.gltf("assets/land/land.glb").scene;
export function floats(name: string): Float32Array {
    const mesh = root.getObjectByName(name);
    if (!(mesh instanceof Mesh)) throw new Error("Missing " + name);
    const g: BufferGeometry = mesh.geometry;
    const values = g.attributes.position?.array;
    if (!(values instanceof Float32Array)) throw new Error("Expected floats in " + name);
    return values;
}
export const N = 2048;
export const HALF = 1024;
const heights = floats("heights");
const far = floats("far");
const levels = floats("level");
// x, z and compass heading every metre along the trail.
export const trail = floats("trail");
export const TRAIL = info.trail;
const creek = floats("creek");

export function level(z: number): number {
    const q = Math.min(info.level - 1.01, Math.max(0, HALF + 76 - z));
    const i = Math.floor(q);
    return levels[i] + (levels[i + 1] - levels[i]) * (q - i);
}

// Height, metres right of the trail, metres from the creek's edge, water level.
const FAR_ROWS = 512;
const field = new Float32Array(N * (N + FAR_ROWS) * 4);
for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) field[((N + (j >> 1)) * N + (i >> 1)) * 4 + (i & 1) + (j & 1) * 2] = far[j * 1024 + i];
function around(x: number, z: number, reach: number, visit: (o: number, dx: number, dz: number) => void): void {
    const a = Math.floor(x + HALF);
    const b = Math.floor(z + HALF);
    for (let j = Math.max(0, b - reach); j <= Math.min(N - 1, b + reach); j++) for (let i = Math.max(0, a - reach); i <= Math.min(N - 1, a + reach); i++) visit((j * N + i) * 4, i + 0.5 - HALF - x, j + 0.5 - HALF - z);
}
const fieldMap = new DataTexture(field, N, N + FAR_ROWS, RGBAFormat, FloatType);
fieldMap.minFilter = NearestFilter;
fieldMap.magFilter = NearestFilter;
export const fieldUniforms = { field: { value: fieldMap } };

function step(a: number, b: number, v: number): number {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
}
// Matches ruts() in field.glsl.
function ruts(x: number, z: number, d: number): number {
    const a = Math.abs(d);
    if (a > 2.6) return 0;
    const t = Math.abs(a - 0.8);
    const deep = 0.035 + 0.17 * step(0.45, 0.72, speckle(x * 0.052, z * 0.052));
    const berm = step(0.17, 0.31, t) * (1 - step(0.34, 0.6, t));
    const lumps = (speckle(x * 0.93 + 31, z * 0.93 + 31) - 0.5) * 0.07;
    return (berm * deep * (0.15 + 0.85 * speckle(x * 2.3, z * 2.3)) - (1 - step(0.1, 0.3, t)) * deep + lumps) * (1 - step(1.9, 2.6, a));
}
// What lies under a point: solid ground, water level, sides of trail and creek.
export const spot = { height: 0, side: 0, bank: 0, water: 0 };
export function probe(x: number, z: number): number {
    const u = Math.min(N - 2.6, Math.max(1.6, x + HALF - 0.5));
    const v = Math.min(N - 2.6, Math.max(1.6, z + HALF - 0.5));
    const ci = Math.floor(u + 0.5);
    const cj = Math.floor(v + 0.5);
    const f = u - ci;
    const g = v - cj;
    let h = 0;
    let d = 0;
    let e = 0;
    for (let b = -1; b <= 1; b++) {
        const wy = b === 0 ? 0.75 - g * g : 0.5 * (0.5 + b * g) * (0.5 + b * g);
        for (let a = -1; a <= 1; a++) {
            const w = wy * (a === 0 ? 0.75 - f * f : 0.5 * (0.5 + a * f) * (0.5 + a * f));
            const o = ((cj + b) * N + ci + a) * 4;
            h += w * field[o];
            d += w * field[o + 1];
            e += w * field[o + 2];
        }
    }
    spot.height = h + ruts(x, z, d);
    spot.side = d;
    spot.bank = e;
    spot.water = level(z);
    return spot.height;
}
export function rough(x: number, z: number): number {
    if (Math.max(Math.abs(x), Math.abs(z)) < HALF - 2) return heights[Math.floor(z + HALF) * N + Math.floor(x + HALF)];
    const i = Math.min(1023, Math.max(0, Math.floor((x + 6144) / 12)));
    const j = Math.min(1023, Math.max(0, Math.floor((z + 6144) / 12)));
    return far[j * 1024 + i];
}

// Lowest and highest ground in 128 x 128 blocks, for picking terrain patches.
const G = 128;
function blocks(data: Float32Array, n: number): Float32Array {
    const out = new Float32Array(G * G * 2);
    const k = n / G;
    for (let b = 0; b < G; b++) for (let a = 0; a < G; a++) {
        let lo = 1e9;
        let hi = -1e9;
        for (let j = b * k; j < (b + 1) * k; j++) for (let i = a * k; i < (a + 1) * k; i++) {
            const h = data[j * n + i];
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
        }
        out[(b * G + a) * 2] = lo;
        out[(b * G + a) * 2 + 1] = hi;
    }
    return out;
}
let nearBlocks = new Float32Array(2);
let farBlocks = new Float32Array(2);
// Spread over frames: one long pass would trip the engine's time limit.
export async function buildLand(): Promise<void> {
    for (let j = 0; j < N; j++) {
        if (j % 512 === 511) await task.wait();
        const l = level(j + 0.5 - HALF);
        for (let i = 0; i < N; i++) {
            const o = (j * N + i) * 4;
            field[o] = heights[j * N + i];
            field[o + 1] = 40;
            field[o + 2] = 40;
            field[o + 3] = l;
        }
    }
    await task.wait();
    for (let k = 0; k < TRAIL; k++) {
        const c = Math.cos(trail[k * 3 + 2]);
        const s = Math.sin(trail[k * 3 + 2]);
        around(trail[k * 3], trail[k * 3 + 1], 9, (o: number, dx: number, dz: number): void => {
            const d = Math.hypot(dx, dz);
            if (d < Math.abs(field[o + 1])) field[o + 1] = dx * c + dz * s < 0 ? -d : d;
        });
    }
    await task.wait();
    // Signed distance flips sides across the trail. Measured along the normal it is
    // smooth there, so ruts stay straight.
    for (let k = 0; k < TRAIL; k++) {
        const c = Math.cos(trail[k * 3 + 2]);
        const s = Math.sin(trail[k * 3 + 2]);
        around(trail[k * 3], trail[k * 3 + 1], 4, (o: number, dx: number, dz: number): void => {
            const across = dx * c + dz * s;
            const ahead = dx * s - dz * c;
            if (Math.abs(ahead) <= 0.75 && Math.abs(across) < 4) field[o + 1] = across;
        });
    }
    await task.wait();
    for (let k = 0; k < info.creek; k++) {
        const w = creek[k * 3 + 2];
        around(creek[k * 3], creek[k * 3 + 1], 14, (o: number, dx: number, dz: number): void => {
            field[o + 2] = Math.min(field[o + 2], Math.hypot(dx, dz) - w);
        });
    }
    fieldMap.needsUpdate = true;
    await task.wait();
    nearBlocks = blocks(heights, N);
    await task.wait();
    farBlocks = blocks(far, 1024);
    await task.wait();
}
function scan(data: Float32Array, size: number, x: number, z: number, half: number, out: Vector2): void {
    const s = G / (size * 2);
    const i0 = Math.max(0, Math.floor((x - half + size) * s) - 1);
    const i1 = Math.min(G - 1, Math.floor((x + half + size) * s) + 1);
    const j0 = Math.max(0, Math.floor((z - half + size) * s) - 1);
    const j1 = Math.min(G - 1, Math.floor((z + half + size) * s) + 1);
    let lo = 1e9;
    let hi = -1e9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        lo = Math.min(lo, data[(j * G + i) * 2]);
        hi = Math.max(hi, data[(j * G + i) * 2 + 1]);
    }
    out.set(lo - 1, hi + 1);
}
export function span(x: number, z: number, half: number, out: Vector2): void {
    if (Math.max(Math.abs(x), Math.abs(z)) + half <= HALF) scan(nearBlocks, HALF, x, z, half, out);
    else {
        scan(farBlocks, 6144, x, z, half, out);
        if (Math.max(Math.abs(x), Math.abs(z)) - half < HALF) out.set(out.x - 30, out.y + 40);
    }
}

export const relief = sheet(2048, 2048);
export const reliefLow = sheet(1024, 1024);
const reliefQuad = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: common + fieldLib + reliefF, depthTest: false, depthWrite: false, uniforms: { ...shared, ...fieldUniforms } }));
const shrinkQuad = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: shrinkF, depthTest: false, depthWrite: false, uniforms: { source: { value: relief.texture }, texel: { value: new Vector2(0.5 / 2048, 0.5 / 2048) } } }));
export const sky = {
    skySun: { value: new Vector3().copy(shared.sunDir.value) }, skyPower: { value: 15 }, skyHaze: { value: 0.75 }, skyEye: { value: 1330 },
    duskTop: { value: new Vector3() }, duskLow: { value: new Vector3() }, duskWarm: { value: new Vector3() }, skyTint: { value: new Vector3(0.92, 1, 1.06) },
};
const groundGlow = { value: new Vector3() };
const envQuad = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: skyLib + envF, depthTest: false, depthWrite: false, uniforms: { ...sky, groundGlow } }));
const gatherQuad = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: gatherF, depthTest: false, depthWrite: false, uniforms: { source: { value: env.texture } } }));

// Drawn once: the sun and the land never change during a drive.
export function prepare(): void {
    shared.sunLight.value.set(4.15, 3.72, 3.12);
    groundGlow.value.copy(shared.sunLight.value).multiply(new Vector3(0.20, 0.105, 0.065));
    renderer.setRenderTarget(relief);
    reliefQuad.render(renderer);
    renderer.setRenderTarget(reliefLow);
    shrinkQuad.render(renderer);
    renderer.setRenderTarget(env);
    envQuad.render(renderer);
    renderer.setRenderTarget(envSoft);
    gatherQuad.render(renderer);
    renderer.setRenderTarget(null);
}
