import { Object3D, Vector2, Vector3 } from "three";
import * as s from "clay/modeling";

// The VOID, a half-cab trail pickup of our own design. Millimetres, Z up, +Y forward, ground at zero.
// Every part joins one mesh per finish, and the game paints them by name.
const bins = new Map<string, s.Part[]>();
export function add(finish: string, ...parts: s.Part[]): void {
    const list = bins.get(finish);
    if (list === undefined) bins.set(finish, [...parts]);
    else for (const p of parts) list.push(p);
}
export function flush(prefix: string, into: Object3D): void {
    for (const [finish, list] of bins) {
        const one = list.length === 1 ? list[0] : s.merge(...list);
        one.mesh.name = prefix + finish;
        into.add(one.mesh);
    }
    bins.clear();
}
export const FRONT = 1290;
export const REAR = -1250;
export const TAIL = -2050;
export const NOSE = 2060;
export const WHEEL = 520;           // height of the arch centres
export const v2 = (x: number, y: number): Vector2 => new Vector2(x, y);
export function block(name: string, w: number, d: number, h: number, x: number, y: number, z: number, round = 0): s.Part {
    const b = s.box(name, w, d, h);
    if (round > 0) s.fillet(b, round);
    return s.at(b, { x, y, z });
}
// A cylinder lying across the truck, centred on x.
export function across(name: string, diameter: number, long: number, x: number, y: number, z: number): s.Part {
    return s.at(s.cylinder(name, diameter, long), { x: x - long / 2, y, z, ry: 90 });
}
export function pipe(name: string, diameter: number, bend: number, points: number[][]): s.Part {
    return s.wire(name, new s.Path(points.map(p => new Vector3(p[0], p[1], p[2]))), { diameter, fillet: Math.max(bend, diameter * 0.55) });
}
// An outline drawn on the tail, X to the right and Y up, pushed out backwards.
export function onTail(name: string, outline: s.Profile, deep: number, x: number, y: number, z: number): s.Part {
    return s.at(s.extrude(name, outline, deep), { x, y, z, rx: 90 });
}
export function ringOf(w: number, h: number, r: number, thick: number): s.Profile {
    return s.subtractProfiles(s.rect(w, h, r), s.rect(w - thick * 2, h - thick * 2, Math.max(2, r - thick)));
}
