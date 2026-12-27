import { InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { scene } from "clay";
import { shared, wakes } from "../world/shared";
import { probe, spot } from "../world/land";
import { plateDepth, view, grid } from "../film/film";
import { truck, wheels } from "./drive";
import common from "../shaders/common.glsl";
import sprayV from "../shaders/spray.vert.glsl";
import sprayF from "../shaders/spray.frag.glsl";

// Water, mud and dust thrown up by the wheels, drawn over the finished picture.
const MOST = 2200;
const places = new Float32Array(MOST * 4);
const paces = new Float32Array(MOST * 4);
const looks = new Float32Array(MOST * 2);
const age = new Float32Array(MOST);
const life = new Float32Array(MOST);
const full = new Float32Array(MOST);
const floorAt = new Float32Array(MOST);
const quad = new PlaneGeometry(1, 1);
const aPlace = new InstancedBufferAttribute(places, 4);
const aPace = new InstancedBufferAttribute(paces, 4);
const aLook = new InstancedBufferAttribute(looks, 2);
quad.setAttribute("spot", aPlace);
quad.setAttribute("pace", aPace);
quad.setAttribute("look", aLook);
const mesh = new InstancedMesh(quad, new ShaderMaterial({ vertexShader: sprayV, fragmentShader: common + sprayF, transparent: true, depthTest: false, depthWrite: false, side: 2, uniforms: { ...shared, plateDepth, clip: view.clip, grid } }), MOST);
const still = new Matrix4();
for (let i = 0; i < MOST; i++) mesh.setMatrixAt(i, still);
mesh.frustumCulled = false;
mesh.layers.set(7);
scene.add(mesh);

let next = 0;
function throw_(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, opacity: number, lasts: number, floor: number): void {
    const i = next;
    next = (next + 1) % MOST;
    places[i * 4] = x;
    places[i * 4 + 1] = y;
    places[i * 4 + 2] = z;
    places[i * 4 + 3] = size;
    paces[i * 4] = vx;
    paces[i * 4 + 1] = vy;
    paces[i * 4 + 2] = vz;
    paces[i * 4 + 3] = kind;
    looks[i * 2 + 1] = Math.random();
    age[i] = 0;
    life[i] = lasts;
    full[i] = opacity;
    floorAt[i] = floor;
}
const owed = [0, 0, 0, 0];
const strewn = [0, 0, 0, 0];
const run = [0, 0];
let slot = 0;
const right = new Vector3();
const ahead = new Vector3();
function r(a: number, b: number): number {
    return a + (b - a) * Math.random();
}
export const splash = { power: 0 };
export function clearSpray(): void {
    looks.fill(0);
    life.fill(0);
    for (const w of wakes.value) w.set(0, 0, 0, 0);
}
export function spray(dt: number): void {
    right.set(1, 0, 0).applyQuaternion(truck.turn);
    ahead.set(0, 0, -1).applyQuaternion(truck.turn);
    const v = Math.abs(truck.speed);
    let power = 0;
    for (let k = 0; k < 4; k++) {
        const w = wheels[k];
        const side = w.x > 0 ? 1 : -1;
        const x = w.at.x;
        const z = w.at.z;
        const water = w.at.y - 0.43 + w.wet;
        const deep = Math.min(1, w.wet / 0.22);
        if (w.wet > 0.03 && w.load > 0) {
            power = Math.max(power, deep * Math.min(1, v / 7));
            owed[k] += dt * deep * Math.min(9, v) * (k < 2 ? 62 : 46);
            while (owed[k] > 1) {
                owed[k]--;
                const out = r(0.2, 1.9) * (0.35 + v * 0.14);
                const kick = r(-0.35, 0.55);
                const up = r(0.5, 1) * (0.7 + v * 0.27) * (Math.random() < 0.14 ? 1.45 : 0.85);
                const back = r(-0.24, 0.05);
                throw_(0, x + right.x * side * r(0, 0.28) + ahead.x * back, water + 0.02, z + right.z * side * r(0, 0.28) + ahead.z * back,
                    right.x * side * out + ahead.x * v * kick, up, right.z * side * out + ahead.z * v * kick, r(0.005, 0.013) * (Math.random() < 0.1 ? 1.9 : 1), r(0.25, 0.65), 1.4, water);
            }
            strewn[k] += dt * deep * v * 9;
            while (strewn[k] > 1) {
                strewn[k]--;
                throw_(3, x + right.x * side * r(0.05, 0.3), water + 0.05, z + right.z * side * r(0.05, 0.3), right.x * side * r(0.4, 1.1) + ahead.x * v * 0.2, r(0.5, 1.3), right.z * side * r(0.4, 1.1) + ahead.z * v * 0.2, r(0.10, 0.34), 0.42, r(0.28, 0.6), water);
            }
        } else if (w.load > 0 && v > 1.2) {
            strewn[k] += dt * (v * 1.1 + Math.min(1, w.slip) * 6) * (k < 2 ? 0.6 : 1.2);
            while (strewn[k] > 1) {
                strewn[k]--;
                const y = w.at.y - 0.38;
                throw_(2, x + r(-0.3, 0.3) - ahead.x * r(0, 0.6), y + r(0.03, 0.2), z + r(-0.3, 0.3) - ahead.z * r(0, 0.6), right.x * side * r(0, 0.4) + ahead.x * v * 0.25, r(0.15, 0.55), right.z * side * r(0, 0.4) + ahead.z * v * 0.25, r(0.25, 0.55), 0.10 + Math.min(0.08, w.slip * 0.1), r(0.9, 1.9), y - 1);
                if (Math.random() < 0.3 + w.slip) throw_(1, x, y + 0.03, z, right.x * side * r(-0.4, 0.8) - ahead.x * r(-1, 1), r(0.6, 2), right.z * side * r(-0.4, 0.8) - ahead.z * r(-1, 1), r(0.012, 0.03), 1, 1, y);
            }
        }
    }
    splash.power = power;
    // Churned water keeps a memory of where the wheels went.
    const rings = wakes.value;
    for (let k = 0; k < 4; k++) {
        const w = wheels[k];
        const m = w.wet > 0.02 ? Math.min(1, w.wet / 0.16) * Math.min(1, v / 5) : 0;
        rings[k].set(w.at.x, w.at.z, 0.02, m);
    }
    for (let i = 4; i < 32; i++) rings[i].z += dt;
    for (let k = 0; k < 2; k++) {
        const w = wheels[k + 2];
        run[k] += v * dt;
        if (run[k] < 0.42 || w.wet <= 0.02) continue;
        run[k] = 0;
        slot = (slot + 1) % 28;
        rings[4 + slot].set(w.at.x + r(-0.1, 0.1), w.at.z + r(-0.1, 0.1), 0, Math.min(1, w.wet / 0.16) * Math.min(1, v / 5) * r(0.7, 1));
    }
    for (let i = 0; i < MOST; i++) {
        if (life[i] <= 0) continue;
        age[i] += dt;
        const t = age[i] / life[i];
        const kind = paces[i * 4 + 3];
        if (t >= 1) {
            life[i] = 0;
            looks[i * 2] = 0;
            continue;
        }
        const drag = kind < 1.5 ? 0.6 : 2.2;
        const keep = Math.exp(-drag * dt);
        paces[i * 4] *= keep;
        paces[i * 4 + 2] *= keep;
        paces[i * 4 + 1] = paces[i * 4 + 1] * keep - (kind < 1.5 ? 9.8 : kind > 2.5 ? 4.5 : -0.1) * dt;
        places[i * 4] += paces[i * 4] * dt;
        places[i * 4 + 1] += paces[i * 4 + 1] * dt;
        places[i * 4 + 2] += paces[i * 4 + 2] * dt;
        if (kind > 1.5) {
            places[i * 4 + 3] += dt * (kind > 2.5 ? 0.7 : 0.55);
            looks[i * 2] = full[i] * Math.min(1, t * 8) * (1 - t) * (1 - t);
        } else {
            looks[i * 2] = full[i];
            if (places[i * 4 + 1] < floorAt[i]) {
                life[i] = 0;
                looks[i * 2] = 0;
            }
        }
    }
    aPlace.needsUpdate = true;
    aPace.needsUpdate = true;
    aLook.needsUpdate = true;
}
// How near the creek is, for its sound.
export function creekNear(): number {
    probe(truck.pos.x, truck.pos.z);
    return spot.bank;
}
