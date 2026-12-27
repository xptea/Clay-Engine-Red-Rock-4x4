import { Vector2 } from "three";
import * as s from "clay/modeling";
import { NOSE, TAIL, v2 } from "./truckkit";

// The two sculpted shapes everything else is cut from: the lower body, lofted
// nose to tail, and the cab, lofted belt to roof. Asking for either with an
// inset gives the same shape grown or shrunk, so glass, lamps, seams and
// bumpers all follow the surface.
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (a: number, b: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};
// How far a rounded end has drawn in, d from its tip.
const round = (d: number, r: number): number => d >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d)));

function rib(y: number, inset: number): s.Profile {
    const lead = NOSE - y;
    const trail = y - TAIL;
    const tuck = round(lead, 120) * 0.95 + round(trail, 55) * 0.8;
    const w = 832 - 46 * ease(1450, 2060, y) - 16 * ease(-1650, -2050, y) - tuck - inset;
    const front = ease(760, 2040, y);
    const top = 1240 + 20 * ease(-900, -2040, y) - 118 * front - tuck * 0.8;
    const s_ = top - 132 + tuck * 0.4;
    const foot = 600 + 80 * ease(1750, 2060, y) + 50 * ease(-1800, -2050, y) + tuck * 0.5 + inset;
    const hood = ease(700, 840, y);
    const t = top - inset;
    const half: Vector2[] = [
        v2(w * 0.5, foot), v2(w - 90, foot), v2(w - 44, foot + 6), v2(w - 20, foot + 24), v2(w - 9, foot + 62), v2(w - 3, mix(foot, s_, 0.38)), v2(w + 2, mix(foot, s_, 0.62)), v2(w + 4, s_ - 62),
        v2(w + 2, s_ - 26), v2(w - 5, s_ - 4), v2(w - 20, s_ + 14), v2(w - 40, s_ + 38), v2(w - 58, s_ + 70), v2(w - 74, t - 32), v2(w - 90, t - 13), v2(w - 114, t - 3), v2(w - 150, t),
        v2(w * 0.70, t + hood * 4), v2(w * 0.62, t + hood * 12), v2(w * 0.55, t + hood * 32), v2(w * 0.46, t + hood * 42), v2(w * 0.25, t + hood * 48),
    ];
    const all: Vector2[] = [v2(0, foot), ...half, v2(0, t + hood * 50)];
    for (let i = half.length - 1; i >= 0; i--) all.push(v2(-half[i].x, half[i].y));
    return s.atProfile(new s.Profile(all), { y, rx: 90 });
}
const hulls = new Map<number, s.Part>();
export function hull(inset = 0): s.Part {
    let known = hulls.get(inset);
    if (known === undefined) {
        const at: number[] = [];
        for (const d of [0, 3, 9, 20, 36, 60, 90, 125, 200, 330, 480, 640, 800, 960, 1120, 1240, 1300, 1380]) at.push(NOSE - d);
        for (let y = 480; y > -1600; y -= 260) at.push(y);
        for (const d of [430, 280, 160, 90, 55, 34, 18, 8, 2, 0]) at.push(TAIL + d);
        const long = NOSE - TAIL;
        const ribs = at.map(y => {
            const p = rib(y, inset);
            return s.atProfile(p, { y: y + inset * ((NOSE + TAIL) / 2 - y) / long * 2, rx: 90 });
        });
        known = s.shade(s.loft("hull", ribs), 38);
        hulls.set(inset, known);
    }
    return s.copy(known);
}

// One level of the cab, seen from above: bowed at the screen, round at the corners.
function deck(z: number, w: number, back: number, front: number, r: number, bow: number): s.Profile {
    const pts: Vector2[] = [];
    const corner = (cx: number, cy: number, from: number): void => {
        for (let i = 0; i <= 7; i++) {
            const a = (from + i * 90 / 7) / 57.29578;
            const x = cx + Math.cos(a) * r;
            const y = cy + Math.sin(a) * r;
            pts.push(v2(x, y - (y > 0 && cy > 0 ? bow * x * x / (w * w) : 0)));
        }
    };
    corner(w - r, front - r, 0);
    for (let i = 1; i < 10; i++) {
        const x = (w - r) * (1 - i / 5);
        pts.push(v2(x, front - bow * x * x / (w * w)));
    }
    corner(-w + r, front - r, 90);
    corner(-w + r, back + r, 180);
    corner(w - r, back + r, 270);
    return s.atProfile(new s.Profile(pts), { z });
}
const cabs = new Map<string, s.Part>();
// `back` lets the same shape run on over the bed, for the sails.
export function cab(inset = 0, back = -430): s.Part {
    const key = inset + "/" + back;
    let known = cabs.get(key);
    if (known === undefined) {
        const i = inset;
        const far = back < -430;
        const b = (y: number): number => (far ? back : y) + i;
        const rows: number[][] = [
            [1130 - Math.max(0, i), 752, -432, 905, 90, 95], [1235, 738, -430, 812, 90, 95], [1400, 703, -414, 672, 90, 88], [1560, 664, -396, 530, 90, 80], [1680, 631, -380, 420, 92, 72],
            [1738 - i * 0.4, 606, -366, 352, 96, 64], [1778 - i * 0.7, 572, -346, 284, 100, 54], [1804 - i * 0.9, 516, -312, 206, 104, 44], [1820 - i, 430, -256, 116, 100, 32], [1829 - i, 300, -170, 0, 90, 16], [1833 - i, 110, -90, -40, 20, 0],
        ];
        known = s.shade(s.loft("cab", rows.filter(r => r[3] - b(r[2]) - i > 46 && r[1] - i > 40).map(r => deck(r[0], r[1] - i, b(r[2]), r[3] - i, Math.max(4, Math.min(r[4] - i * 0.5, r[1] - i - 8, (r[3] - b(r[2]) - i) / 2 - 6)), r[5]))), 40);
        cabs.set(key, known);
    }
    return s.copy(known);
}
// The layer of a shape between two depths, where it passes through `where`.
export function skin(shape: (inset: number) => s.Part, outer: number, inner: number, where: s.Part): s.Part {
    // The small piece goes first: that is ten times quicker than cutting the big ones.
    return s.cut(s.intersect(where, shape(outer)), shape(inner));
}
export function forget(): void {
    for (const p of hulls.values()) s.remove(p);
    for (const p of cabs.values()) s.remove(p);
    hulls.clear();
    cabs.clear();
}
