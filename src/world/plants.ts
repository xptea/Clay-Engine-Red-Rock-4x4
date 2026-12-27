import { BufferGeometry, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Material, Matrix4, Mesh, NoColorSpace, Object3D, PerspectiveCamera, Quaternion, ShaderMaterial, Vector3, Vector4 } from "three";
import { assets, scene, task } from "clay";
import { pixelCone, shared } from "./shared";
import { floats, info } from "./land";
import { aim, clear, scan, scans, seen } from "./ground";
import { CLOSE } from "./sunmaps";
import common from "../shaders/common.glsl";
import plantV from "../shaders/plant.vert.glsl";
import plantF from "../shaders/plant.frag.glsl";
import shadeV from "../shaders/shade.vert.glsl";
import shadeF from "../shaders/shade.frag.glsl";

const models: Object3D[] = [assets.gltf("assets/models/cottonwood.glb").scene, assets.gltf("assets/models/tamarisk.glb").scene, assets.gltf("assets/models/small.glb").scene, assets.gltf("assets/models/boulders.glb").scene, assets.gltf("assets/models/slabs.glb").scene];
const shapes = new Map<string, BufferGeometry>();
// Baked parts carry their own placement, so it is worked into the points once.
export function settled(mesh: Mesh): BufferGeometry {
    let top: Object3D = mesh;
    while (top.parent !== null) top = top.parent;
    top.updateMatrixWorld();
    return mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
}
function shape(name: string): BufferGeometry | undefined {
    const known = shapes.get(name);
    if (known !== undefined) return known;
    for (const m of models) {
        const mesh = m.getObjectByName(name);
        if (!(mesh instanceof Mesh)) continue;
        const g = settled(mesh);
        shapes.set(name, g);
        return g;
    }
    return undefined;
}
const leafMap = assets.texture("assets/scans/leaves.png");
leafMap.colorSpace = NoColorSpace;
leafMap.minFilter = LinearMipmapLinearFilter;
leafMap.magFilter = LinearFilter;
leafMap.anisotropy = 4;
const leaves = { value: leafMap };
const bark = { skinColor: { value: scan(assets.texture("assets/scans/bark-color.png"), true) }, skinRelief: { value: scan(assets.texture("assets/scans/bark-relief.png"), false) } };
const stone = { skinColor: { value: scan(assets.texture("assets/scans/rock-color.png"), true) }, skinRelief: { value: scan(assets.texture("assets/scans/rock-relief.png"), false) } };
export const truckAt = { value: new Vector4(0, 0, 1e6, 1) };

const c = (r: number, g: number, b: number): Vector3 => new Vector3(r, g, b);
type Look = { low: Vector3; high: Vector3; other: Vector3; glow: Vector3 };
type Kind = {
    list: string; shapes: string[]; part: string; surface: number; unit: number; crown: Vector4; look: Look;
    // Where levels hand over, in metres. The last number is where it is gone.
    ranges: number[]; cell: number; shade: number; thick: number;
};
const COTTON: Look = { low: c(0.066, 0.104, 0.050), high: c(0.195, 0.270, 0.105), other: c(0.175, 0.255, 0.098), glow: c(0.084, 0.160, 0.046) };
const CEDAR: Look = { low: c(0.082, 0.108, 0.058), high: c(0.275, 0.345, 0.195), other: c(0.235, 0.310, 0.125), glow: c(0.095, 0.130, 0.048) };
const RUST: Look = { low: c(0.215, 0.118, 0.052), high: c(0.540, 0.318, 0.138), other: c(0.430, 0.285, 0.140), glow: c(0.110, 0.056, 0.018) };
const SAGE: Look = { low: c(0.075, 0.084, 0.056), high: c(0.205, 0.220, 0.150), other: c(0.230, 0.190, 0.115), glow: c(0.040, 0.045, 0.022) };
const STRAW: Look = { low: c(0.130, 0.108, 0.042), high: c(0.430, 0.375, 0.185), other: c(0.500, 0.420, 0.235), glow: c(0.125, 0.108, 0.040) };
const REED: Look = { low: c(0.055, 0.085, 0.018), high: c(0.140, 0.180, 0.055), other: c(0.3, 0.3, 0.1), glow: c(0.055, 0.078, 0.014) };
const SPIKE: Look = { low: c(0.080, 0.105, 0.045), high: c(0.215, 0.230, 0.115), other: c(0.3, 0.3, 0.1), glow: c(0.030, 0.035, 0.012) };
const PAD: Look = { low: c(0.170, 0.205, 0.095), high: c(0.400, 0.440, 0.235), other: c(0.3, 0.3, 0.1), glow: c(0, 0, 0) };
const THORN: Look = { low: c(0.500, 0.440, 0.300), high: c(0.800, 0.740, 0.560), other: c(0.3, 0.3, 0.1), glow: c(0, 0, 0) };
const WOOD: Look = { low: c(0.120, 0.090, 0.070), high: c(0.330, 0.265, 0.210), other: c(0.1, 0.1, 0.1), glow: c(0, 0, 0) };
const ROCK: Look = { low: c(0.250, 0.100, 0.062), high: c(0.430, 0.200, 0.130), other: c(0.360, 0.205, 0.150), glow: c(0, 0, 0) };
const kinds: Kind[] = [];
function leafy(list: string, shapes: string[], look: Look, unit: number, crown: Vector4, ranges: number[], cell: number, shade: number, woody: boolean, thick: number): void {
    kinds.push({ list, shapes, part: "_leaf", surface: 0, unit, crown, look, ranges, cell, shade, thick });
    if (woody) kinds.push({ list, shapes, part: "_wood", surface: 2, unit, crown, look: WOOD, ranges: [ranges[0], ranges[1], ranges[1] * 2.2], cell, shade: 0, thick });
}
// shade: 1 casts into both sun maps, 2 only into the sharp one near the truck.
leafy("cottonwood", ["cottonwood0", "cottonwood1", "cottonwood2"], COTTON, 9, new Vector4(5.2, 4.2, 4.4, 0.42), [120, 300, 1700], 190, 1, true, 0.30);
leafy("tamarisk", ["tamarisk0", "tamarisk1", "tamarisk2"], CEDAR, 3.4, new Vector4(1.3, 1.9, 1.9, 0.34), [85, 200, 520, 1700], 190, 1, true, 0.55);
leafy("rust", ["tamarisk1", "tamarisk2", "tamarisk0"], RUST, 3.4, new Vector4(1.3, 1.9, 1.9, 0.30), [85, 200, 520, 1700], 190, 1, true, 0.45);
leafy("sage", ["sage0", "sage1"], SAGE, 0.8, new Vector4(0.22, 0.55, 0.5, 0.09), [60, 170, 900], 256, 2, false, 1.6);
kinds.push({ list: "straw", shapes: ["straw0", "straw1"], part: "", surface: 1, unit: 1, crown: new Vector4(0, 1, 1, 0.34), look: STRAW, ranges: [45, 125, 330], cell: 24, shade: 2, thick: 0 });
kinds.push({ list: "reed", shapes: ["reed0", "reed1"], part: "", surface: 1, unit: 1, crown: new Vector4(0, 1, 1, 0.27), look: REED, ranges: [45, 125, 330], cell: 24, shade: 2, thick: 0 });
kinds.push({ list: "yucca", shapes: ["yucca"], part: "", surface: 1, unit: 1, crown: new Vector4(0, 1, 1, 0.03), look: SPIKE, ranges: [200], cell: 40, shade: 2, thick: 0 });
kinds.push({ list: "pear", shapes: ["pear"], part: "", surface: 2, unit: 1, crown: new Vector4(0.3, 1, 1, 0), look: PAD, ranges: [200], cell: 40, shade: 2, thick: 0 });
kinds.push({ list: "pear", shapes: ["pear"], part: "_spine", surface: 2, unit: 1, crown: new Vector4(0.3, 1, 1, 0), look: THORN, ranges: [45], cell: 40, shade: 0, thick: 0 });
kinds.push({ list: "stone", shapes: ["stone0", "stone1", "stone2"], part: "", surface: 3, unit: 1, crown: new Vector4(0, 1, 1, 0), look: ROCK, ranges: [150], cell: 40, shade: 0, thick: 0 });
kinds.push({ list: "boulder", shapes: ["boulder0", "boulder1", "boulder2", "boulder3"], part: "", surface: 3, unit: 1, crown: new Vector4(0, 1, 1, 0), look: ROCK, ranges: [110, 1500], cell: 400, shade: 2, thick: 0 });
kinds.push({ list: "slab", shapes: ["slab0", "slab1", "slab2", "slab3"], part: "", surface: 3, unit: 1, crown: new Vector4(0, 1, 1, 0), look: ROCK, ranges: [450], cell: 120, shade: 2, thick: 0 });

// Shrubs, trees and rocks close by are picked one by one, so each is drawn at one
// level only. Grass and the last tree and shrub levels stay in fixed cells.
type Level = { from: number; to: number; overlap: number; before: number; geometry: BufferGeometry; material: Material };
class Cell {
    readonly runs: (Run | undefined)[] = [];
    readonly parts: Cell[] = [];
    grassShape = 0;
    readonly shade: (InstancedMesh | undefined)[] = [];
    constructor(readonly x: number, readonly y: number, readonly z: number, readonly r: number, readonly ids: number[]) {}
}
// The terrain is static. Keep each cell's transforms in two contiguous
// arrays, then copy visible runs into one draw per species, shape and LOD.
class Run {
    readonly roots: Float32Array;
    readonly spins: Float32Array;
    constructor(bed: Bed, ids: number[]) {
        this.roots = new Float32Array(ids.length * 3);
        this.spins = new Float32Array(ids.length * 3);
        for (let j = 0; j < ids.length; j++) {
            const i = ids[j];
            for (let k = 0; k < 3; k++) {
                this.roots[j * 3 + k] = bed.list[i * 6 + k];
                this.spins[j * 3 + k] = bed.spin[i * 3 + k];
            }
        }
    }
}
class Batch {
    readonly mesh: InstancedMesh;
    readonly roots: Float32Array;
    readonly spins: Float32Array;
    readonly origins: InstancedBufferAttribute;
    readonly turns: InstancedBufferAttribute;
    readonly runs: Run[] = [];
    used = 0;
    end = 0;
    first = -1;
    constructor(readonly level: Level, capacity: number) {
        const g = level.geometry.clone();
        this.roots = new Float32Array(capacity * 3);
        this.spins = new Float32Array(capacity * 3);
        this.origins = new InstancedBufferAttribute(this.roots, 3);
        this.turns = new InstancedBufferAttribute(this.spins, 3);
        g.setAttribute("plantRoot", this.origins);
        g.setAttribute("plantSpin", this.turns);
        const m = new InstancedMesh(g, level.material, capacity);
        m.name = "plant cells";
        m.visible = false;
        m.frustumCulled = false;
        m.renderOrder = level.from < 0 ? 1 : 2 + Math.floor(level.from / 12);
        m.count = 0;
        scene.add(m);
        this.mesh = m;
    }
    add(run: Run): void {
        // Only the common prefix is guaranteed intact after a shorter list.
        if (this.first >= 0 || this.used === this.runs.length || this.runs[this.used] !== run) {
            if (this.first < 0) this.first = this.end;
            this.roots.set(run.roots, this.end);
            this.spins.set(run.spins, this.end);
            if (this.used === this.runs.length) this.runs.push(run);
            else this.runs[this.used] = run;
        }
        this.end += run.roots.length;
        this.used++;
    }
    done(): void {
        this.runs.length = this.used;
        if (this.first >= 0) {
            this.origins.addUpdateRange(this.first, this.end - this.first);
            this.turns.addUpdateRange(this.first, this.end - this.first);
            this.origins.needsUpdate = true;
            this.turns.needsUpdate = true;
        }
        const n = this.end / 3;
        if (this.mesh.count !== n) this.mesh.count = n;
        if (this.mesh.visible !== (n > 0)) this.mesh.visible = n > 0;
        this.used = 0;
        this.end = 0;
        this.first = -1;
    }
}
// One instanced mesh that is refilled every frame, growing as it needs to.
class Pool {
    readonly meshes: InstancedMesh[] = [];
    readonly ids: number[] = [];
    count = 0;
    constructor(readonly geometry: BufferGeometry, readonly material: Material, readonly layer: number, readonly block: number, readonly order = 0) {}
    add(bed: Bed, id: number): void {
        const i = Math.floor(this.count / this.block);
        if (i === this.meshes.length) {
            const mesh = new InstancedMesh(this.geometry, this.material, this.block);
            mesh.name = this.layer === 0 ? "near plants" : "near shade";
            mesh.frustumCulled = false;
            mesh.layers.set(this.layer);
            mesh.renderOrder = this.order;
            scene.add(mesh);
            this.meshes.push(mesh);
        }
        // Instances are fixed in the valley. Leave a slot alone when the
        // same plant occupies it on the next visibility pass.
        if (this.count === this.ids.length || this.ids[this.count] !== id) {
            if (this.count === this.ids.length) this.ids.push(id);
            else this.ids[this.count] = id;
            stand(bed, id, spot);
            this.meshes[i].setMatrixAt(this.count - i * this.block, spot);
        }
        this.count++;
    }
    done(): void {
        for (let i = 0; i < this.meshes.length; i++) {
            const mesh = this.meshes[i];
            const n = Math.max(0, Math.min(this.block, this.count - i * this.block));
            if (mesh.visible !== n > 0) mesh.visible = n > 0;
            if (n === 0) continue;
            if (mesh.count !== n) mesh.count = n;
        }
        this.count = 0;
    }
}
class Bed {
    readonly cells: Cell[] = [];
    // The same plants in small squares, for finding the ones close by.
    readonly squares = new Map<number, Cell>();
    // Turn and size of every plant, worked out once.
    readonly spin: Float32Array;
    readonly near: Pool[][] = [];    // by shape, then level
    readonly shades: Pool[] = [];
    readonly closeShades: Pool[] = [];
    readonly dark: (BufferGeometry | undefined)[] = [];   // what grass casts
    readonly far: Level[][] = [];
    readonly batches: Batch[][] = [];
    readonly wide: (BufferGeometry | undefined)[] = [];
    readonly levels: Level[][] = [];
    reach = 0;
    farReach = 0;
    hasFar = false;
    share = 0;
    readonly grass: boolean;
    constructor(readonly kind: Kind, readonly list: Float32Array, readonly caster: Material, n: number) {
        this.grass = kind.list === "straw" || kind.list === "reed";
        this.spin = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
            const k = list[i * 6 + 3] / kind.unit;
            this.spin[i * 3] = Math.cos(list[i * 6 + 4]) * k;
            this.spin[i * 3 + 1] = Math.sin(list[i * 6 + 4]) * k;
            this.spin[i * 3 + 2] = k * (0.86 + 0.28 * list[i * 6 + 5]);
        }
    }
}
const beds: Bed[] = [];
const counts = new Map<string, number>([["cottonwood", info.cottonwood], ["tamarisk", info.tamarisk], ["rust", info.rust], ["sage", info.sage], ["straw", info.straw], ["reed", info.reed], ["yucca", info.yucca], ["pear", info.pear], ["stone", info.stone], ["boulder", info.boulder], ["slab", info.slab]]);

function stand(bed: Bed, i: number, out: Matrix4): void {
    const l = bed.list;
    const a = bed.spin[i * 3];
    const b = bed.spin[i * 3 + 1];
    out.set(a, 0, b, l[i * 6], 0, bed.spin[i * 3 + 2], 0, l[i * 6 + 1], -b, 0, a, l[i * 6 + 2], 0, 0, 0, 1);
}
let planted = 0;
let cellCount = 0;
async function plant(k: Kind): Promise<void> {
    const list = floats(k.list);
    const count = counts.get(k.list) ?? 0;
    if (k.surface !== 2 || k.part === "") planted += count;
    const caster = new ShaderMaterial({ vertexShader: common + shadeV, fragmentShader: common + shadeF, side: 2, transparent: true, depthWrite: true, uniforms: { ...shared, leaves, crown: { value: k.crown }, leafy: { value: k.surface === 0 ? 1 : 0 } } });
    const bed = new Bed(k, list, caster, count);
    // Compile one program per surface, shared by every species and LOD.
    // This lets the driver remove leaf lighting from grass and stone, and
    // triplanar rock lookups from the high-overdraw foliage pass.
    const source = common + "\nconst float kind = " + k.surface + ".0;\n";
    // One material per level: they differ only in where they fade.
    let from = -60;
    let before = 1;
    const looks: { from: number; to: number; overlap: number; before: number; material: Material; batched: boolean }[] = [];
    for (const to of k.ranges) {
        // Levels blend over a third of the way to the next, too slowly to notice.
        const overlap = to * (to === k.ranges[k.ranges.length - 1] ? 0.32 : 0.17);
        const band = { value: new Vector4(from, to, before, overlap) };
        const batched = bed.grass || (from > 0 && to === k.ranges[k.ranges.length - 1]);
        looks.push({ from, to, overlap, before, batched, material: new ShaderMaterial({
            vertexShader: (batched ? "#define PLANT_BATCH\n" : "") + source + plantV, fragmentShader: source + plantF, side: k.surface < 1.5 ? 2 : 0, transparent: k.surface < 1.5, blending: k.surface < 1.5 ? 0 : 1, depthWrite: true,
            uniforms: { ...shared, ...(k.surface === 3 ? stone : bark), leaves, pixelCone, truckAt, band, crown: { value: k.crown }, toneLow: { value: k.look.low }, toneHigh: { value: k.look.high }, toneOther: { value: k.look.other }, glowing: { value: k.look.glow }, thick: { value: k.thick } },
        }) });
        from = to;
        before = overlap;
    }
    for (const name of k.shapes) {
        const levels: Level[] = [];
        const pools: Pool[] = [];
        const fixed: Level[] = [];
        for (let i = 0; i < looks.length; i++) {
            const g = shape(name + "_" + i + k.part) ?? (i === 0 ? shape(name + k.part) : undefined);
            if (g === undefined) continue;
            const l = { from: looks[i].from, to: looks[i].to, overlap: looks[i].overlap, before: looks[i].before, geometry: g, material: looks[i].material };
            if (looks[i].batched) {
                fixed.push(l);
                bed.farReach = Math.max(bed.farReach, l.to + l.overlap);
            } else {
                levels.push(l);
                pools.push(new Pool(g, l.material, 0, k.surface === 1 || k.surface === 3 ? 512 : i > 0 ? 256 : 64, i === 0 ? 1 : 2 + Math.floor(l.from / 12)));
                bed.reach = Math.max(bed.reach, l.to + l.overlap);
            }
        }
        bed.levels.push(levels);
        bed.near.push(pools);
        bed.far.push(fixed);
        if (fixed.length > 0) bed.hasFar = true;
        if (k.shade > 0) {
            const g = (k.surface === 1 ? shape(name + "_2" + k.part) : undefined) ?? shape(name + "_1" + k.part) ?? shape(name + k.part) ?? shape(name + "_0" + k.part);
            if (g === undefined) throw new Error("No shade for " + name);
            if (bed.grass) bed.dark.push(g);
            else {
                bed.shades.push(new Pool(g, caster, 3, 128));
                bed.closeShades.push(new Pool(g, caster, 2, 32));
            }
        }
        bed.wide.push(k.shade === 1 ? shape(name + "_3" + k.part) ?? shape(name + "_2" + k.part) : undefined);
        await task.wait();
    }
    if (bed.hasFar || k.shade === 1) bed.cells.push(...gather(list, count, k.cell));
    const nearby = k.cell === SQUARE ? bed.cells : gather(list, count, SQUARE);
    for (const c of nearby) bed.squares.set(squareOf(list[c.ids[0] * 6], list[c.ids[0] * 6 + 2], SQUARE), c);
    if (bed.grass) {
        for (const part of gather(list, count, SQUARE / 4)) {
            const o = part.ids[0] * 6;
            const parent = bed.squares.get(squareOf(list[o], list[o + 2], SQUARE));
            if (parent === undefined) throw new Error("Missing grass cell");
            part.runs.push(new Run(bed, part.ids));
            parent.parts.push(part);
        }
    }
    prepareBatches(bed);
    for (const group of bed.batches) cellCount += group.length;
    const own = rota.indexOf(k.list + k.part);
    bed.share = own >= 0 ? own : [3, 4, 5, 3, 4, 5, 2][beds.length % 7];
    beds.push(bed);
    shown.push(0);
}
const SQUARE = 24;
function squareOf(x: number, z: number, size: number): number {
    return Math.floor((z + 1024) / size) * 1000 + Math.floor((x + 1024) / size);
}
function gather(list: Float32Array, count: number, size: number): Cell[] {
    const buckets = new Map<number, number[]>();
    for (let i = 0; i < count; i++) {
        const key = squareOf(list[i * 6], list[i * 6 + 2], size);
        const b = buckets.get(key);
        if (b === undefined) buckets.set(key, [i]);
        else b.push(i);
    }
    const out: Cell[] = [];
    for (const ids of buckets.values()) {
        let x = 0, y = 0, z = 0;
        for (const i of ids) {
            x += list[i * 6];
            y += list[i * 6 + 1];
            z += list[i * 6 + 2];
        }
        x /= ids.length;
        y /= ids.length;
        z /= ids.length;
        let r = 0;
        for (const i of ids) r = Math.max(r, Math.hypot(list[i * 6] - x, list[i * 6 + 1] - y, list[i * 6 + 2] - z) + list[i * 6 + 3] * 1.3 + 0.5);
        out.push(new Cell(x, y, z, r, ids));
    }
    return out;
}
// Which model a plant uses. It must be the same at every level and in every cell.
function shapeOf(bed: Bed, i: number): number {
    const n = bed.levels.length;
    return bed.grass ? squareOf(bed.list[i * 6], bed.list[i * 6 + 2], bed.kind.cell) % n : (i * 7919 + 13) % n;
}

// Each plant belongs to one cell and one variant. That gives an exact
// capacity bound without dropping instances at dense spots on the trail.
function prepareBatches(bed: Bed): void {
    if (!bed.hasFar) return;
    const totals: number[] = [];
    for (const levels of bed.far) totals.push(0);
    for (const cell of bed.cells) {
        const ids: number[][] = [];
        for (const levels of bed.far) ids.push([]);
        if (bed.grass) {
            cell.grassShape = shapeOf(bed, cell.ids[0]);
            ids[cell.grassShape] = cell.ids;
        } else for (const i of cell.ids) ids[shapeOf(bed, i)].push(i);
        for (let v = 0; v < ids.length; v++) {
            totals[v] += ids[v].length;
            cell.runs.push(ids[v].length > 0 ? new Run(bed, ids[v]) : undefined);
        }
    }
    for (let v = 0; v < bed.far.length; v++) {
        const group: Batch[] = [];
        for (const level of bed.far[v]) group.push(new Batch(level, Math.max(1, totals[v])));
        bed.batches.push(group);
    }
}

const spot = new Matrix4();
function fill(g: BufferGeometry, m: Material, bed: Bed, cell: Cell, shape: number): InstancedMesh | undefined {
    let n = 0;
    for (const i of cell.ids) if (shapeOf(bed, i) === shape) n++;
    if (n === 0) return undefined;
    const mesh = new InstancedMesh(g, m, n);
    n = 0;
    for (const i of cell.ids) {
        if (shapeOf(bed, i) !== shape) continue;
        stand(bed, i, spot);
        mesh.setMatrixAt(n++, spot);
    }
    scene.add(mesh);
    return mesh;
}
export const plants = { planted: 0, cells: 0, shown: 0 };
const NEAR_SUN = 40;
// Which frame of the round each bed is picked in, the heavy ones apart.
const SHARES = 6;
const rota: string[] = ["straw", "tamarisk_leaf", "rust_leaf", "sage_leaf", "boulder", "cottonwood_leaf"];
let turn = 0;
let lastX = 1e6;
let lastZ = 0;
let ex = 0;
let ey = 0;
let ez = 0;
const last = new Quaternion();
let orbit = false;
const shown: number[] = [];
function pickCells(bed: Bed, sunX: number, sunY: number, sunZ: number): number {
    if (!bed.hasFar && bed.kind.shade !== 1) return 0;
    const sr = shared.sunRight.value;
    const su = shared.sunUp.value;
    const shapes = bed.levels.length;
    let count = 0;
    for (const cell of bed.cells) {
        const dx = cell.x - ex, dy = cell.y - ey, dz = cell.z - ez;
        const dist2 = dx * dx + dy * dy + dz * dz;
        const limit = bed.farReach + cell.r;
        // A grass cell well outside the 330 m band cannot reach the
        // 200 m deep near sun camera. Retire any previous shadow first.
        if (bed.grass && dist2 >= limit * limit) {
            for (const m of cell.shade) if (m !== undefined && m.visible) m.visible = false;
            continue;
        }
        const gap = Math.sqrt(dist2);
        const inside = seen(cell.x, cell.y, cell.z, cell.r + 1.5);
        const from = cell.grassShape;
        const to = bed.grass ? from : shapes - 1;
        for (let v = from; v <= to; v++) {
            const run = cell.runs[v];
            if (!inside || run === undefined) continue;
            for (const batch of bed.batches[v]) {
                const far = batch.level;
                const start = far.from - far.before;
                const stop = far.to + far.overlap;
                if (gap - cell.r >= stop || gap + cell.r <= start) continue;
                // Resolve the dense grass bands in 6 m squares, using the
                // same variant as the parent 24 m square at all distances.
                if (bed.grass && stop < bed.farReach) {
                    for (const part of cell.parts) {
                        const x = part.x - ex, y = part.y - ey, z = part.z - ez;
                        const q = x * x + y * y + z * z;
                        const outer = stop + part.r;
                        const inner = Math.max(0, start - part.r);
                        if (q > outer * outer || q < inner * inner || !seen(part.x, part.y, part.z, part.r + 1.5)) continue;
                        const small = part.runs[0];
                        if (small !== undefined) batch.add(small);
                    }
                } else batch.add(run);
            }
        }
        const casts = bed.grass ? bed.dark : bed.wide;
        if (casts.length === 0 || (!bed.grass && bed.kind.shade !== 1)) continue;
        const qx = cell.x - sunX, qy = cell.y - sunY, qz = cell.z - sunZ;
        const on = bed.grass ? Math.abs(qx * sr.x + qy * sr.y + qz * sr.z) < NEAR_SUN + cell.r && Math.abs(qx * su.x + qy * su.y + qz * su.z) < NEAR_SUN + cell.r : gap - cell.r < 290;
        for (let v = from; v <= to; v++) {
            const g = casts[v];
            if (g === undefined) continue;
            while (cell.shade.length <= v) cell.shade.push(undefined);
            let mesh = cell.shade[v];
            if (mesh === undefined && on) {
                mesh = fill(g, bed.caster, bed, cell, v);
                if (mesh === undefined) continue;
                mesh.name = "far shade";
                mesh.computeBoundingSphere();
                mesh.layers.set(bed.grass ? 2 : 1);
                cell.shade[v] = mesh;
            }
            if (mesh !== undefined && mesh.visible !== on) mesh.visible = on;
        }
    }
    for (const group of bed.batches) for (const batch of group) {
        batch.done();
        if (batch.mesh.visible) count++;
    }
    return count;
}
function pickNear(bed: Bed): void {
    const l = bed.list;
    const most = bed.reach * bed.reach;
    const a = Math.ceil(bed.reach / SQUARE);
    const row = Math.floor((ez + 1024) / SQUARE);
    const col = Math.floor((ex + 1024) / SQUARE);
    for (let j = row - a; j <= row + a; j++) for (let k = col - a; k <= col + a; k++) {
        const cell = bed.squares.get(j * 1000 + k);
        if (cell === undefined || !seen(cell.x, cell.y, cell.z, cell.r + 1.5)) continue;
        const dx = cell.x - ex, dy = cell.y - ey, dz = cell.z - ez;
        const limit = bed.reach + cell.r;
        if (dx * dx + dy * dy + dz * dz > limit * limit) continue;
        const whole = clear(cell.x, cell.y, cell.z, cell.r);
        for (const i of cell.ids) {
            const o = i * 6;
            const x = l[o], y = l[o + 1], z = l[o + 2];
            const q = (x - ex) * (x - ex) + (y - ey) * (y - ey) + (z - ez) * (z - ez);
            if (q > most) continue;
            const size = l[o + 3];
            if (!whole && !seen(x, y + size * 0.5, z, size * 0.95 + 1.7)) continue;
            const d = Math.sqrt(q);
            const v = shapeOf(bed, i);
            const levels = bed.levels[v];
            for (let n = 0; n < levels.length; n++) {
                const level = levels[n];
                if (d > level.to + level.overlap || d < level.from - level.before) continue;
                bed.near[v][n].add(bed, i);
            }
        }
    }
    for (const pools of bed.near) for (const p of pools) p.done();
}
function pickShade(bed: Bed, sunX: number, sunY: number, sunZ: number): void {
    const sr = shared.sunRight.value;
    const su = shared.sunUp.value;
    const l = bed.list;
    // Project the truck into the same light space as the larger shadow map.
    // Include off-camera casters, plant sway and travel between selections.
    const truck = truckAt.value;
    const tx = truck.x - sunX, tz = truck.y - sunZ;
    const cx = tx * sr.x + tz * sr.z;
    const cy = tx * su.x + tz * su.z;
    const a = Math.ceil(NEAR_SUN * 1.8 / SQUARE);
    const row = Math.floor((sunZ + 1024) / SQUARE);
    const col = Math.floor((sunX + 1024) / SQUARE);
    for (let j = row - a; j <= row + a; j++) for (let k = col - a; k <= col + a; k++) {
        const cell = bed.squares.get(j * 1000 + k);
        if (cell === undefined) continue;
        for (const i of cell.ids) {
            const o = i * 6;
            const size = l[o + 3];
            const px = l[o] - sunX, py = l[o + 1] + size * 0.5 - sunY, pz = l[o + 2] - sunZ;
            const edge = NEAR_SUN + size * 0.8;
            const u = px * sr.x + py * sr.y + pz * sr.z;
            const v = px * su.x + py * su.y + pz * su.z;
            if (Math.abs(u) > edge || Math.abs(v) > edge) continue;
            const tight = CLOSE + 3 + size * 1.3;
            const pools = Math.abs(u - cx) <= tight && Math.abs(v - cy) <= tight ? bed.closeShades : bed.shades;
            pools[shapeOf(bed, i)].add(bed, i);
        }
    }
    for (const p of bed.shades) p.done();
    for (const p of bed.closeShades) p.done();
}
export function pickPlants(camera: PerspectiveCamera, sunX: number, sunY: number, sunZ: number): void {
    // Bands and view edges have slack, so a share of the beds each frame is
    // enough, and every frame costs the same. Only a cut picks them all.
    const rotation = 2 * Math.acos(Math.min(1, Math.abs(last.dot(camera.quaternion))));
    // Refresh all beds when a fast turn starts, before the camera can
    // overtake the tighter margin used while driving straight.
    const all = rotation > 0.10 || (!orbit && rotation > 0.018) || Math.hypot(camera.position.x - lastX, camera.position.z - lastZ) > 4;
    orbit = rotation > (orbit ? 0.009 : 0.018);
    last.copy(camera.quaternion);
    lastX = camera.position.x;
    lastZ = camera.position.z;
    ex = camera.position.x;
    ey = camera.position.y;
    ez = camera.position.z;
    turn = (turn + 1) % SHARES;
    // Keep the wider margin during an orbit. During steady driving reserve
    // six frames of turn plus translation padding on nearby bounding spheres.
    aim(camera, orbit ? 1.38 : Math.min(1.38, 1.10 + rotation * 16));
    for (let b = 0; b < beds.length; b++) {
        const bed = beds[b];
        if (!all && bed.share !== turn) continue;
        shown[b] = pickCells(bed, sunX, sunY, sunZ);
        if (bed.reach > 0) pickNear(bed);
        if (bed.shades.length > 0) pickShade(bed, sunX, sunY, sunZ);
    }
    plants.shown = shown.reduce((x: number, y: number): number => x + y, 0);
}
// Trunks and rocks big enough to stop a truck: x, z, radius.
const solid = new Map<number, number[]>();
// Bushes thick enough to hide the truck: x, z, radius.
const thickets = new Map<number, number[]>();
function thicket(list: string): void {
    const l = floats(list);
    for (let i = 0; i < (counts.get(list) ?? 0); i++) {
        const key = Math.floor((l[i * 6 + 2] + 1024) / 8) * 1000 + Math.floor((l[i * 6] + 1024) / 8);
        const b = thickets.get(key);
        if (b === undefined) thickets.set(key, [l[i * 6], l[i * 6 + 2], l[i * 6 + 3] * 0.42]);
        else b.push(l[i * 6], l[i * 6 + 2], l[i * 6 + 3] * 0.42);
    }
}
// How far inside a bush a point is, in metres; below zero is clear of all.
export function buried(x: number, z: number): number {
    let deep = -9;
    const a = Math.floor((x + 1024) / 8);
    const b = Math.floor((z + 1024) / 8);
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) {
        const s = thickets.get(j * 1000 + i);
        if (s === undefined) continue;
        for (let k = 0; k < s.length; k += 3) deep = Math.max(deep, s[k + 2] - Math.hypot(s[k] - x, s[k + 1] - z));
    }
    return deep;
}
function block(list: string, scale: number, least: number): void {
    const l = floats(list);
    for (let i = 0; i < (counts.get(list) ?? 0); i++) {
        if (l[i * 6 + 3] < least) continue;
        const key = Math.floor((l[i * 6 + 2] + 1024) / 8) * 1000 + Math.floor((l[i * 6] + 1024) / 8);
        const b = solid.get(key);
        if (b === undefined) solid.set(key, [l[i * 6], l[i * 6 + 2], l[i * 6 + 3] * scale]);
        else b.push(l[i * 6], l[i * 6 + 2], l[i * 6 + 3] * scale);
    }
}
export async function buildPlants(): Promise<void> {
    for (const k of kinds) {
        await plant(k);
        await task.wait();
    }
    block("cottonwood", 0.045, 0);
    thicket("tamarisk");
    thicket("rust");
    block("boulder", 0.45, 0.7);
    plants.planted = planted;
    plants.cells = cellCount;
}
export function solids(x: number, z: number, visit: (x: number, z: number, r: number) => void): void {
    const a = Math.floor((x + 1024) / 8);
    const b = Math.floor((z + 1024) / 8);
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) {
        const s = solid.get(j * 1000 + i);
        if (s === undefined) continue;
        for (let k = 0; k < s.length; k += 3) visit(s[k], s[k + 1], s[k + 2]);
    }
}
// Triangles on show by plant and level, for tuning.
export function tally(): string[] {
    const rows: string[] = [];
    for (const bed of beds) {
        const size = (g: BufferGeometry): number => (g.index !== null && g.index !== undefined ? g.index.count : g.attributes.position?.count ?? 0) / 3;
        for (let k = 0; k < bed.kind.ranges.length; k++) {
            let n = 0;
            let tris = 0;
            for (const pools of bed.near) if (k < pools.length) for (const m of pools[k].meshes) if (m.visible) {
                n += m.count;
                tris += m.count * size(m.geometry);
            }
            if (n > 0) rows.push(bed.kind.list + bed.kind.part + " level " + k + ": " + n + " plants, " + (tris / 1e6).toFixed(2) + "M");
        }
        let n = 0;
        let tris = 0;
        let cells = 0;
        for (const group of bed.batches) for (const batch of group) if (batch.mesh.visible) {
            const f = batch.mesh;
            cells += batch.runs.length;
            n += f.count;
            tris += f.count * size(f.geometry);
        }
        rows.push(bed.kind.list + bed.kind.part + " far: " + n + " plants, " + cells + " cells, " + (tris / 1e6).toFixed(2) + "M");
        n = 0;
        tris = 0;
        for (const group of [bed.shades, bed.closeShades]) for (const p of group) for (const m of p.meshes) if (m.visible) {
            n += m.count;
            tris += m.count * size(m.geometry);
        }
        if (n > 0) rows.push(bed.kind.list + bed.kind.part + " near shade: " + n + ", " + (tris / 1e6).toFixed(2) + "M");
    }
    return rows;
}
