import { DepthTexture, FloatType, HalfFloatType, LinearFilter, Matrix4, NearestFilter, NoToneMapping, PerspectiveCamera, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget } from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { renderer, scene } from "clay";
import { env, pixelCone, shared } from "../world/shared";
import fullV from "../shaders/full.vert.glsl";
import common from "../shaders/common.glsl";
import viewLib from "../shaders/view.glsl";
import occludeF from "../shaders/occlude.frag.glsl";
import airF from "../shaders/air.frag.glsl";
import steadyF from "../shaders/steady.frag.glsl";
import smearF from "../shaders/smear.frag.glsl";
import haloF from "../shaders/halo.frag.glsl";
import printF from "../shaders/print.frag.glsl";
import { lastFrame } from "./last";

const NEAR = 0.3;
const FAR = 20000;
const MAX_LINES = 1440;
const MIN_LINES = 720;
const MAX_SCREEN = 2160;
let most = MAX_LINES;
export function force(lines: number): void {
    most = lines;
}
export const camera = new PerspectiveCamera(49, 16 / 9, NEAR, FAR);
scene.add(camera);
renderer.camera = camera;
renderer.toneMapping = NoToneMapping;
renderer.pixelRatio = window.devicePixelRatio;

function target(depthTexture?: DepthTexture): WebGLRenderTarget {
    const t = depthTexture === undefined
        ? new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false })
        : new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthTexture });
    t.texture.minFilter = LinearFilter;
    t.texture.magFilter = LinearFilter;
    return t;
}
const depth = new DepthTexture(16, 16, FloatType);
depth.minFilter = NearestFilter;
depth.magFilter = NearestFilter;
export const plateDepth = { value: depth };
const plate = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthTexture: depth, samples: 4 });
plate.texture.minFilter = LinearFilter;
plate.texture.magFilter = LinearFilter;
const occlusion = target();
const motionDepth = new DepthTexture(16, 16, FloatType);
const motion = target(motionDepth);
motion.texture.minFilter = NearestFilter;
motion.texture.magFilter = NearestFilter;
// Normally the creek reads the last frame's colour and depth before the air pass
// writes this frame. On a scale change, resize a spare target instead so the
// old image survives until the renderer has finished sampling it.
const airy = [target(), target()];
let airFrame = airy[0];
const currentAir = { value: airy[0].texture };
const steady = [target(), target()];
const smeared = target();
const drawn = [plate, occlusion, motion];
const shown = [steady[0], steady[1], smeared];
const LEVELS = 7;
const downs: WebGLRenderTarget[] = [];
const ups: WebGLRenderTarget[] = [];
for (let i = 0; i < LEVELS; i++) {
    downs.push(target());
    ups.push(target());
}

// Spray is laid over the finished picture, on the screen's grid.
export const view = {
    eye: { value: new Vector3() }, eyeRight: { value: new Vector3(1, 0, 0) }, eyeUp: { value: new Vector3(0, 1, 0) }, eyeForward: { value: new Vector3(0, 0, -1) },
    lens: { value: new Vector2(1, 1) }, nudge: shared.nudge, clip: { value: new Vector2(NEAR, FAR) }, texel: { value: new Vector2(1, 1) },
};
// The scene may be drawn at fewer lines than the screen has. Everything after the
// temporal pass works on the screen's own grid.
export const grid = { value: new Vector2(1, 1) };
const oldClock = { value: 0 };
const old = { oldEye: lastFrame.oldEye, oldRight: lastFrame.oldRight, oldUp: lastFrame.oldUp, oldForward: lastFrame.oldForward, oldLens: lastFrame.oldLens };
export const print = {
    exposure: { value: 0.66 }, bloom: { value: 0.05 }, shadowTint: { value: new Vector3(1.0, 1.0, 0.97) }, lightTint: { value: new Vector3(1.02, 0.985, 0.90) },
    look: { value: new Vector3(0.0, 0.96, 0.12) }, fade: { value: 1 }, sharpen: { value: 0.22 },
};
// Blue and dust per metre, and how high the dust reaches.
export const air = { haze: { value: new Vector3(0.000045, 0.000085, 400) } };
export const contact = { value: new Vector4(0.035, 14, 0.03, 0.35) };
const motionMap = { value: motion.texture };
const occludePass = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: common + viewLib + occludeF, depthTest: false, depthWrite: false, uniforms: { ...shared, ...view, plateDepth, contact } }));
const airPass = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: common + viewLib + airF, depthTest: false, depthWrite: false, uniforms: { ...shared, ...view, ...air, plateDepth, plate: { value: plate.texture }, occlusion: { value: occlusion.texture }, motion: motionMap, env: { value: env.texture } } }));
const past = { value: steady[1].texture };
const fresh = { value: 1 };
const steadyPass = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: common + viewLib + steadyF, depthTest: false, depthWrite: false, uniforms: { ...shared, ...view, ...old, grid, oldClock, raw: { value: plate.texture }, plateDepth, plate: currentAir, motion: motionMap, past, fresh } }));
const settled = { value: steady[0].texture };
const sharp = { value: steady[0].texture };
const shutter = { value: 0.5 };
// How long the shutter stays open, as a share of a 30 fps film frame.
export const blur = { value: 0.075 };
const smearPass = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: common + viewLib + smearF, depthTest: false, depthWrite: false, uniforms: { ...shared, ...view, ...old, texel: grid, plateDepth, motion: motionMap, plate: sharp, shutter } }));
const haloIn = { value: smeared.texture };
const haloUnder = { value: smeared.texture };
const haloGrid = { value: new Vector2() };
const haloMode = { value: 0 };
const haloPass = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: haloF, depthTest: false, depthWrite: false, uniforms: { plate: haloIn, under: haloUnder, grid: haloGrid, mode: haloMode } }));
const printPass = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: common + viewLib + printF, depthTest: false, depthWrite: false, uniforms: { ...shared, ...view, texel: grid, ...print, plate: { value: smeared.texture }, halo: { value: ups[0].texture } } }));

let width = 0;
let height = 0;
let screenWidth = 0;
let screenHeight = 0;
function fit(): void {
    const tall = window.innerHeight * renderer.pixelRatio;
    fitScreen(renderer.pixelRatio * Math.min(1, MAX_SCREEN / tall));
    const ratio = renderer.pixelRatio * Math.min(1, most / tall);
    const w = Math.max(16, Math.round(window.innerWidth * ratio));
    const h = Math.max(16, Math.round(window.innerHeight * ratio));
    if (w === width && h === height) return;
    width = w;
    height = h;
    for (const t of drawn) t.setSize(w, h);
    view.texel.value.set(1 / w, 1 / h);
}
function fitScreen(ratio: number): void {
    const w = Math.max(16, Math.round(window.innerWidth * ratio));
    const h = Math.max(16, Math.round(window.innerHeight * ratio));
    if (w === screenWidth && h === screenHeight) return;
    screenWidth = w;
    screenHeight = h;
    for (const t of shown) t.setSize(w, h);
    let a = w;
    let b = h;
    for (let i = 0; i < LEVELS; i++) {
        a = Math.max(2, Math.round(a / 2));
        b = Math.max(2, Math.round(b / 2));
        downs[i].setSize(a, b);
        ups[i].setSize(a, b);
    }
    grid.value.set(1 / w, 1 / h);
    fresh.value = 1;
}
// Trades sharpness for smoothness: a machine that cannot hold about 55 frames a
// second draws fewer lines, and the temporal pass rebuilds the rest. After a
// smooth spell it tries the next step up. Each time that fails it waits twice as
// long before trying again, so a short hiccup never costs sharpness for good and
// a slow machine does not hunt.
let slow = -8;    // the first seconds are loading, not driving
let calm = 0;
let patience = 8;
let raised = 99;
let pace = 1 / 60;
export function govern(dt: number): void {
    if (dt > 0.2) return;
    pace += (dt - pace) * 0.04;
    raised += dt;
    calm = pace < 1 / 57 ? calm + dt : 0;
    const goal = Math.min(MAX_LINES, window.innerHeight * renderer.pixelRatio);
    if (calm > patience && most < goal) {
        most = Math.min(MAX_LINES, Math.ceil(most / 0.86));
        calm = 0;
        raised = 0;
        slow = -1;
        return;
    }
    slow = slow < 0 ? Math.min(0, slow + dt) : pace > 1 / 54 ? slow + dt : 0;
    if (slow < 1.5 || most <= MIN_LINES) return;
    if (raised < 12) patience = Math.min(240, patience * 2);
    most = Math.max(MIN_LINES, Math.round(Math.min(most, height) * 0.86));
    slow = -1;
    calm = 0;
}
export function lines(): number {
    return height > 0 ? height : 1080;
}

function halton(i: number, base: number): number {
    let f = 1;
    let r = 0;
    while (i > 0) {
        f /= base;
        r += f * (i % base);
        i = Math.floor(i / base);
    }
    return r;
}
function pass(quad: FullScreenQuad, to: WebGLRenderTarget | null): void {
    renderer.setRenderTarget(to);
    quad.render(renderer);
}

let turn = 0;
// The camera without its sub-pixel nudge, this frame and last.
export const viewNow = new Matrix4();
export const viewOld = new Matrix4();
export function cut(): void {
    fresh.value = 1;
}
export function aimCamera(): void {
    fit();
    camera.aspect = screenWidth / screenHeight;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    pixelCone.value = 2 * Math.tan(camera.fov * Math.PI / 360) / height;
}

// Layers: 0 the world, 1 and 2 sun-map casters, 5 the truck again for its
// velocity, 7 spray, laid over the finished picture.
export function shoot(dt: number): void {
    // Water reflects the frame before. Straight after a cut there is none, and
    // the creek would flash pale, so that one frame is drawn twice.
    if (fresh.value > 0.5) draw(dt);
    draw(dt);
}
function draw(dt: number): void {
    const tall = Math.tan(camera.fov * Math.PI / 360);
    turn = (turn + 1) % 1024;
    shared.tick.value = turn;
    const spot = (turn % 16) + 1;
    lastFrame.oldNudge.value.copy(view.nudge.value);
    lastFrame.reflectionReady.value = 1 - fresh.value;
    view.nudge.value.set((halton(spot, 2) - 0.5) * 2 / width, (halton(spot, 3) - 0.5) * 2 / height);
    viewOld.copy(viewNow);
    viewNow.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (fresh.value > 0.5) viewOld.copy(viewNow);
    old.oldEye.value.copy(view.eye.value);
    old.oldRight.value.copy(view.eyeRight.value);
    old.oldUp.value.copy(view.eyeUp.value);
    old.oldForward.value.copy(view.eyeForward.value);
    old.oldLens.value.copy(view.lens.value);
    view.lens.value.set(tall * camera.aspect, tall);
    view.eye.value.copy(camera.position);
    view.eyeRight.value.set(1, 0, 0).applyQuaternion(camera.quaternion);
    view.eyeUp.value.set(0, 1, 0).applyQuaternion(camera.quaternion);
    view.eyeForward.value.set(0, 0, -1).applyQuaternion(camera.quaternion);
    if (fresh.value > 0.5) {
        old.oldEye.value.copy(view.eye.value);
        old.oldRight.value.copy(view.eyeRight.value);
        old.oldUp.value.copy(view.eyeUp.value);
        old.oldForward.value.copy(view.eyeForward.value);
        old.oldLens.value.copy(view.lens.value);
    }
    if (fresh.value > 0.5) oldClock.value = shared.clock.value;
    camera.layers.set(0);
    renderer.setRenderTarget(plate);
    renderer.render(scene, camera);
    camera.layers.set(5);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(motion);
    renderer.render(scene, camera);
    pass(occludePass, occlusion);
    if (airFrame.width !== width || airFrame.height !== height) {
        airFrame = airFrame === airy[0] ? airy[1] : airy[0];
        if (airFrame.width !== width || airFrame.height !== height) airFrame.setSize(width, height);
    }
    pass(airPass, airFrame);
    currentAir.value = airFrame.texture;
    lastFrame.past.value = airFrame.texture;
    const result = steady[turn % 2];
    past.value = steady[(turn + 1) % 2].texture;
    pass(steadyPass, result);
    settled.value = result.texture;
    fresh.value = 0;
    oldClock.value = shared.clock.value;
    sharp.value = result.texture;
    // Half a frame of a 30 fps film, whatever the real frame rate is.
    shutter.value = Math.min(1, blur.value * (1 / 30) / Math.max(1 / 240, dt));
    pass(smearPass, smeared);
    camera.layers.set(7);
    renderer.autoClear = false;
    renderer.setRenderTarget(smeared);
    renderer.render(scene, camera);
    renderer.autoClear = true;
    haloMode.value = 0;
    haloIn.value = smeared.texture;
    let gx = 1 / screenWidth;
    let gy = 1 / screenHeight;
    for (let i = 0; i < LEVELS; i++) {
        haloGrid.value.set(gx, gy);
        pass(haloPass, downs[i]);
        haloIn.value = downs[i].texture;
        gx = 1 / downs[i].width;
        gy = 1 / downs[i].height;
    }
    haloMode.value = 1;
    for (let i = LEVELS - 2; i >= 0; i--) {
        const small = i === LEVELS - 2 ? downs[i + 1] : ups[i + 1];
        haloIn.value = small.texture;
        haloUnder.value = downs[i].texture;
        haloGrid.value.set(1 / small.width, 1 / small.height);
        pass(haloPass, ups[i]);
    }
    pass(printPass, null);
    camera.layers.set(0);
}
