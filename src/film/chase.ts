import { Vector3 } from "three";
import { input } from "clay";
import { probe, spot } from "../world/land";
import { seen, truck } from "../truck/drive";
import { buried } from "../world/plants";
import { camera } from "./film";

// Trails the truck like a camera on a long soft arm.
let yaw = 0;
let away = 6.5;
let high = 0;
let around = 0;
let over = 0;
let idle = 9;
let room = 1;
let easing = 1;      // room, half way there: easing twice leaves no corner in the move
let lift = 0;        // how far the ground pushes the camera up
// Where the player has dragged the view to; the camera glides after it.
let aimAround = 0;
let aimOver = 0;
const base = new Vector3();
const look = new Vector3();
function wrap(a: number): number {
    return Math.atan2(Math.sin(a), Math.cos(a));
}
// Eases x after a target that moved from a to b during dt. This is the exact
// answer for steady motion, so long and short frames leave the same gap. The
// usual one-liner does not, and the truck would shudder in the picture.
function follow(x: number, a: number, b: number, k: number, dt: number): number {
    if (dt <= 0) return x;
    const lag = (b - a) / dt / k;
    return b - lag + (x - a + lag) * Math.exp(-k * dt);
}
const from = new Vector3();
let fromYaw = 0;
export function resetChase(): void {
    yaw = seen.yaw;
    fromYaw = yaw;
    base.copy(seen.pos);
    from.copy(seen.pos);
    high = seen.pos.y;
    around = 0;
    over = 0;
    aimAround = 0;
    aimOver = 0;
    lift = 0;
    place(0);
}
function place(dt: number): void {
    const a = yaw + around;
    // Looking round the truck, the arm draws in and rises rather than sit in a bush.
    const side = Math.min(1, Math.max(0, (Math.abs(wrap(around)) - 0.25) * 3));
    let clear = 1;
    if (side > 0) {
        for (let d = 3; d <= away; d += 0.4) if (buried(base.x - Math.sin(a) * d, base.z + Math.cos(a) * d) > -0.3) {
            clear = Math.max(0.52, (d - 0.4) / away);
            break;
        }
    }
    const aim = 1 - side * (1 - clear);
    easing += (aim - easing) * (dt > 0 ? 1 - Math.exp(-dt * (aim < easing ? 7 : 1.8)) : 1);
    room += (easing - room) * (dt > 0 ? 1 - Math.exp(-dt * 7) : 1);
    const flat = away * room * Math.cos(over);
    const x = base.x - Math.sin(a) * flat;
    const z = base.z + Math.cos(a) * flat;
    let y = high + 1.60 + away * Math.sin(over) + (1 - room) * 1.6;
    probe(x, z);
    const floor = Math.max(spot.height, spot.bank < 0 ? spot.water : -1e9) + 0.75;
    // Over bumps it rises gently; only a bank it would sink into moves it at once.
    const need = Math.max(0, floor - y);
    lift += (need - lift) * (dt > 0 ? 1 - Math.exp(-dt * (need > lift ? 8 : 2.5)) : 1);
    y = Math.max(y + lift, floor - 0.40);
    camera.position.set(x, y, z);
    look.set(base.x + Math.sin(a) * 6, high + 0.02, base.z - Math.cos(a) * 6);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    if (dt < 0) return;
}
// A camera fixed beside the truck, for tests, or standing in the land and
// looking at a point in it (`still`), for the film.
export const close = { on: false, still: false, from: new Vector3(), at: new Vector3() };
function beside(): void {
    if (close.still) {
        camera.position.copy(close.from);
        camera.up.set(0, 1, 0);
        camera.lookAt(close.at);
        return;
    }
    camera.position.copy(close.from).applyQuaternion(seen.turn).add(seen.pos);
    camera.position.y -= 0.95;
    look.copy(close.at).applyQuaternion(seen.turn).add(seen.pos);
    look.y -= 0.95;
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
}
export function chase(dt: number): void {
    const pad = input.gamepads.length > 0 ? input.gamepads[0] : undefined;
    let dx = 0;
    let dy = 0;
    const drag = input.pointer.isDown(0) || input.pointer.isDown(2);
    // Held, or the view would stop dead at the edge of the window.
    if (drag && !input.pointer.locked) input.pointer.lock();
    if (!drag && input.pointer.locked) input.pointer.unlock();
    if (drag) {
        dx = input.pointer.movementX * 0.004;
        dy = input.pointer.movementY * 0.003;
    }
    if (pad !== undefined && Math.hypot(pad.axes[2], pad.axes[3]) > 0.15) {
        dx += pad.axes[2] * 2.4 * dt;
        dy += pad.axes[3] * 1.4 * dt;
    }
    idle = dx !== 0 || dy !== 0 ? 0 : idle + dt;
    aimAround += dx;
    aimOver = Math.max(-0.12, Math.min(0.9, aimOver + dy));
    // Left alone, the view drifts back behind the truck.
    if (idle > 1.6 && Math.abs(truck.speed) > 1) {
        // It sets off slowly rather than snapping back, the short way round.
        const k = 1 - Math.exp(-dt * 1.8 * Math.min(1, (idle - 1.6) * 0.8));
        const spare = aimAround - wrap(aimAround);
        aimAround -= spare;
        around -= spare;
        aimAround -= aimAround * k;
        aimOver -= aimOver * k;
    }
    const glide = 1 - Math.exp(-dt * 15);
    around += (aimAround - around) * glide;
    over += (aimOver - over) * glide;
    const now = fromYaw + wrap(seen.yaw - fromYaw);
    // Reversing swings the view round far more gently.
    yaw = follow(fromYaw + wrap(yaw - fromYaw), fromYaw, now, truck.speed < -0.5 ? 0.5 : 1.7, dt);
    fromYaw = now;
    base.x = follow(base.x, from.x, seen.pos.x, 9, dt);
    base.z = follow(base.z, from.z, seen.pos.z, 9, dt);
    high = follow(high, from.y, seen.pos.y, 3.2, dt);
    from.copy(seen.pos);
    const far = 6.5 + Math.min(1.2, Math.max(0, Math.abs(truck.speed) - 8) * 0.12);
    away += (far - away) * (1 - Math.exp(-dt * 1.5));
    place(dt);
    if (close.on) beside();
}
