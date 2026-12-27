import { DataTexture, DepthTexture, FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, NoColorSpace, RepeatWrapping, Vector2, Vector3, Vector4, WebGLRenderTarget } from "three";
import { assets } from "clay";
import info from "../../assets/land/info.json";

// Tiling noise. Red repeats green at an offset, so one linear lookup reads two
// neighbouring slices of a 3D volume.
const SIZE = 256;
const base = new Uint8Array(SIZE * SIZE);
let seed = 7331;
for (let i = 0; i < base.length; i++) {
    seed = (seed * 16807) % 2147483647;
    base[i] = Math.floor(seed / 8388608);
}
const texels = new Uint8Array(SIZE * SIZE * 4);
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x;
    texels[i * 4] = base[((y + 17) % SIZE) * SIZE + ((x + 37) % SIZE)];
    texels[i * 4 + 1] = base[i];
    texels[i * 4 + 2] = base[(i * 7 + 91) % base.length];
    texels[i * 4 + 3] = 255;
}
const grain = new DataTexture(texels, SIZE, SIZE);
grain.colorSpace = NoColorSpace;
grain.wrapS = RepeatWrapping;
grain.wrapT = RepeatWrapping;
grain.minFilter = LinearFilter;
grain.magFilter = LinearFilter;
grain.needsUpdate = true;

// The same flat noise the shaders call speckle().
export function speckle(x: number, y: number): number {
    const i = Math.floor(x);
    const j = Math.floor(y);
    let f = x - i;
    let g = y - j;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    const a = ((i % SIZE) + SIZE) % SIZE;
    const b = ((j % SIZE) + SIZE) % SIZE;
    const c = (a + 1) % SIZE;
    const d = (b + 1) % SIZE;
    const top = base[b * SIZE + a] * (1 - f) + base[b * SIZE + c] * f;
    const low = base[d * SIZE + a] * (1 - f) + base[d * SIZE + c] * f;
    return (top * (1 - g) + low * g) / 255;
}

export function sheet(width: number, height: number): WebGLRenderTarget {
    const t = new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false });
    t.texture.minFilter = LinearFilter;
    t.texture.magFilter = LinearFilter;
    return t;
}
export const env = sheet(1024, 512);
export const envSoft = sheet(64, 32);
export const SUN_MAP = 4096;
export const WIDE_MAP = 2560;
function sunSheet(size: number): DepthTexture {
    const d = new DepthTexture(size, size, FloatType);
    d.minFilter = NearestFilter;
    d.magFilter = NearestFilter;
    return d;
}
const nearDepth = sunSheet(SUN_MAP);
const wideDepth = sunSheet(WIDE_MAP);
// The truck has a map of its own: the sun grazes its sides, which would stretch
// each texel of the others into a step a hand wide.
export const CLOSE_MAP = 2048;
const closeDepth = sunSheet(CLOSE_MAP);
export const sunCloseTarget = new WebGLRenderTarget(CLOSE_MAP, CLOSE_MAP, { depthTexture: closeDepth });
export const sunNearTarget = new WebGLRenderTarget(SUN_MAP, SUN_MAP, { depthTexture: nearDepth });
export const sunWideTarget = new WebGLRenderTarget(WIDE_MAP, WIDE_MAP, { depthTexture: wideDepth });
const mask = assets.texture("assets/land/mask.png");
mask.colorSpace = NoColorSpace;
mask.flipY = false;
mask.minFilter = LinearFilter;
mask.magFilter = LinearFilter;

const cover = assets.texture("assets/land/cover.png");
cover.colorSpace = NoColorSpace;
cover.flipY = false;
cover.minFilter = LinearMipmapLinearFilter;
cover.magFilter = LinearFilter;

// Mid morning: the sun stands to the right, so everything has a lit side and a
// dark side. tools/land.mjs decides where, and bakes the shadows to match.
const AZ = info.sun * Math.PI / 180;
const UP = info.sunUp * Math.PI / 180;
export const shared = {
    clock: { value: 0 },
    tick: { value: 0 },
    // This frame's shift, a fraction of a pixel, for the temporal pass. Every scene
    // vertex shader adds it itself: the engine ignores edits to projectionMatrix.
    nudge: { value: new Vector2() },
    sunDir: { value: new Vector3(Math.sin(AZ) * Math.cos(UP), Math.sin(UP), -Math.cos(AZ) * Math.cos(UP)) },
    sunLight: { value: new Vector3(1, 1, 1) },
    grain: { value: grain },
    envSoft: { value: envSoft.texture },
    mask: { value: mask },
    cover: { value: cover },
    sunNear: { value: nearDepth },
    sunWide: { value: wideDepth },
    sunClose: { value: closeDepth },
    closeEye: { value: new Vector4(0, 1e6, 0, 1) },
    nearEye: { value: new Vector4(0, 1e6, 0, 1) },
    wideEye: { value: new Vector4(0, 1e6, 0, 1) },
    sunRight: { value: new Vector3(1, 0, 0) },
    sunUp: { value: new Vector3(0, 1, 0) },
    sunReach: { value: new Vector2(200, 700) },
};
export const pixelCone = { value: 0.0008 };
// Wet spots left by the wheels: x, z, age, strength.
const spots: Vector4[] = [];
for (let i = 0; i < 32; i++) spots.push(new Vector4(0, 0, 0, 0));
export const wakes = { value: spots };
