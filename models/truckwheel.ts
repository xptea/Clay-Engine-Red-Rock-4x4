import { Group, Object3D, Vector3 } from "three";
import * as s from "clay/modeling";
import { add, flush, v2 } from "./truckkit";

// One wheel, 860 across: a mud tyre with a stepped chevron tread on a cream
// steel wheel with a bolted beadlock ring. Axle along Z, outer face towards +Z.
// The game copies it for the corners and the spare.
function wheel(): Object3D {
    const tyre = s.revolve("tyre", s.poly([v2(226, -112), v2(252, -134), v2(330, -147), v2(384, -138), v2(406, -116), v2(410, -60), v2(410, 60), v2(406, 116), v2(384, 138), v2(330, 147), v2(252, 134), v2(226, 112)], 14));
    add("tyre", tyre);
    const lugs: s.Part[] = [];
    const lug = (degrees: number, z: number, along: number, wide: number, turn: number, high: number, name: string): void => {
        const q = degrees / 57.2958;
        const out = new Vector3(Math.cos(q), Math.sin(q), 0);
        const up = new Vector3(0, 0, 1).applyAxisAngle(out, turn / 57.2958);
        lugs.push(s.at(s.chamfer(s.box(name, along, wide, high), 4, "top"), { on: new s.Frame(out.clone().multiplyScalar(430 - high + 1).setZ(z), out, up) }));
    };
    const n = 22;
    for (let i = 0; i < n; i++) {
        const a = i * 360 / n;
        // Long chevron blocks lean towards the direction of travel, each side
        // half a step behind the other, with short and long shoulders in turn.
        for (const k of [-1, 1]) {
            const b = a + (k > 0 ? 0 : 180 / n);
            lug(b, k * 36, 46, 66, k * 32, 23, "centre");
            lug(b + 5.2, k * 92, 60, i % 2 === 0 ? 62 : 48, k * 12, 23, "shoulder");
            const q = (b + 5.2) / 57.2958;
            const r = 388;
            // Shoulder blocks run down the wall as biters.
            lugs.push(s.at(s.box("biter", i % 2 === 0 ? 64 : 40, 40, 16), { x: Math.cos(q) * r, y: Math.sin(q) * r, z: k > 0 ? 130 : -146, rz: b + 5.2 }));
        }
    }
    for (const k of [-1, 1]) {
        add("tyre", s.at(s.torus("rib", 560, 9), { z: k * 138 - 4.5 }), s.at(s.torus("rib2", 700, 7), { z: k * 146 - 3.5 }));
        for (let i = 0; i < 44; i++) add("tyre", s.at(s.box("nick", 26, 5, 5), { x: Math.cos(i * 0.1428) * 362, y: Math.sin(i * 0.1428) * 362, z: k * 144 - 2, rz: i * 8.18 }));
    }
    const words = ["SANDPIPER", "33X12 LT"];
    for (let w = 0; w < 2; w++) for (let i = 0; i < words[w].length; i++) {
        if (words[w].charAt(i) === " ") continue;
        const a = (w === 0 ? 90 : 270) - (i - (words[w].length - 1) / 2) * (w === 0 ? 9.4 : 7.4);
        add("tyre", s.at(s.extrude("letter", s.text(words[w].charAt(i), w === 0 ? 54 : 38), 7), { x: Math.cos(a / 57.2958) * 315, y: Math.sin(a / 57.2958) * 315, z: 142, rz: a - 90 }));
    }
    // Steel wheel: a dished face pierced by eight round holes.
    const barrel = s.revolve("barrel", s.poly([v2(196, -118), v2(232, -118), v2(232, 104), v2(214, 108), v2(202, 96), v2(190, 50), v2(190, -100)], 5));
    const dish = s.revolve("dish", s.poly([v2(40, 34), v2(84, 40), v2(104, 34), v2(118, 14), v2(150, 6), v2(178, 26), v2(196, 40), v2(196, 26), v2(178, 10), v2(150, -8), v2(112, -2), v2(96, 20), v2(40, 20)], 5));
    s.cut(dish, ...s.atEach(s.cylinder("hole", 48, 120), s.ring(8, 149), { z: -50 }));
    const lipOf = s.at(s.tube("turned", 372, 356, 10), { z: 34 });
    add("rim", barrel, dish, lipOf);
    add("tyre", s.at(s.cylinder("drum", 372, 20), { z: -70 }));
    // Beadlock: a black ring with its own circle of bolts.
    const ring = s.chamfer(s.at(s.tube("beadlock", 492, 408, 16), { z: 118 }), 4, "top");
    add("ring", ring);
    add("steel", ...s.atEach(s.extrude("lockbolt", s.polygon(6, 19), 10), s.ring(24, 226), { z: 133 }));
    add("steel", s.at(s.fillet(s.cylinder("hub", 78, 62), 8), { z: 10 }), s.at(s.cylinder("hubcap", 50, 14), { z: 70 }), ...s.atEach(s.extrude("nut", s.polygon(6, 24), 22), s.ring(6, 66), { z: 36 }));
    add("ring", s.at(s.cylinder("valve", 10, 34), { x: 184, z: 40 }));
    const group = new Group();
    group.name = "wheel";
    add("tyre", ...lugs);
    flush("wheel_", group);
    return group;
}

export default function bake(): Object3D {
    return wheel();
}
