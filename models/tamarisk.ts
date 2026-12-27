import { Object3D, Vector3 } from "three";
import { task } from "clay";
import * as s from "clay/modeling";
import { Plant, range, rnd, sow } from "./kit";

// Salt cedar, 3.4 m tall: a heap of dense feathery lumps that sits on the
// ground, with its stems hidden inside.
function bush(plant: Plant, name: string, start: number, level: number): void {
    sow(start);
    const lumps = 24;
    const each = [112, 46, 15, 5][level];
    const size = [0.36, 0.54, 0.88, 1.40][level];
    const lop = range(-0.35, 0.35);
    for (let i = 0; i < lumps; i++) {
        const a = i * 2.39996 + range(-0.35, 0.35);
        // Low lumps spread wide, high ones close in towards a ragged top.
        const up = (i + 0.5) / lumps;
        const out = 1.42 * Math.sqrt(Math.max(0.02, 1 - Math.pow(up, 1.7))) * range(0.55, 1.05);
        const reach = range(0.52, 0.82) * (1 - 0.22 * up);
        const heart = new Vector3(Math.cos(a) * out + lop * up, Math.sin(a) * out, 0.38 + 2.45 * up * range(0.82, 1.08));
        if (level < 2 && i % 2 === 0) {
            const root = new Vector3(Math.cos(a) * 0.14, Math.sin(a) * 0.14, -0.1);
            const mid = root.clone().lerp(heart, 0.5).add(new Vector3(0, 0, 0.22));
            const sides = level === 0 ? 5 : 3;
            plant.limb(root, mid, 0.040, 0.028, sides);
            plant.limb(mid, heart, 0.028, 0.012, sides);
        }
        for (let k = 0; k < each; k++) {
            const y = range(-0.55, 1);
            const turn = rnd() * 6.2832;
            const flat = Math.sqrt(1 - y * y);
            const ray = new Vector3(Math.cos(turn) * flat, Math.sin(turn) * flat, y);
            const spot = heart.clone().addScaledVector(ray, reach * range(0.18, 0.78));
            if (spot.z < 0.02) spot.z = 0.02 + 0.1 * rnd();
            // Each spray leans off the lump's surface instead of standing straight out of it.
            const way = ray.clone().add(new Vector3(range(-0.95, 0.95), range(-0.95, 0.95), range(-0.35, 0.95))).normalize();
            plant.spray(level < 1 ? [2, 12, 3][k % 3] : level < 2 ? [12, 10, 3][k % 3] : 10 + (k % 2), k % 3 === 0 ? 0.3 : 0.14, spot, Math.atan2(way.y, way.x), Math.max(-0.35, Math.asin(way.z)), range(-1.5, 1.5), size * range(0.72, 1.18), 1, 0.8, heart, reach + size * 0.5);
        }
    }
    plant.finish(name + "_" + level, new Vector3(0, 0, 1.3), new Vector3(1.9, 1.9, 1.9));
}
export default async function bake(): Promise<Object3D> {
    s.units("m");
    const plant = new Plant();
    for (let i = 0; i < 3; i++) for (let level = 0; level < 4; level++) {
        bush(plant, "tamarisk" + i, 17 + i * 733, level);
        await task.wait();
    }
    return plant.all;
}
