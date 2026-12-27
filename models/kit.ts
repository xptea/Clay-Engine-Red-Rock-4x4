import { Float32BufferAttribute, Group, Mesh, Vector2, Vector3 } from "three";
import * as s from "clay/modeling";

// Shared builders for plants. Metres, Z up while modelling.
let seed = 1;
export function sow(n: number): void { seed = n; }
export function rnd(): number {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
}
export function range(a: number, b: number): number { return a + (b - a) * rnd(); }

// One spray of leaves, a metre long: a bent strip, seen from both sides.
// The cell picks a picture from assets/scans/leaves.png.
const cards = new Map<number, s.Part>();
const layouts = new Map<number, number[]>();
function card(cell: number, droop: number, steps: number, wide: number): number {
    const key = cell * 100000 + Math.round(droop * 100) * 100 + steps * 10 + Math.round(wide * 5);
    if (cards.has(key)) return key;
    const part = s.surface("card", (u: number, v: number, out: Vector3): void => {
        out.set((u - 0.5) * wide, -droop * v * v - 0.05 * Math.abs(u - 0.5), v);
    }, 1, steps);
    const body = part.mesh;
    if (!(body instanceof Mesh)) throw new Error("Expected a mesh");
    const spots = body.geometry.attributes.position!;
    const uv: number[] = [];
    for (let i = 0; i < spots.count; i++) {
        const across = Math.min(0.99, Math.max(0.01, 0.5 + spots.getX(i) / wide));
        const up = Math.min(0.99, Math.max(0.01, spots.getY(i)));
        uv.push(((cell % 4) + across) / 4, 1 - (Math.floor(cell / 4) + 1 - up) / 4);
    }
    layouts.set(key, uv);
    cards.set(key, part);
    return key;
}

export class Plant {
    readonly all = new Group();
    private leaves: s.Part[] = [];
    private prints: number[] = [];
    private wood: s.Part[] = [];
    private lumps: { heart: Vector3; reach: number; count: number }[] = [];
    // around: compass angle. rise: angle above level. roll: twist about the spray.
    spray(cell: number, droop: number, at: Vector3, around: number, rise: number, roll: number, length: number, steps = 2, wide = 0.8, heart: Vector3 | undefined = undefined, reach = 1): void {
        const dir = new Vector3(Math.cos(around) * Math.cos(rise), Math.sin(around) * Math.cos(rise), Math.sin(rise));
        const up = new Vector3(0, 0, 1).addScaledVector(dir, -dir.z);
        if (up.lengthSq() < 1e-4) up.set(1, 0, 0);
        up.normalize().applyAxisAngle(dir, roll);
        const key = card(cell, droop, steps, wide);
        const part = s.scale(s.copy(cards.get(key)!), length);
        for (const value of layouts.get(key)!) this.prints.push(value);
        this.leaves.push(s.at(part, { on: new s.Frame(at, dir, up) }));
        this.lumps.push({ heart: heart ?? at, reach: heart === undefined ? 0 : reach, count: layouts.get(key)!.length / 2 });
    }
    limb(from: Vector3, to: Vector3, thick: number, thin: number, sides: number): void {
        const dir = to.clone().sub(from);
        const long = dir.length();
        dir.normalize();
        const side = Math.abs(dir.z) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
        side.addScaledVector(dir, -side.dot(dir)).normalize();
        const ring = (r: number, z: number): s.Profile => {
            const points: Vector2[] = [];
            for (let k = 0; k < sides; k++) points.push(new Vector2(Math.cos((k / sides) * Math.PI * 2) * r, Math.sin((k / sides) * Math.PI * 2) * r));
            return s.atProfile(new s.Profile(points), { z });
        };
        this.wood.push(s.at(s.shade(s.loft("limb", [ring(thick, 0), ring(thin, long)]), 80), { on: new s.Frame(from, dir, side) }));
    }
    solid(part: s.Part): void { this.wood.push(part); }
    // Crowns shade as a heap of soft lumps: normals point away from the lump's
    // heart. The whole part of the first texture coordinate says how far out in the
    // lump a leaf sits, in sixteenths; the rest is its place in the picture.
    finish(name: string, middle: Vector3, reach: Vector3): void {
        if (this.wood.length > 0) {
            const one = this.wood.length === 1 ? this.wood[0] : s.merge(...this.wood);
            one.mesh.name = name + "_wood";
            this.all.add(one.mesh);
            this.wood = [];
        }
        if (this.leaves.length === 0) return;
        const one = this.leaves.length === 1 ? this.leaves[0] : s.merge(...this.leaves);
        const body = one.mesh;
        if (!(body instanceof Mesh)) throw new Error("Expected a mesh");
        const p = body.geometry.attributes.position!;
        if (p.count * 2 !== this.prints.length) throw new Error(name + " has " + p.count + " points for " + this.prints.length / 2);
        const normal: number[] = [];
        const v = new Vector3();
        const w = new Vector3();
        let lump = 0;
        let left = this.lumps[0].count;
        for (let i = 0; i < p.count; i++) {
            while (left === 0) left = this.lumps[++lump].count;
            left--;
            const own = this.lumps[lump];
            v.set((p.getX(i) - middle.x) / reach.x, (p.getY(i) - middle.z) / reach.z, (p.getZ(i) + middle.y) / reach.y);
            let deep = 1;
            v.y += 0.25;
            v.normalize();
            if (own.reach > 0) {
                w.set(p.getX(i) - own.heart.x, p.getY(i) - own.heart.z, p.getZ(i) + own.heart.y).multiplyScalar(1 / own.reach);
                deep = Math.min(1, w.length());
                v.multiplyScalar(0.55).addScaledVector(w, 1 / Math.max(0.35, deep)).normalize();
            }
            normal.push(v.x, v.y, v.z);
            this.prints[i * 2] += Math.min(15, Math.floor(deep * 16));
        }
        body.geometry.setAttribute("uv", new Float32BufferAttribute(this.prints, 2));
        body.geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
        body.name = name + "_leaf";
        this.all.add(body);
        this.leaves = [];
        this.prints = [];
        this.lumps = [];
    }
}
