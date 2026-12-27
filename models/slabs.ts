import { Group, Object3D, Vector3 } from "three";
import { task } from "clay";
import * as s from "clay/modeling";
import { range, sow } from "./kit";

// Flat blocks of sandstone half sunk in the bank at the water's edge: one large,
// a few small ones fallen from it. They face -Y and are two metres long.
function rock(name: string, seed: number, w: number, d: number, h: number, fine: number): s.Part {
    // Points spread over a rounded box, so faces stay broad and edges break.
    const points: Vector3[] = [];
    const push = (v: number): number => Math.sign(v) * Math.pow(Math.abs(v), 0.55);
    for (let k = 0; k < 30; k++) {
        const v = new Vector3(range(-1, 1), range(-1, 1), range(-1, 1)).normalize();
        const r = range(0.80, 1);
        points.push(new Vector3(push(v.x) * w * 0.5 * r, push(v.y) * d * 0.5 * r, push(v.z) * h * 0.5 * range(0.78, 1)));
    }
    const one = s.hull(name, points);
    s.displace(one, 0.07, 0.5, { octaves: 2, seed, step: fine * 1.6 });
    return s.displace(one, 0.022, 0.09, { octaves: 2, seed: seed + 9, step: fine });
}
export default async function bake(): Promise<Object3D> {
    s.units("m");
    const all = new Group();
    for (let i = 0; i < 4; i++) {
        sow(700 + i * 97);
        const parts: s.Part[] = [s.at(rock("ledge", 60 + i, range(1.5, 2.1), range(0.9, 1.3), range(0.42, 0.62), 0.055), { x: range(-0.2, 0.2), y: 0.45, z: 0.02, rx: range(-7, 5), ry: range(-6, 6), rz: range(-12, 12) })];
        await task.wait();
        const n = 2 + i % 3;
        for (let k = 0; k < n; k++) {
            const w = range(0.30, 0.75);
            parts.push(s.at(rock("chip", 80 + i * 7 + k, w, w * range(0.6, 0.9), w * range(0.35, 0.6), 0.05), { x: range(-1.35, 1.35), y: range(-0.30, 0.25), z: range(-0.12, 0.02), rx: range(-18, 18), ry: range(-18, 18), rz: range(0, 180) }));
        }
        const slab = s.shade(s.merge(...parts), 46);
        slab.mesh.name = "slab" + i;
        all.add(slab.mesh);
        await task.wait();
    }
    return all;
}
