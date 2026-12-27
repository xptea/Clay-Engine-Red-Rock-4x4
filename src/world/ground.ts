import { InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, PerspectiveCamera, PlaneGeometry, RepeatWrapping, ShaderMaterial, Sphere, SRGBColorSpace, Texture, Vector2, Vector3 } from "three";
import { assets, scene } from "clay";
import { pixelCone, shared, wakes } from "./shared";
import { press, pressMiddle } from "./pressed";
import { fieldUniforms, HALF, relief, reliefLow, span } from "./land";
import { lastFrame } from "../film/last";
import common from "../shaders/common.glsl";
import fieldLib from "../shaders/field.glsl";
import groundV from "../shaders/ground.vert.glsl";
import groundF from "../shaders/ground.frag.glsl";

export function scan(texture: Texture, tone: boolean): Texture {
    texture.colorSpace = tone ? SRGBColorSpace : NoColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.anisotropy = 8;
    return texture;
}
export const scans = {
    dirtColor: { value: scan(assets.texture("assets/scans/scree-color.png"), true) }, dirtRelief: { value: scan(assets.texture("assets/scans/scree-relief.png"), false) },
    cliffColor: { value: scan(assets.texture("assets/scans/cliff-color.png"), true) }, cliffRelief: { value: scan(assets.texture("assets/scans/cliff-relief.png"), false) },
};

// A quadtree of identical patches, finer towards the camera.
const MOST = 2600;
const patch = new PlaneGeometry(1, 1, 66, 66);
patch.rotateX(-Math.PI / 2);
const material = new ShaderMaterial({ vertexShader: common + fieldLib + groundV, fragmentShader: common + fieldLib + groundF, uniforms: { ...shared, ...fieldUniforms, ...scans, ...lastFrame, wakes, press, pressMiddle, pixelCone, relief: { value: relief.texture }, reliefLow: { value: reliefLow.texture } } });
const mesh = new InstancedMesh(patch, material, MOST);
mesh.name = "ground";
mesh.count = 0;
mesh.frustumCulled = false;
mesh.boundingSphere = new Sphere(new Vector3(), 1e6);
scene.add(mesh);

const planes = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const flat = new Float32Array(15);
const eye = new Vector3();
const forward = new Vector3();
const right = new Vector3();
const up = new Vector3();
export function aim(camera: PerspectiveCamera, margin: number): void {
    eye.copy(camera.position);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const tall = Math.tan(camera.fov * Math.PI / 360) * margin;
    const wide = tall * camera.aspect;
    planes[0].copy(forward).multiplyScalar(wide).add(right).normalize();
    planes[1].copy(forward).multiplyScalar(wide).sub(right).normalize();
    planes[2].copy(forward).multiplyScalar(tall).add(up).normalize();
    planes[3].copy(forward).multiplyScalar(tall).sub(up).normalize();
    planes[4].copy(forward);
    for (let i = 0; i < 5; i++) {
        flat[i * 3] = planes[i].x;
        flat[i * 3 + 1] = planes[i].y;
        flat[i * 3 + 2] = planes[i].z;
    }
}
export function seen(x: number, y: number, z: number, radius: number): boolean {
    const dx = x - eye.x;
    const dy = y - eye.y;
    const dz = z - eye.z;
    for (let i = 0; i < 5; i++) {
        const o = i * 3;
        if (flat[o] * dx + flat[o + 1] * dy + flat[o + 2] * dz < -radius) return false;
    }
    return true;
}
// Whether a ball lies wholly inside the view.
export function clear(x: number, y: number, z: number, radius: number): boolean {
    return seen(x, y, z, -radius);
}
const matrix = new Matrix4();
const range = new Vector2();
// Height range of a square of land and its quarters, worked out on first visit.
class Square {
    readonly mid: number;
    readonly tall: number;
    readonly round: number;
    readonly quarters: Square[] = [];
    constructor(readonly x: number, readonly z: number, readonly half: number) {
        span(x, z, half, range);
        this.mid = (range.x + range.y) / 2;
        this.tall = (range.y - range.x) / 2;
        this.round = Math.hypot(half * 1.42, this.tall);
    }
    split(): void {
        const q = this.half / 2;
        this.quarters.push(new Square(this.x - q, this.z - q, q), new Square(this.x + q, this.z - q, q), new Square(this.x - q, this.z + q, q), new Square(this.x + q, this.z + q, q));
    }
}
let whole: Square | undefined;
const patches: Square[] = [];
let previousDetail = 0;
let count = 0;
let detail = 1;
function visit(s: Square): void {
    const half = s.half;
    if (!seen(s.x, s.mid, s.z, s.round)) return;
    const dx = Math.max(0, Math.abs(eye.x - s.x) - half);
    const dz = Math.max(0, Math.abs(eye.z - s.z) - half);
    const dy = Math.max(0, Math.abs(eye.y - s.mid) - s.tall);
    const inNear = Math.max(Math.abs(s.x) - half, Math.abs(s.z) - half) < HALF;
    if (half * 2 > (inNear ? 3.1 : 760) && 4 * half * half > (dx * dx + dy * dy + dz * dz) * detail * detail && count < MOST - 8) {
        if (s.quarters.length === 0) s.split();
        for (const q of s.quarters) visit(q);
        return;
    }
    if (count >= MOST) return;
    // A stable patch has exactly the same matrix until the lens or resolution changes.
    const slot = count++;
    if (slot === patches.length) patches.push(s);
    else if (patches[slot] === s) return;
    else patches[slot] = s;
    // Height is unused by the patch, so it carries the split distance.
    matrix.makeScale(half * 2, detail, half * 2);
    matrix.setPosition(s.x, 0, s.z);
    mesh.setMatrixAt(slot, matrix);
}
export function pickGround(camera: PerspectiveCamera, lines: number): number {
    aim(camera, 1.1);
    detail = 64 * 6 * 2 * Math.tan(camera.fov * Math.PI / 360) / lines;
    if (previousDetail !== detail) patches.length = 0;
    count = 0;
    if (whole === undefined) whole = new Square(0, 0, 6144);
    visit(whole);
    previousDetail = detail;
    if (mesh.count !== count) mesh.count = count;
    return count;
}
