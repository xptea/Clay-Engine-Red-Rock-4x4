import { Object3D, Vector3 } from "three";
import { task } from "clay";
import * as s from "clay/modeling";
import { Plant, range, rnd, sow } from "./kit";

// Fremont cottonwoods, 9 m tall: leaning forked trunks under rounded, clumpy
// crowns. Level 0 is close up, 2 is far away; all levels share one skeleton.
function tree(plant: Plant, name: string, start: number, level: number): void {
    sow(start);
    const tips: { at: Vector3; dir: Vector3 }[] = [];
    const grow = (at: Vector3, dir: Vector3, long: number, thick: number, depth: number): void => {
        const mid = at.clone().addScaledVector(dir, long * 0.5).add(new Vector3(range(-0.08, 0.08) * long, range(-0.08, 0.08) * long, 0));
        const end = at.clone().addScaledVector(dir, long);
        const sides = level === 0 ? [9, 7, 5, 4][depth] : level === 1 ? [5, 4, 3, 3][depth] : 3;
        if (level < 2 || depth < 2) {
            plant.limb(at, mid, thick, thick * 0.84, sides);
            plant.limb(mid, end, thick * 0.84, thick * 0.62, sides);
        }
        if (depth === 3) {
            tips.push({ at: end, dir });
            return;
        }
        if (depth === 2) tips.push({ at: mid, dir });
        if (depth === 1) tips.push({ at: end, dir: new Vector3(dir.x, dir.y, -0.2) });
        const forks = depth === 0 ? 3 : 3 + (rnd() < 0.35 ? 1 : 0);
        const spin = rnd() * 6.283;
        for (let k = 0; k < forks; k++) {
            const a = spin + (k / forks) * 6.283 + range(-0.4, 0.4);
            const lean = [0.52, 0.66, 0.85][depth] * (k === 0 ? 0.45 : 1) * range(0.75, 1.2);
            const next = dir.clone().multiplyScalar(Math.cos(lean)).add(new Vector3(Math.cos(a) * Math.sin(lean), Math.sin(a) * Math.sin(lean), 0.16)).normalize();
            if (next.z < -0.05) next.z = 0.05;
            grow(end, next.normalize(), long * range(0.68, 0.86), thick * 0.6, depth + 1);
        }
    };
    const stems = 2 + (rnd() < 0.5 ? 1 : 0);
    const spin = rnd() * 6.283;
    for (let i = 0; i < stems; i++) {
        const a = spin + i * 6.283 / stems;
        grow(new Vector3(Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.25), new Vector3(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 1).normalize(), range(1.9, 2.5), 0.21 - 0.02 * i, 0);
    }
    const each = [38, 17, 7][level];
    const size = [0.60, 0.88, 1.50][level];
    for (let i = 0; i < tips.length; i++) {
        if (level === 2 && i % 3 !== 0) continue;
        const t = tips[i];
        const base = Math.atan2(t.dir.y, t.dir.x);
        for (let k = 0; k < each; k++) {
            const at = t.at.clone().add(new Vector3(range(-0.62, 0.62), range(-0.62, 0.62), range(-0.95, 0.5)));
            plant.spray(level === 0 ? [0, 7, 1][k % 3] : level === 1 ? [7, 8, 9][k % 3] : 8 + (k % 2), range(0.05, 0.3) > 0.18 ? 0.25 : 0.1, at, base + range(-1.9, 1.9), range(-0.35, 1.15), range(-1.3, 1.3), size * range(0.75, 1.2), 1, 1, t.at, 1.15);
        }
    }
    plant.finish(name + "_" + level, new Vector3(0, 0, 5.2), new Vector3(4.2, 4.2, 4.4));
}
export default async function bake(): Promise<Object3D> {
    s.units("m");
    const plant = new Plant();
    for (let i = 0; i < 3; i++) for (let level = 0; level < 3; level++) {
        tree(plant, "cottonwood" + i, 71 + i * 1301, level);
        await task.wait();
    }
    return plant.all;
}
