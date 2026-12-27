import { Euler, Float32BufferAttribute, Mesh, Object3D, Quaternion, Vector3 } from "three";
import { task } from "clay";
import * as s from "clay/modeling";
import { Plant, range, rnd, sow } from "./kit";

// Grass clumps are real blades. The first texture coordinate runs along the
// blade. The second packs what the shader needs to keep a blade a pixel wide:
// 1 for a seed head, which edge this is, the half width here, the usual half
// width (both in fifths of a millimetre), and the blade's turn to be dropped.
const parts: s.Part[] = [];
const kinds: { head: number; usual: number; edge: number[]; row: number[] }[] = [];
function blade(around: number, out: number, tall: number, wide: number, lean: number, steps: number, head: number): void {
    const strip = s.surface("blade", (u: number, v: number, to: Vector3): void => {
        const w = head > 0 ? wide * (v < 0.70 ? 0.24 : v > 0.99 ? 0.08 : 0.85 - 0.5 * (v - 0.70) / 0.30) : wide * (1 - v * v) + 0.0005;
        to.set((u - 0.5) * w, lean * v * v, tall * (v - 0.16 * lean * v * v));
    }, 1, steps);
    const flat = strip.mesh;
    if (!(flat instanceof Mesh)) throw new Error("Expected a mesh");
    const p = flat.geometry.attributes.position!;
    const edge: number[] = [];
    const row: number[] = [];
    for (let i = 0; i < p.count; i++) {
        edge.push(p.getX(i));
        row.push(p.getY(i) + p.getZ(i) * 7);
    }
    const part = s.at(strip, { x: Math.cos(around) * out, y: Math.sin(around) * out, z: -0.03, rz: around * 57.2958 - 90 + range(-50, 50) });
    kinds.push({ head, usual: wide * (head > 0 ? 0.26 : 0.36), edge, row });
    parts.push(part);
}
function clump(plant: Plant, name: string, tall: number): void {
    const one = s.merge(...parts);
    const body = one.mesh;
    if (!(body instanceof Mesh)) throw new Error("Expected a mesh");
    const p = body.geometry.attributes.position!;
    const uv: number[] = [];
    const n = body.geometry.attributes.normal!;
    const step = (metres: number): number => Math.min(127, Math.round(Math.abs(metres) * 5000));
    let first = 0;
    kinds.forEach((k, which) => {
        const turn = Math.floor(((which * 0.61803) % 1) * 128);
        for (let i = 0; i < k.edge.length; i++) {
            const a = first + i;
            // The other edge of the same row tells which way is out.
            const j = k.edge.findIndex((x, m) => x * k.edge[i] < 0 && Math.abs(k.row[m] - k.row[i]) < 1e-5);
            if (j < 0) throw new Error(name + " has a blade with one edge");
            const out = (p.getX(a) - p.getX(first + j)) * -n.getZ(a) + (p.getZ(a) - p.getZ(first + j)) * n.getX(a);
            uv.push(0, k.head + (out > 0 ? 2 : 0) + step(k.edge[i]) * 4 + step(k.usual) * 512 + turn * 65536);
        }
        first += k.edge.length;
    });
    if (uv.length !== p.count * 2) throw new Error(name + " lost points");
    for (let i = 0; i < p.count; i++) uv[i * 2] = Math.max(0, p.getY(i) / tall);
    body.geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    body.name = name;
    plant.all.add(body);
    parts.length = 0;
    kinds.length = 0;
}
function grass(plant: Plant, name: string, start: number, reed: boolean): void {
    for (let level = 0; level < 3; level++) {
        sow(start);
        const n = [reed ? 44 : 50, 24, 10][level];
        const fat = [1, 1.9, 3.6][level];
        for (let i = 0; i < n; i++) {
            const out = (reed ? 0.20 : 0.13) * Math.sqrt(rnd());
            const lean = reed ? range(0.08, 0.42) : range(0.16, 0.95);
            blade(rnd() * 6.283, out, (reed ? range(0.5, 1.0) : range(0.38, 0.85)), (reed ? 0.0140 : 0.0086) * fat * range(0.8, 1.2), lean, [4, 2, 1][level], 0);
        }
        const heads = reed ? 0 : [9, 5, 2][level];
        for (let i = 0; i < heads; i++) blade(rnd() * 6.283, 0.06 * rnd(), range(0.8, 1.15), 0.0120 * (level === 0 ? 1 : fat * 0.7), range(0.08, 0.38), level === 0 ? 5 : 4, 1);
        clump(plant, name + "_" + level, 1);
    }
}
export default async function bake(): Promise<Object3D> {
    s.units("m");
    s.detail(5);
    const plant = new Plant();
    for (let i = 0; i < 2; i++) {
        grass(plant, "straw" + i, 501 + i * 77, false);
        await task.wait();
        grass(plant, "reed" + i, 901 + i * 77, true);
        await task.wait();
    }
    for (let i = 0; i < 2; i++) for (let level = 0; level < 3; level++) {
        sow(2203 + i * 91);
        const n = [58, 20, 7][level];
        for (let k = 0; k < n; k++) {
            const a = k * 2.39996;
            const out = 0.40 * Math.sqrt((k + 0.5) / n);
            plant.spray(i === 0 ? 4 : k % 3 === 0 ? 5 : 4, 0.15, new Vector3(Math.cos(a) * out * 0.6, Math.sin(a) * out * 0.6, 0.02 + 0.22 * rnd()), a + range(-0.6, 0.6), 1.4 - out * 2.6 + range(-0.2, 0.2), range(-1.2, 1.2), [0.46, 0.66, 0.95][level] * range(0.8, 1.2), 1, 0.8);
        }
        plant.finish("sage" + i + "_" + level, new Vector3(0, 0, 0.22), new Vector3(0.6, 0.6, 0.6));
        await task.wait();
    }
    sow(77);
    for (let k = 0; k < 90; k++) blade(k * 2.39996, 0.05, range(0.5, 0.75), 0.020, 0.05 + 1.1 * (k / 90), 2, 0);
    clump(plant, "yucca", 0.7);
    // Prickly pear: a low sprawl of flat pads, each sprouting from the rim of
    // the one before, set with pale spines.
    const pads: s.Part[] = [];
    const spines: s.Part[] = [];
    const turned = (rx: number, ry: number, rz: number): Quaternion => new Quaternion().setFromEuler(new Euler(rx / 57.2958, ry / 57.2958, rz / 57.2958));
    const swing = (v: Vector3, rx: number, ry: number, rz: number): Vector3 => v.applyQuaternion(turned(rx, ry, rz));
    const pad = (at: Vector3, rx: number, ry: number, rz: number, size: number, depth: number): void => {
        const mid = swing(new Vector3(0, 0, size * 1.2), rx, ry, rz).add(at);
        s.detail(13);
        pads.push(s.at(s.scaleAxes(s.sphere("pad", 2), new Vector3(size, size * 0.13, size * 1.2)), { on: new s.Frame(at, swing(new Vector3(0, 0, 1), rx, ry, rz), swing(new Vector3(0, 1, 0), rx, ry, rz)) }));
        for (let row = -2; row <= 2; row++) for (let k = -2; k <= 2; k++) for (const face of [-1, 1]) {
            const u = (k + (row % 2 === 0 ? 0 : 0.5)) * 0.38;
            const w = row * 0.40;
            const r2 = u * u + w * w;
            if (r2 > 0.92) continue;
            const root = swing(new Vector3(u * size, face * size * 0.13 * Math.sqrt(1 - r2), w * size * 1.2), rx, ry, rz).add(mid);
            for (let j = 0; j < 2; j++) {
                const out = swing(new Vector3(range(-0.7, 0.7), face, range(-0.7, 0.7)).normalize(), rx, ry, rz);
                spines.push(s.at(s.box("spine", 0.0028, 0.0028, range(0.018, 0.032)), { on: new s.Frame(root, out, swing(new Vector3(1, 0, 0), rx, ry, rz)) }));
            }
        }
        if (depth === 0) return;
        const buds = rnd() < 0.55 ? 2 : 1;
        for (let k = 0; k < buds; k++) {
            const way = (buds === 1 ? range(-30, 30) : (k === 0 ? -1 : 1) * range(24, 58)) / 57.2958;
            const rim = swing(new Vector3(Math.sin(way) * size * 0.93, 0, Math.cos(way) * size * 1.12), rx, ry, rz).add(mid);
            pad(rim, rx + range(-24, 24), ry + range(-24, 24), rz + range(-60, 60), size * range(0.74, 0.96), depth - 1);
        }
    };
    for (let k = 0; k < 9; k++) {
        const way = k * 2.4 + range(-0.3, 0.3);
        const out = 0.05 + 0.34 * Math.sqrt(k / 9);
        pad(new Vector3(Math.cos(way) * out, Math.sin(way) * out, -0.03), -Math.sin(way) * out * 75, Math.cos(way) * out * 75, rnd() * 180, range(0.085, 0.125), k % 3 === 0 ? 2 : 1);
    }
    const cactus = s.merge(...pads);
    cactus.mesh.name = "pear";
    const thorns = s.merge(...spines);
    thorns.mesh.name = "pear_spine";
    plant.all.add(cactus.mesh, thorns.mesh);
    return plant.all;
}
