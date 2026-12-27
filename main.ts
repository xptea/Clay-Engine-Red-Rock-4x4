import { time } from "clay";
import { info, prepare, buildLand } from "./src/world/land";
import { shared } from "./src/world/shared";
import { pickGround } from "./src/world/ground";
import { buildPlants, pickPlants, plants, truckAt } from "./src/world/plants";
import { drawSunMaps } from "./src/world/sunmaps";
import { pressGround } from "./src/world/press";
import { aimCamera, camera, cut, govern, lines, shoot } from "./src/film/film";
import { chase, resetChase } from "./src/film/chase";
import { drive, flipped, putOnTrail, seen, truck } from "./src/truck/drive";
import { buildTruck, muddy, remember } from "./src/truck/body";
import { letGo, pilot } from "./src/truck/pilot";
import { hands, readHands } from "./src/truck/hands";
import { clearSpray, spray } from "./src/truck/spray";
import { hud, setStats, setVeil } from "./src/ui/hud";
import { sound, toggleMute } from "./src/sound/sound";

time.maxFrameRate = 60;     // an even beat matters more than a high number
export const game = { auto: false, patches: 0, ready: false, clock: 0, stats: false };
let fresh = true;
let veil = 1.3;            // above 1 the screen stays dark a moment longer
let smooth = 0;            // even frames in a row since the world was ready
let waited = 0;
let leaving = -1;          // where to go once the screen is dark
let over = 0;              // seconds spent on the roof
export function jump(s: number, speed: number): void {
    putOnTrail(s, speed);
    letGo();
    clearSpray();
    resetChase();
    cut();
}
// Skips the opening fade, for tests.
export function unveil(): void {
    veil = 0;
}
async function build(): Promise<void> {
    await buildLand();
    await buildPlants();
    await buildTruck();
    jump(4, 0);
    game.ready = true;
}
void build();

function moveOn(dt: number): void {
    if (leaving >= 0) {
        veil = Math.min(1, veil + dt * 2);
        if (veil < 1) return;
        if (leaving < 5) {
            truck.travelled = 0;
            game.clock = 0;
        }
        jump(leaving, game.auto ? 6 : 0);
        leaving = -1;
        veil = 1.15;
        return;
    }
    // The first frames load the graphics card: stay dark until they come evenly.
    if (smooth < 8 && waited < 6 && veil > 1) return;
    veil = Math.max(0, veil - dt * 1.4);
    over = flipped() && Math.abs(truck.speed) < 2 ? over + dt : 0;
    const lost = Math.max(Math.abs(truck.pos.x), Math.abs(truck.pos.z)) > 980;
    if (hands.reset || over > 2 || lost) leaving = Math.max(5, truck.along);
    else if (truck.along > info.trail - 20 && Math.abs(truck.speed) < 2) leaving = 2;
}
let frames = 0;
let spent = 0;
let worst = 0;
function count(dt: number): void {
    if (hands.stats) {
        game.stats = !game.stats;
        setStats("");
    }
    frames++;
    spent += dt;
    worst = Math.max(worst, dt);
    if (spent < 0.5) return;
    if (game.stats) setStats(Math.round(frames / spent) + " fps · " + lines() + " lines · worst " + (worst * 1000).toFixed(1) + " ms · ground " + game.patches + " · plant groups " + plants.shown + " of " + plants.cells + " · plants " + plants.planted);
    frames = 0;
    spent = 0;
    worst = 0;
}
// The clock the engine reports wobbles more than the screen does, so small
// wobbles are averaged out and nothing is lost over time.
let beat = 1 / 60;
let owed = 0;
function even(dt: number): number {
    if (Math.abs(dt - beat) > 0.007) {
        beat = Math.min(dt, 0.05);
        owed = 0;
        return beat;
    }
    beat += (dt - beat) * 0.12;
    owed += dt - beat;
    const back = owed * 0.1;
    owed -= back;
    return beat + back;
}
export function update(dt: number): void {
    if (!game.ready) return;
    const step = even(dt);
    shared.clock.value += step;
    game.clock += step;
    remember();
    readHands();
    if (hands.busy) game.auto = false;
    if (hands.handBack) {
        game.auto = !game.auto;
        letGo();
    }
    if (hands.mute) toggleMute();
    if (game.auto) pilot(step);
    drive(step);
    chase(step);
    spray(step);
    smooth = dt < 0.05 ? smooth + 1 : smooth < 8 ? 0 : smooth;
    waited += dt;
    moveOn(step);
    if (truck.wet > 0.05) muddy.value = Math.min(1, muddy.value + step * 0.012);
    sound(step, Math.max(0, 1 - veil));
    hud(game.clock);
    setVeil(Math.min(1, veil));
    count(dt);
    govern(dt);
}
export function lateUpdate(dt: number): void {
    if (!game.ready) return;
    if (fresh) prepare();
    fresh = false;
    truckAt.value.set(seen.pos.x, seen.pos.z, seen.pos.y - 0.95, 1);
    aimCamera();
    game.patches = pickGround(camera, lines());
    const h = seen.yaw;
    pickPlants(camera, seen.pos.x + Math.sin(h) * 21, seen.pos.y, seen.pos.z - Math.cos(h) * 21);
    drawSunMaps(seen.pos.x, seen.pos.y, seen.pos.z, Math.sin(h), -Math.cos(h));
    pressGround();
    shoot(dt);
}
