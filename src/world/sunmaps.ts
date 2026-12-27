import { OrthographicCamera, Vector3, Vector4, WebGLRenderTarget } from "three";
import { renderer, scene } from "clay";
import { shared, sunCloseTarget, sunNearTarget, sunWideTarget } from "./shared";

// Three views from the sun: the truck itself every frame, 38 m around the truck every frame, and 140 m of
// valley, redrawn only when the truck has moved on.
const NEAR = 38;
const WIDE = 130;
export const CLOSE = 3.4;
function lamp(layer: number, half: number, reach: number): OrthographicCamera {
    const c = new OrthographicCamera(-half, half, half, -half, 1, reach);
    c.layers.set(layer);
    c.position.copy(shared.sunDir.value);
    c.lookAt(0, 0, 0);
    scene.add(c);
    return c;
}
const near = lamp(2, NEAR, shared.sunReach.value.x);
// Layer 3 holds casters outside the small truck shadow map. The near map
// takes both layers, so no instance has to be copied to a second draw.
near.layers.enable(3);
const close = lamp(2, CLOSE, shared.sunReach.value.x);
const wide = lamp(1, WIDE, shared.sunReach.value.y);
shared.sunRight.value.set(1, 0, 0).applyQuaternion(near.quaternion);
shared.sunUp.value.set(0, 1, 0).applyQuaternion(near.quaternion);
const right = shared.sunRight.value.clone();
const up = shared.sunUp.value.clone();
const middle = new Vector3();
function draw(eye: OrthographicCamera, target: WebGLRenderTarget, half: number, reach: number, out: Vector4): void {
    // Whole texels only, or every shadow edge would crawl.
    const texel = half * 2 / target.width;
    const a = middle.dot(right);
    const b = middle.dot(up);
    middle.addScaledVector(right, Math.round(a / texel) * texel - a).addScaledVector(up, Math.round(b / texel) * texel - b);
    eye.position.copy(middle).addScaledVector(shared.sunDir.value, reach * 0.5);
    eye.updateMatrixWorld();
    out.set(eye.position.x, eye.position.y, eye.position.z, half);
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
}
const last = new Vector3(0, 1e6, 0);
export function drawSunMaps(x: number, y: number, z: number, dx: number, dz: number): void {
    middle.set(x + dx * 21, y, z + dz * 21);
    draw(near, sunNearTarget, NEAR, shared.sunReach.value.x, shared.nearEye.value);
    middle.set(x, y, z);
    draw(close, sunCloseTarget, CLOSE, shared.sunReach.value.x, shared.closeEye.value);
    middle.set(x + dx * 80, y, z + dz * 80);
    if (last.distanceTo(middle) < 14) return;
    last.copy(middle);
    draw(wide, sunWideTarget, WIDE, shared.sunReach.value.y, shared.wideEye.value);
}
