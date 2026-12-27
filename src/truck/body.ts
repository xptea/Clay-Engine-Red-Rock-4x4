import { BufferGeometry, Float32BufferAttribute, Material, Matrix4, Mesh, Object3D, Quaternion, ShaderMaterial, Vector3, Vector4, CustomBlending, NormalBlending, SrcAlphaFactor, OneMinusSrcAlphaFactor, ZeroFactor, OneFactor } from "three";
import { assets, scene, task } from "clay";
import { env, shared } from "../world/shared";
import { scan, scans } from "../world/ground";
import { settled, truckAt } from "../world/plants";
import { plateDepth, viewNow, viewOld } from "../film/film";
import common from "../shaders/common.glsl";
import truckV from "../shaders/truck.vert.glsl";
import truckF from "../shaders/truck.frag.glsl";
import motionV from "../shaders/motion.vert.glsl";
import motionF from "../shaders/motion.frag.glsl";
import shadeV from "../shaders/shade.vert.glsl";
import shadeF from "../shaders/shade.frag.glsl";

export const muddy = { value: 0.55 };
const wearMap = { value: scan(assets.texture("assets/scans/truck-wear.png"), false) };
// Colour, then roughness, metal, clear coat, mud; then glass, glow, cabin, wheel.
const finishes = new Map<string, number[]>([
    ["paint", [0.013, 0.088, 0.158, 0.36, 0, 0.45, 0.92]], ["cream", [0.70, 0.61, 0.43, 0.45, 0, 0.1, 0.35]], ["glass", [0, 0, 0, 0.05, 0, 0, 0, 1]],
    ["gloss", [0.012, 0.012, 0.013, 0.16, 0, 0.9, 0.3]], ["rubber", [0.018, 0.018, 0.018, 0.75, 0, 0, 0.6]], ["trim", [0.014, 0.014, 0.015, 0.5, 0, 0, 0.45]], ["dark", [0.015, 0.015, 0.015, 0.8, 0, 0, 0.7]],
    ["chrome", [0.62, 0.62, 0.60, 0.2, 1, 0, 0.3]], ["steel", [0.42, 0.42, 0.41, 0.45, 0.9, 0, 0.5]], ["lamp", [0.52, 0.52, 0.49, 0.12, 0.35, 1, 0.2, 0, 0.03]],
    ["amber", [0.70, 0.22, 0.02, 0.2, 0, 1, 0.3]], ["plate", [0.66, 0.64, 0.55, 0.5, 0, 0, 0.3]], ["ink", [0.012, 0.06, 0.11, 0.6, 0, 0, 0.1]], ["tail", [0.30, 0.010, 0.010, 0.16, 0, 0.9, 0.3, 0, 0.02]],
    ["lens", [0.52, 0.55, 0.56, 0.19, 0.45, 0.8, 0.3]], ["bumper", [0.030, 0.031, 0.034, 0.6, 0.25, 0, 0.8]], ["saffron", [0.60, 0.245, 0.016, 0.45, 0, 0.25, 0.55]],
    ["rack", [0.022, 0.023, 0.025, 0.62, 0.2, 0, 0.6]], ["canvas", [0.235, 0.178, 0.105, 0.92, 0, 0, 0.45]], ["case", [0.46, 0.47, 0.48, 0.42, 0.8, 0, 0.4]], ["olive", [0.052, 0.057, 0.028, 0.5, 0, 0.2, 0.55]],
    ["leather", [0.085, 0.036, 0.017, 0.6, 0, 0, 0.3]], ["wood", [0.27, 0.145, 0.060, 0.62, 0, 0, 0.35]], ["rope", [0.40, 0.29, 0.16, 0.93, 0, 0, 0.35]], ["cabin", [0.165, 0.078, 0.036, 0.62, 0, 0, 0, 0, 0, 1]],
    ["wheel_tyre", [0.027, 0.027, 0.026, 0.87, 0, 0, 0.75, 0, 0, 0, 1]], ["wheel_rim", [0.44, 0.355, 0.225, 0.42, 0, 0.25, 0.55, 0, 0, 0, 1]], ["wheel_ring", [0.020, 0.020, 0.022, 0.5, 0.3, 0, 0.5, 0, 0, 0, 1]], ["wheel_steel", [0.45, 0.45, 0.44, 0.35, 0.9, 0, 0.45, 0, 0, 0, 1]],
]);
const looks = new Map<string, Material>();
function look(name: string): Material {
    const known = looks.get(name);
    if (known !== undefined) return known;
    const f = finishes.get(name);
    if (f === undefined) throw new Error("No finish for " + name);
    const at = (i: number): number => i < f.length ? f[i] : 0;
    const surface = new Vector4(
        name === "paint" ? 1 : 0,
        name === "bumper" || name === "rack" || name === "dark" || name === "wheel_rim" || name === "wheel_ring" || name === "saffron" || name === "olive" ? 1 : 0,
        name === "canvas" ? 1 : 0,
        name === "wheel_tyre" ? 1 : 0
    );
    const m = new ShaderMaterial({ vertexShader: truckV, fragmentShader: common + truckF, side: 2, transparent: name === "glass", depthWrite: name !== "glass",
        // Alpha in the picture is the share of direct sun, which the glass must leave as it finds it.
        blending: name === "glass" ? CustomBlending : NormalBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
        uniforms: {
            ...shared, muddy, truckAt, wearMap, gritMap: scans.dirtRelief, surface: { value: surface },
            env: { value: env.texture }, paint: { value: new Vector3(f[0], f[1], f[2]) },
            finish_: { value: new Vector4(f[3], f[4], f[5], f[6]) },
            trait: { value: new Vector4(at(7), at(8), at(9), at(10)) }
        }
    });
    looks.set(name, m);
    return m;
}
const caster = new ShaderMaterial({ vertexShader: common + shadeV, fragmentShader: common + shadeF, side: 2, transparent: true, depthWrite: true, uniforms: { ...shared, leaves: shared.grain, crown: { value: new Vector4() }, leafy: { value: 0 } } });

// A model's pieces with their finishes, and the whole of it as plain lumps for
// the velocity and shadow copies, which need no finishes.
class Kit {
    readonly pieces: { name: string; shape: BufferGeometry }[] = [];
    readonly lumps: BufferGeometry[] = [];
}
function lump(shapes: BufferGeometry[]): BufferGeometry {
    let n = 0;
    for (const s of shapes) n += s.index?.count ?? s.attributes.position?.count ?? 0;
    const points = new Float32Array(n * 3);
    let o = 0;
    for (const s of shapes) {
        const from = s.attributes.position?.array;
        if (!(from instanceof Float32Array)) throw new Error("Expected float points");
        const index = s.index;
        const count = index?.count ?? from.length / 3;
        for (let i = 0; i < count; i++) {
            const k = (index !== null && index !== undefined ? index.getX(i) : i) * 3;
            points[o++] = from[k];
            points[o++] = from[k + 1];
            points[o++] = from[k + 2];
        }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(points, 3));
    g.setAttribute("uv", new Float32BufferAttribute(new Float32Array(n * 2), 2));
    return g;
}
async function open(models: Object3D[]): Promise<Kit> {
    const kit = new Kit();
    const solid: BufferGeometry[] = [];
    const panes: BufferGeometry[] = [];
    for (const model of models) {
        model.traverse((o: Object3D): void => {
            if (!(o instanceof Mesh)) return;
            const shape = settled(o);
            kit.pieces.push({ name: o.name, shape });
            if (o.name === "glass") panes.push(shape);
            else solid.push(shape);
        });
        await task.wait();
    }
    kit.lumps.push(lump(solid));
    if (panes.length > 0) kit.lumps.push(lump(panes));
    await task.wait();
    return kit;
}
// Something that moves as one piece, and remembers where it was last frame.
class Part {
    readonly root = new Object3D();
    readonly old = { value: new Matrix4() };
    constructor(kit: Kit) {
        for (let i = 0; i < kit.lumps.length; i++) this.put(kit.lumps[i], this.mover(i), 5);
        for (const p of kit.pieces) this.put(p.shape, look(p.name), 0);
        this.put(kit.lumps[0], caster, 2);
        scene.add(this.root);
    }
    // The second lump is the glass, which must not take shading meant for what is behind it.
    mover(lump: number): Material {
        return new ShaderMaterial({ vertexShader: motionV, fragmentShader: motionF, side: 2, uniforms: { mark: { value: lump === 1 ? 0.7 : 1 }, oldModel: this.old, nudge: shared.nudge, nowView: { value: viewNow }, oldView: { value: viewOld }, plateDepth } });
    }
    put(shape: BufferGeometry, material: Material, layer: number): void {
        const mesh = new Mesh(shape, material);
        if (material.transparent) mesh.renderOrder = 900;
        mesh.frustumCulled = false;
        mesh.layers.set(layer);
        this.root.add(mesh);
    }
}
const parts: Part[] = [];
// The body, four wheels, then the spare.
export async function buildTruck(): Promise<void> {
    parts.push(new Part(await open([assets.gltf("assets/models/truckbody.glb").scene, assets.gltf("assets/models/trucktrim.glb").scene, assets.gltf("assets/models/truckgear.glb").scene])));
    const wheel = await open([assets.gltf("assets/models/truckwheel.glb").scene]);
    for (let i = 0; i < 5; i++) parts.push(new Part(wheel));
}


// The spare leans on its frame in the bed, face up and back.
const spare = new Matrix4().makeTranslation(-0.24, 1.215, 0.88).multiply(new Matrix4().makeRotationX(0.95));
const pose = new Matrix4();
const spin = new Matrix4();
const steer = new Matrix4();
const side = new Matrix4();
const upright = new Matrix4().makeRotationX(Math.PI / 2);
const at = new Vector3();
const facing = new Quaternion();
function settle(o: Object3D, m: Matrix4): void {
    o.position.copy(at.setFromMatrixPosition(m));
    o.quaternion.copy(facing.setFromRotationMatrix(m));
}
export function remember(): void {
    for (const p of parts) p.old.value.copy(p.root.matrixWorld);
}
export function placeBody(m: Matrix4): void {
    settle(parts[0].root, m);
    placeWheel(4, m, 0, 0, 0, 0, 0);
}
export function placeWheel(i: number, m: Matrix4, x: number, y: number, z: number, turn: number, roll: number): void {
    const w = parts[i + 1].root;
    if (i === 4) pose.multiplyMatrices(m, spare);
    else {
        // The model's axle runs along Y once stood upright; its face points out.
        pose.makeTranslation(x, y, z);
        pose.multiply(steer.makeRotationY(turn));
        pose.multiply(spin.makeRotationX(-roll));
        pose.multiply(side.makeRotationZ(x > 0 ? -Math.PI / 2 : Math.PI / 2));
        pose.premultiply(m);
    }
    settle(w, pose);
}
