// Original Sound recordings, edited offline by tools/sound.mjs.
import { Audio, AudioListener } from "three";
import { assets, audio } from "clay";
import type { AudioBuffer } from "clay";
import { camera } from "../film/film";
import { creekNear, splash } from "../truck/spray";
import { contact, truck, wants, wheels } from "../truck/drive";

const group = "trail";
const ear = new AudioListener();
camera.add(ear);
audio.volume = 0.42;
audio.setGroupVolume(group, 0);

function loop(clip: AudioBuffer): Audio {
    const voice = new Audio(ear);
    voice.group = group;
    return voice.setBuffer(clip).setLoop(true).setVolume(0).play();
}
function motor(clip: AudioBuffer) {
    const voice = loop(clip);
    const filter = ear.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.65;
    voice.setFilter(filter);
    return { voice, filter };
}
const engine = [
    motor(assets.audio("assets/audio/trail/idle.wav")),
    motor(assets.audio("assets/audio/trail/crawl.wav")),
    motor(assets.audio("assets/audio/trail/pull.wav")),
    motor(assets.audio("assets/audio/trail/rev.wav")),
];
const reverse = loop(assets.audio("assets/audio/trail/reverse.wav"));
const tyres = loop(assets.audio("assets/audio/trail/gravel.wav"));
const skid = loop(assets.audio("assets/audio/trail/slide.wav"));
const metal = loop(assets.audio("assets/audio/trail/scrape.wav"));
const churn = loop(assets.audio("assets/audio/trail/spray.wav"));
const wind = loop(assets.audio("assets/audio/trail/air.wav"));
const creek = loop(assets.audio("assets/audio/trail/brook.wav"));
const canyon = loop(assets.audio("assets/audio/trail/canyon.wav"));
const up = assets.audio("assets/audio/trail/shift-up.wav");
const down = assets.audio("assets/audio/trail/shift-down.wav");
const ratchet = assets.audio("assets/audio/trail/ratchet.wav");
const release = assets.audio("assets/audio/trail/release.wav");
const thumps = [
    assets.audio("assets/audio/trail/bump-1.wav"),
    assets.audio("assets/audio/trail/bump-2.wav"),
    assets.audio("assets/audio/trail/bump-3.wav"),
];
const landing = assets.audio("assets/audio/trail/landing.wav");
const crash = assets.audio("assets/audio/trail/impact.wav");
const splashes = [assets.audio("assets/audio/trail/splash-1.wav"), assets.audio("assets/audio/trail/splash-2.wav")];
const wrens = [assets.audio("assets/audio/trail/wren-1.wav"), assets.audio("assets/audio/trail/wren-2.wav")];

let muted = false;
export function toggleMute(): void {
    muted = !muted;
}
function play(clip: AudioBuffer, volume: number, pitch: number): void {
    if (!muted) audio.playOneShot(clip, volume, undefined, pitch, group);
}
function unit(x: number): number {
    return Math.max(0, Math.min(1, x));
}
function toward(from: number, to: number, k: number, dt: number): number {
    return from + (to - from) * (1 - Math.exp(-dt * k));
}

let gear = 1;
let handbrake = false;
let shift = 0;
let load = 0;
// Match the firing rates of the four recordings. Keep each crossfade
// short enough that the two notes don't beat against one another for long.
const base = [795, 1500, 1890, 2710];
function powertrain(dt: number, v: number): void {
    shift = Math.max(0, shift - dt);
    if (truck.gear !== gear) {
        if (shift <= 0) play(truck.gear > gear ? up : down, 0.32, 0.94 + 0.1 * Math.random());
        shift = 0.18;
        gear = truck.gear;
    }
    if (wants.hold !== handbrake) {
        handbrake = wants.hold;
        play(handbrake ? ratchet : release, 0.32, 1.15);
    }
    load = toward(load, Math.abs(truck.throttle), 10, dt);
    const rpm = truck.rpm;
    const high = unit((rpm - 740) / 4400);
    const band = unit((rpm - 930) / 390) + unit((rpm - 1540) / 330) + unit((rpm - 2060) / 540);
    const loud = (0.32 + 0.43 * load + 0.23 * high) * (1 - shift * 1.7);
    for (let i = 0; i < engine.length; i++) {
        const track = engine[i];
        const weight = Math.cos(Math.min(1, Math.abs(band - i)) * Math.PI / 2);
        track.voice.setVolume(loud * weight);
        if (weight < 0.001) continue;
        track.voice.setPlaybackRate(rpm / base[i]);
        track.filter.frequency.value = 1100 + 3300 * high + 4200 * load;
    }
    reverse.setVolume(gear === 0 ? unit(v / 4) * 0.11 : 0);
    reverse.setPlaybackRate(0.55 + 0.75 * unit(v / 5.5));
}

let water = 0;
let near = 0;
let rolling = 0;
let sliding = 0;
let scraping = 0;
let submerged = false;
let lastSplash = 0;
let sprayDelay = 0;
function terrain(dt: number, v: number): void {
    let ground = 0;
    let slip = 0;
    for (const wheel of wheels) {
        if (wheel.load <= 0) continue;
        ground += 0.25;
        slip += 0.25 * unit(wheel.slip);
    }
    // Suppress the rolling sound over jumps and while parked on a slope.
    const pace = unit((v - 0.16) / 8);
    const bank = creekNear();
    const damp = unit(1 - bank / 3);
    near = toward(near, unit(1 - bank / 24), 2, dt);
    rolling = toward(rolling, ground * Math.sqrt(pace), 15, dt);
    sliding = toward(sliding, unit(2 * slip + ground * (wants.hold ? 0.8 : 0.25 * truck.brake)) * unit(v / 3), 12, dt);
    scraping = toward(scraping, unit(contact.scrape / 5), 18, dt);
    water = toward(water, splash.power, splash.power > water ? 17 : 4, dt);

    const dry = 1 - unit(water * 1.6);
    tyres.setVolume(0.35 * rolling * dry * (1 - 0.4 * damp));
    tyres.setPlaybackRate(0.63 + 0.87 * unit(v / 17) - 0.12 * damp);
    skid.setVolume(0.44 * sliding * dry);
    skid.setPlaybackRate(0.8 + 0.45 * pace);
    metal.setVolume(0.52 * scraping);
    metal.setPlaybackRate(0.7 + 0.65 * unit(v / 13));
    // Blend a slower wet tread into the gravel before the tyres submerge.
    churn.setVolume(0.63 * water + 0.13 * damp * rolling * dry);
    churn.setPlaybackRate(0.61 + 0.25 * pace + 0.34 * water);
    wind.setVolume(0.29 * unit(v / 19) * unit(v / 14));
    creek.setVolume(0.23 * near);
    canyon.setVolume(0.16 - 0.055 * pace);

    sprayDelay -= dt;
    if (truck.wet < 0.025) submerged = false;
    if (!submerged && truck.wet > 0.07) {
        submerged = true;
        if (v > 1.6 && sprayDelay <= 0) {
            play(splashes[lastSplash], 0.24 + 0.44 * pace, 0.82 + 0.28 * pace);
            lastSplash = 1 - lastSplash;
            sprayDelay = 0.9;
        }
    }
}

let hitDelay = 0;
let bumpDelay = 0;
let thump = 0;
function impacts(dt: number): void {
    hitDelay -= dt;
    bumpDelay -= dt;
    const force = Math.max(truck.hit, unit((contact.slam - 1.6) / 5));
    if (force > 0.1 && hitDelay <= 0) {
        play(force > 0.37 ? crash : landing, 0.31 + 0.58 * force, 1.12 - 0.2 * force);
        hitDelay = 0.56;
        bumpDelay = 0.45;
    } else if (bumpDelay <= 0 && contact.compression > 1.85) {
        const strength = unit((contact.compression - 1.85) / 1.65);
        thump = (thump + (Math.random() < 0.5 ? 1 : 2)) % 3;
        play(strength > 0.86 ? landing : thumps[thump], 0.12 + 0.36 * strength, 0.88 + Math.random() * 0.21);
        bumpDelay = 0.28 + 0.16 * strength;
    }
}

let bird = 8;
let call = 0;
export function sound(dt: number, fade: number): void {
    audio.setGroupVolume(group, muted ? 0 : fade);
    const v = Math.abs(truck.speed);
    powertrain(dt, v);
    terrain(dt, v);
    impacts(dt);
    bird -= dt;
    if (bird <= 0) {
        play(wrens[call], 0.105 + 0.04 * Math.random(), 0.93 + 0.11 * Math.random());
        call = 1 - call;
        bird = 22 + 21 * Math.random();
    }
}
