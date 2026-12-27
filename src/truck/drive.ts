import { Matrix4, Quaternion, Vector3 } from "three";
import { level, probe, spot, trail, TRAIL } from "../world/land";
import { solids } from "../world/plants";
import { speckle } from "../world/shared";
import { placeBody, placeWheel } from "./body";

// A rigid body on four sprung wheels. Units are metres, kilograms, seconds;
// the truck's nose points along -Z and the ground is at its own y = 0.
const MASS = 2650;
const RADIUS = 0.43;
const MIDDLE = 0.95;                  // height of the centre of mass
const SPREAD = new Vector3(1.75, 2.05, 0.85);   // radii of gyration about x, y, z
const FRONT = -1.29;
const REAR = 1.25;
const TRACK = 0.78;
export const ride = { spring: 42000, squash: 5000, rebound: 9000, smooth: 7 };
const DROOP = 0.16;
const BUMP = 0.19;
const GRAVITY = 9.81;
export const GEARS = [7.5, 13.5, 23, 33, 45];

class Wheel {
    travel = 0;       // metres above the resting height
    old = 0;
    roll = 0;
    spin = 0;         // radians a second
    load = 0;
    wet = 0;          // metres of water around it
    wasTravel = 0;    // one physics step ago
    wasRoll = 0;
    slip = 0;
    sink = 0;         // how far it has pressed into the ground
    dig = 0;          // and how much deeper it has spun itself
    // How far a gripping tyre has been dragged along and across since it stopped.
    along = 0;
    across = 0;
    readonly at = new Vector3();
    constructor(readonly x: number, readonly z: number) {}
}
export const wheels = [new Wheel(-TRACK, FRONT), new Wheel(TRACK, FRONT), new Wheel(-TRACK, REAR), new Wheel(TRACK, REAR)];
// Peak contacts across the physics steps since the last audio update.
export const contact = { scrape: 0, slam: 0, compression: 0 };
export const truck = {
    pos: new Vector3(), vel: new Vector3(), turn: new Quaternion(), spin: new Vector3(),
    speed: 0, steer: 0, throttle: 0, brake: 0, gear: 1, rpm: 750, bump: 0, wet: 0, along: 0, travelled: 0, hit: 0,
};
// Where the truck is drawn: between the last two physics steps, by exactly the
// time that has passed. Without this it hops whenever frames are uneven.
export const seen = { pos: new Vector3(), turn: new Quaternion(), yaw: 0, steer: 0 };
const was = { pos: new Vector3(), turn: new Quaternion(), steer: 0 };
function keep(): void {
    was.pos.copy(truck.pos);
    was.turn.copy(truck.turn);
    was.steer = truck.steer;
    for (const w of wheels) {
        w.wasTravel = w.travel;
        w.wasRoll = w.roll;
    }
}
export const wants = { throttle: 0, brake: 0, steer: 0, hold: false };

const matrix = new Matrix4();
const place = new Vector3();
const right = new Vector3();
const up = new Vector3();
const back = new Vector3();
const force = new Vector3();
const torque = new Vector3();
const arm = new Vector3();
const push = new Vector3();
const pace = new Vector3();
const slope = new Vector3();
const ahead = new Vector3();
const across = new Vector3();
const inverse = new Quaternion();
const nudge = new Quaternion();
const cross = new Vector3();

function shove(at: Vector3, f: Vector3): void {
    force.add(f);
    torque.add(cross.crossVectors(at, f));
}
// Height of an axle resting on the ground: a round tyre rolls over ruts smaller
// than itself instead of dropping into them.
function perch(x: number, z: number, dx: number, dz: number): number {
    let best = probe(x, z) + RADIUS;
    for (const o of [-0.26, -0.13, 0.13, 0.26]) best = Math.max(best, probe(x + dx * o, z + dz * o) + Math.sqrt(RADIUS * RADIUS - o * o));
    return best;
}
// How far a loaded tyre presses in: little on dry sand, a hand's breadth by the creek.
function give(x: number, z: number): number {
    const moist = Math.min(1, Math.max(0, (0.95 - spot.height + spot.water) / 0.75));
    const patch = Math.min(1, Math.max(0, (speckle(x * 0.052, z * 0.052) - 0.45) / 0.27));
    return 0.016 + 0.046 * moist + 0.020 * patch;
}
export function putOnTrail(s: number, speed: number): void {
    const k = Math.min(TRAIL - 2, Math.max(0, Math.round(s))) * 3;
    const yaw = trail[k + 2];
    truck.turn.setFromAxisAngle(new Vector3(0, 1, 0), -yaw);
    let y = -1e9;
    const c = Math.cos(yaw);
    const n = Math.sin(yaw);
    for (const w of wheels) y = Math.max(y, probe(trail[k] + w.x * c - w.z * n, trail[k + 1] + w.x * n + w.z * c));
    truck.pos.set(trail[k], y + MIDDLE + 0.02, trail[k + 1]);
    truck.vel.set(Math.sin(yaw) * speed, 0, -Math.cos(yaw) * speed);
    truck.spin.set(0, 0, 0);
    truck.along = k / 3;
    truck.steer = 0;
    for (const w of wheels) {
        w.travel = 0;
        w.old = 0;
        w.spin = speed / RADIUS;
    }
    for (let i = 0; i < 90; i++) step(1 / 120, true);
    truck.vel.set(Math.sin(yaw) * speed, 0, -Math.cos(yaw) * speed);
    keep();
    spare = 0;
    show(1);
}
function step(dt: number, settle: boolean): void {
    matrix.makeRotationFromQuaternion(truck.turn);
    matrix.extractBasis(right, up, back);
    force.set(0, -MASS * GRAVITY, 0);
    torque.set(0, 0, 0);
    const forward = -truck.vel.dot(back);
    truck.speed = forward;
    const quick = Math.abs(forward);
    // Steering is slower and shallower with speed.
    const reach = 0.60 / (1 + quick * quick * 0.010);
    const aim = Math.max(-1, Math.min(1, wants.steer)) * reach;
    // Unwinding is quicker than winding on.
    const quickness = (aim * truck.steer < 0 || Math.abs(aim) < Math.abs(truck.steer) ? 3.6 : 2.1) * dt;
    truck.steer += Math.max(-quickness, Math.min(quickness, aim - truck.steer));
    truck.throttle += (wants.throttle - truck.throttle) * Math.min(1, dt * 7);
    truck.brake += (wants.brake - truck.brake) * Math.min(1, dt * 12);
    const top = truck.throttle < 0 ? 5.5 : 21;
    const pull = settle ? 0 : truck.throttle * 13800 * Math.max(0, 1 - Math.pow(quick / top, 2)) * (1 - 0.35 * Math.min(1, quick / 14));
    let wet = 0;
    let bump = 0;
    for (const w of wheels) {
        arm.copy(right).multiplyScalar(w.x).addScaledVector(back, w.z);
        place.copy(truck.pos).add(arm).addScaledVector(up, RADIUS - MIDDLE);
        const dx = -back.x;
        const dz = -back.z;
        const top_ = perch(place.x, place.z, dx, dz);
        w.dig = settle ? 0 : Math.max(0, Math.min(0.05, w.dig + (Math.min(1, w.slip) * Math.abs(truck.throttle) * 0.12 - quick * w.dig * 1.2) * dt));
        w.sink = give(place.x, place.z) + w.dig;
        const axle = top_ - w.sink;
        const high = spot.water - (axle - RADIUS);
        w.wet = spot.bank < 0.6 ? Math.max(0, high) : 0;
        const travel = Math.max(-DROOP, Math.min(BUMP, (axle - place.y) / Math.max(0.5, up.y)));
        const touching = travel > -DROOP;
        const over = (axle - place.y) / Math.max(0.5, up.y) - BUMP;
        const rate = Math.max(-3.5, Math.min(3.5, (travel - w.old) / dt));
        w.old = travel;
        w.travel = travel;
        w.at.copy(place).addScaledVector(up, travel);
        if (!touching) {
            w.load = 0;
            w.spin += (pull * RADIUS / 40 - w.spin * 0.6) * dt;
            continue;
        }
        const e = 0.25;
        const hx = probe(place.x + e, place.z) - probe(place.x - e, place.z);
        const hz = probe(place.x, place.z + e) - probe(place.x, place.z - e);
        slope.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
        let load = MASS * GRAVITY / 4 + ride.spring * travel + rate * (rate > 0 ? ride.squash : ride.rebound);
        if (over > 0) load += 260000 * over;
        load = Math.max(0, Math.min(60000, load));
        w.load = load;
        bump = Math.max(bump, Math.abs(rate));
        if (!settle && load > 0) contact.compression = Math.max(contact.compression, rate);
        shove(arm, push.copy(up).multiplyScalar(load));
        // Tyre: grip across, drive and brakes along, sharing one friction budget.
        const lock = w.z < 0 ? truck.steer : 0;
        ahead.copy(back).multiplyScalar(-Math.cos(lock)).addScaledVector(right, Math.sin(lock));
        ahead.addScaledVector(slope, -ahead.dot(slope)).normalize();
        across.crossVectors(ahead, slope);
        arm.addScaledVector(up, travel - MIDDLE);
        pace.crossVectors(truck.spin, arm).add(truck.vel);
        const va = pace.dot(ahead);
        const vs = pace.dot(across);
        const mu = w.wet > 0.05 ? 0.66 : 0.84;
        const most = mu * load;
        const share = MASS / 4;
        const parked = quick < 0.6 && !settle;
        w.across = parked ? w.across + vs * dt : 0;
        let fs = -vs * share * 9 - w.across * 90000;
        let fa = pull / 4;
        // Brakes, engine drag and rolling resistance all stop at rest.
        const hold = settle ? 0 : truck.brake * 5200 + (Math.abs(truck.throttle) < 0.05 ? (quick < 0.5 ? 3200 : 420) : 0) + (wants.hold ? 6500 : 0) + 170 + w.wet * 900 * Math.min(1, quick * 0.3) + w.wet * quick * 170;
        w.along = parked && Math.abs(truck.throttle) < 0.05 ? w.along + va * dt : 0;
        fa += Math.max(-hold, Math.min(hold, -va * share * 14 - w.along * 90000));
        const all = Math.hypot(fa, fs);
        w.slip = Math.max(0, all / Math.max(1, most) - 1);
        if (all > most) {
            fa *= most / all;
            fs *= most / all;
            w.along *= 0.9;
            w.across *= 0.9;
        }
        w.spin = va / RADIUS + Math.min(6, w.slip * 5) * Math.sign(pull);
        shove(arm, push.copy(ahead).multiplyScalar(fa).addScaledVector(across, fs));
        wet = Math.max(wet, w.wet);
    }
    // The hull drags through deeper water, and air slows it a little.
    force.addScaledVector(truck.vel, -(6 + 26 * wet) * truck.vel.length() * 0.4);
    // Body corners that touch the ground scrape along it.
    for (const cx of [-0.85, 0.85]) for (const cz of [-2.1, 2.2]) for (const cy of [0.42, 1.95]) {
        arm.copy(right).multiplyScalar(cx).addScaledVector(up, cy - MIDDLE).addScaledVector(back, cz);
        place.copy(truck.pos).add(arm);
        const deep = probe(place.x, place.z) - place.y;
        if (deep <= 0) continue;
        pace.crossVectors(truck.spin, arm).add(truck.vel);
        const f = Math.min(90000, Math.max(0, deep * 160000 - pace.y * 7000));
        if (!settle && f > 0) {
            contact.scrape = Math.max(contact.scrape, Math.hypot(pace.x, pace.z) * Math.min(1, f / 9000));
            contact.slam = Math.max(contact.slam, -pace.y);
        }
        push.set(0, f, 0).addScaledVector(pace, -Math.min(3000, f * 0.5 / Math.max(0.3, pace.length())));
        shove(arm, push);
    }
    // Trunks and boulders are upright posts the hull's outline cannot enter.
    solids(truck.pos.x, truck.pos.z, (x: number, z: number, r: number): void => {
        const px = x - truck.pos.x;
        const pz = z - truck.pos.z;
        const a = px * right.x + pz * right.z;
        const b = px * back.x + pz * back.z;
        const ca = Math.max(-0.88, Math.min(0.88, a));
        const cb = Math.max(-2.15, Math.min(2.3, b));
        let da = a - ca;
        let db = b - cb;
        let d = Math.hypot(da, db);
        let deep = r - d;
        if (deep <= 0) return;
        if (d < 1e-4) {
            // Already inside the outline: leave by the nearest side.
            const sideways = 0.88 - Math.abs(a);
            const endways = b < 0 ? b + 2.15 : 2.3 - b;
            da = sideways < endways ? Math.sign(a) : 0;
            db = sideways < endways ? 0 : Math.sign(b);
            d = 1;
            deep = r + Math.min(sideways, endways);
        }
        push.copy(right).multiplyScalar(-da / d).addScaledVector(back, -db / d);
        push.y = 0;
        arm.copy(right).multiplyScalar(ca).addScaledVector(back, cb);
        arm.y -= 0.2;
        pace.crossVectors(truck.spin, arm).add(truck.vel);
        const closing = pace.dot(push);
        const f = Math.min(1200000, deep * 300000 + Math.max(0, -closing) * MASS * 26);
        if (closing < -1.2) truck.hit = Math.max(truck.hit, Math.min(1, -closing / 7));
        shove(arm, push.multiplyScalar(f));
    });
    // Ruts would otherwise hold the wheels straight: help the truck towards the
    // turn its front wheels point at, never past what the tyres could grip.
    const planted = Math.min(1, (wheels[0].load + wheels[1].load) / (MASS * GRAVITY * 0.35));
    if (!settle && quick > 0.5) {
        const limit = 7.5 / Math.max(2, quick);
        const goal = Math.max(-limit, Math.min(limit, forward * Math.tan(truck.steer) / (REAR - FRONT)));
        const gain = Math.max(-3.5, Math.min(3.5, (-goal - truck.spin.dot(up)) * 4.5)) * planted;
        torque.addScaledVector(up, gain * MASS * SPREAD.y * SPREAD.y);
    }
    truck.wet = wet;
    truck.bump = bump;
    truck.vel.addScaledVector(force, dt / MASS);
    // Turn in the body's own axes, where its inertia is simple.
    inverse.copy(truck.turn).invert();
    torque.applyQuaternion(inverse);
    truck.spin.applyQuaternion(inverse);
    truck.spin.x += torque.x / (MASS * SPREAD.x * SPREAD.x) * dt;
    truck.spin.y += torque.y / (MASS * SPREAD.y * SPREAD.y) * dt;
    truck.spin.z += torque.z / (MASS * SPREAD.z * SPREAD.z) * dt;
    // The body's own weight on long springs resists rocking and swaying, not steering.
    truck.spin.x *= Math.exp(-ride.smooth * dt);
    truck.spin.z *= Math.exp(-ride.smooth * dt);
    truck.spin.applyQuaternion(truck.turn).multiplyScalar(1 - 0.35 * dt);
    if (settle) {
        truck.vel.x = 0;
        truck.vel.z = 0;
        truck.spin.y = 0;
    }
    truck.pos.addScaledVector(truck.vel, dt);
    const s = truck.spin;
    nudge.set(s.x * dt / 2, s.y * dt / 2, s.z * dt / 2, 0).multiply(truck.turn);
    truck.turn.set(truck.turn.x + nudge.x, truck.turn.y + nudge.y, truck.turn.z + nudge.z, truck.turn.w + nudge.w).normalize();
    for (const w of wheels) w.roll += w.spin * dt;
}
let spare = 0;
let shifting = 0;
export function drive(dt: number): void {
    truck.hit = 0;
    contact.scrape = 0;
    contact.slam = 0;
    contact.compression = 0;
    const x = truck.pos.x;
    const z = truck.pos.z;
    spare = Math.min(0.1, spare + dt);
    while (spare >= 1 / 120) {
        keep();
        step(1 / 120, false);
        spare -= 1 / 120;
    }
    truck.travelled += Math.hypot(truck.pos.x - x, truck.pos.z - z);
    // Follow the trail's own mileage.
    let best = 1e9;
    let at = truck.along;
    const from = Math.max(0, Math.floor(truck.along) - 25);
    for (let k = from; k < Math.min(TRAIL, from + 60); k++) {
        const d = Math.hypot(trail[k * 3] - truck.pos.x, trail[k * 3 + 1] - truck.pos.z);
        if (d < best) {
            best = d;
            at = k;
        }
    }
    truck.along = at;
    // Gearbox, for the dial and the engine note.
    const v = Math.abs(truck.speed);
    shifting = Math.max(0, shifting - dt);
    const g = truck.gear;
    const work = Math.abs(truck.throttle);
    if (truck.throttle < -0.05 || truck.speed < -0.4) truck.gear = 0;
    else if (g === 0) truck.gear = 1;
    else if (shifting <= 0) {
        if (g < 5 && v > GEARS[g - 1] * (0.38 + 0.38 * work)) {
            truck.gear = g + 1;
            shifting = 0.8;
        } else if (g > 1 && v < GEARS[g - 2] * (0.20 + 0.28 * work)) {
            truck.gear = g - 1;
            shifting = 0.6;
        }
    }
    const tops = truck.gear === 0 ? 7.5 : GEARS[truck.gear - 1];
    const target = Math.min(5200, Math.max(740 + work * 420, 4700 * v / tops + work * 160 + 500 * Math.min(1, wheels[2].slip)));
    truck.rpm += (target - truck.rpm) * (1 - Math.exp(-dt * 6));
    show(spare * 120);
}
export const frame = new Matrix4();
const one = new Vector3(1, 1, 1);
const lift = new Matrix4().makeTranslation(0, -MIDDLE, 0);
function show(t: number): void {
    // A test may have moved the truck by hand since the last step.
    if (was.pos.distanceTo(truck.pos) > 1) keep();
    seen.pos.lerpVectors(was.pos, truck.pos, t);
    seen.turn.slerpQuaternions(was.turn, truck.turn, t);
    seen.steer = was.steer + (truck.steer - was.steer) * t;
    back.set(0, 0, 1).applyQuaternion(seen.turn);
    seen.yaw = Math.atan2(-back.x, back.z);
    frame.compose(seen.pos, seen.turn, one).multiply(lift);
    placeBody(frame);
    for (let i = 0; i < 4; i++) {
        const w = wheels[i];
        placeWheel(i, frame, w.x, RADIUS + w.wasTravel + (w.travel - w.wasTravel) * t, w.z, w.z < 0 ? -seen.steer : 0, w.wasRoll + (w.roll - w.wasRoll) * t);
    }
}
// Compass heading, radians clockwise from north.
export function heading(): number {
    back.set(0, 0, 1).applyQuaternion(truck.turn);
    return Math.atan2(-back.x, back.z);
}
export function flipped(): boolean {
    return up.set(0, 1, 0).applyQuaternion(truck.turn).y < 0.25;
}
export function waterAt(z: number): number {
    return level(z);
}
