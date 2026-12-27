import { HalfFloatType, LinearFilter, RepeatWrapping, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget } from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { renderer } from "clay";
import { shared } from "./shared";
import { press, pressMiddle } from "./pressed";
import { truck, wheels } from "../truck/drive";
import fullV from "../shaders/full.vert.glsl";
import common from "../shaders/common.glsl";
import pressF from "../shaders/press.frag.glsl";

// Tracks the tyres press into the ground: 51 m of land around the truck, 2.5 cm a
// texel. The sheet stays put on the land and wraps, so moving on only wipes the
// strip that comes into range.
const SIZE = 2048;
const CELL = 0.025;
function sheet(): WebGLRenderTarget {
    const t = new WebGLRenderTarget(SIZE, SIZE, { type: HalfFloatType, depthBuffer: false });
    t.texture.wrapS = RepeatWrapping;
    t.texture.wrapT = RepeatWrapping;
    t.texture.minFilter = LinearFilter;
    t.texture.magFilter = LinearFilter;
    return t;
}
const sheets = [sheet(), sheet()];
let turn = 0;
const strokes: Vector4[] = [];
const marks: Vector4[] = [];
const ways: Vector4[] = [];
const last: Vector2[] = [];
for (let i = 0; i < 4; i++) {
    strokes.push(new Vector4());
    marks.push(new Vector4());
    ways.push(new Vector4());
    last.push(new Vector2(1e6, 1e6));
}
const before = { value: sheets[0].texture };
const middle = { value: new Vector2(1e6, 1e6) };
const oldMiddle = { value: new Vector2(-1e6, -1e6) };
const pass = new FullScreenQuad(new ShaderMaterial({ vertexShader: fullV, fragmentShader: common + pressF, depthTest: false, depthWrite: false, uniforms: { ...shared, before, middle, oldMiddle, strokes: { value: strokes }, marks: { value: marks }, ways: { value: ways } } }));
const up = new Vector3();
const ahead = new Vector3();
const side = new Vector3();
export function pressGround(): void {
    up.set(0, 1, 0).applyQuaternion(truck.turn);
    side.set(1, 0, 0).applyQuaternion(truck.turn);
    ahead.set(0, 0, -1).applyQuaternion(truck.turn);
    let moved = false;
    for (let i = 0; i < 4; i++) {
        const w = wheels[i];
        const x = w.at.x - up.x * 0.43;
        const z = w.at.z - up.z * 0.43;
        const from = last[i];
        const run = Math.hypot(x - from.x, z - from.y);
        const down = w.load > 0;
        // After a jump the stroke starts afresh.
        if (run > 1.5) from.set(x, z);
        if (run > 0.004) moved = true;
        const lock = w.z < 0 ? truck.steer : 0;
        const a = ahead.x * Math.cos(lock) + side.x * Math.sin(lock);
        const b = ahead.z * Math.cos(lock) + side.z * Math.sin(lock);
        const long = Math.max(1e-4, Math.hypot(a, b));
        strokes[i].set(from.x, from.y, x, z);
        marks[i].set(w.sink, 0, (w.roll * 0.43) % 85, down ? 1 : 0);
        ways[i].set(a / long, b / long, 0, 0);
    }
    if (!moved) return;
    for (let i = 0; i < 4; i++) last[i].set(strokes[i].z, strokes[i].w);
    oldMiddle.value.copy(middle.value);
    middle.value.set(Math.round(truck.pos.x / CELL), Math.round(truck.pos.z / CELL));
    before.value = sheets[turn].texture;
    turn = 1 - turn;
    renderer.setRenderTarget(sheets[turn]);
    pass.render(renderer);
    renderer.setRenderTarget(null);
    press.value = sheets[turn].texture;
    pressMiddle.value.copy(middle.value).multiplyScalar(CELL);
}
