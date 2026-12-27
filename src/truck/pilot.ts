import { spot, probe, trail, TRAIL } from "../world/land";
import { heading, truck, wants } from "./drive";

// Follows the trail the way a careful driver would.
let hold = 0;
export function pilot(dt: number): void {
    const s = truck.along;
    const reach = 4.2 + 0.55 * Math.max(0, truck.speed);
    const k = Math.min(TRAIL - 2, Math.floor(s + reach));
    const f = Math.min(1, s + reach - Math.floor(s + reach));
    const tx = trail[k * 3] + (trail[k * 3 + 3] - trail[k * 3]) * f - truck.pos.x;
    const tz = trail[k * 3 + 1] + (trail[k * 3 + 4] - trail[k * 3 + 1]) * f - truck.pos.z;
    let off = Math.atan2(tx, -tz) - heading();
    off = Math.atan2(Math.sin(off), Math.cos(off));
    const lock = Math.atan(2 * 2.54 * Math.sin(off) / Math.hypot(tx, tz));
    const most = 0.60 / (1 + truck.speed * truck.speed * 0.010);
    wants.steer = Math.max(-1, Math.min(1, lock / most * 1.15));
    // Ease off for water and bends that are coming up.
    let bend = 0;
    let wet = false;
    for (let a = 2; a < 16; a += 2) {
        const q = Math.min(TRAIL - 5, Math.floor(s + a)) * 3;
        const d = trail[q + 14] - trail[q + 2];
        bend = Math.max(bend, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / 4);
        if (a < 7) {
            probe(trail[q], trail[q + 1]);
            if (spot.bank < 0 && spot.water > spot.height + 0.04) wet = true;
        }
    }
    let speed = Math.min(wet ? 5.4 : 7.5, Math.sqrt(2.6 / Math.max(0.02, bend)));
    if (s > TRAIL - 30) speed = Math.max(0, (TRAIL - 6 - s) * 0.3);
    const gap = speed - truck.speed;
    hold += (Math.max(-1, Math.min(1, gap)) * 0.35 - hold * 0.02) * dt;
    hold = Math.max(0, Math.min(0.5, hold));
    wants.throttle = Math.max(0, Math.min(0.8, hold + gap * 0.34));
    wants.brake = gap < -0.8 ? Math.min(0.6, (-gap - 0.8) * 0.3) : 0;
    wants.hold = false;
}
export function letGo(): void {
    hold = 0.15;
}
