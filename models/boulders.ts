import { Group, Object3D, Vector3 } from "three";
import { task } from "clay";
import * as s from "clay/modeling";
import { range, sow } from "./kit";

// Sandstone boulders a metre across, and river cobbles.
export default async function bake(): Promise<Object3D> {
    s.units("m");
    const all = new Group();
    for (let i = 0; i < 4; i++) for (let level = 0; level < 2; level++) {
        sow(41 + i * 311);
        const points: Vector3[] = [];
        for (let k = 0; k < 22; k++) {
            const v = new Vector3(range(-1, 1), range(-1, 1), range(-1, 1)).normalize();
            points.push(new Vector3(v.x * range(0.42, 0.56), v.y * range(0.34, 0.50), v.z * range(0.24, 0.40) + 0.18));
        }
        const rock = s.hull("rock", points);
        if (level === 0) s.displace(rock, 0.045, 0.22, { octaves: 3, seed: 5 + i, step: 0.11 });
        s.shade(rock, 50);
        rock.mesh.name = "boulder" + i + "_" + level;
        all.add(rock.mesh);
        await task.wait();
    }
    s.detail(9);
    for (let i = 0; i < 3; i++) {
        const stone = s.displace(s.scaleAxes(s.sphere("stone", 1), new Vector3(1, 0.72, 0.42)), 0.10, 0.6, { octaves: 2, seed: 20 + i, step: 0.3 });
        stone.mesh.name = "stone" + i;
        all.add(stone.mesh);
    }
    return all;
}
