// Tiling vehicle wear masks. One repeat covers 2.4 metres of bodywork.
// Red: clay droplets, green: brush scratches and chips, blue: water tracks.
import { writeFileSync } from "node:fs";
import { encode } from "./png.mjs";

const size = 2048;
const pixels = new Uint8Array(size * size * 4);
for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
let seed = 9261;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const between = (a, b) => a + (b - a) * random();
const wrap = n => n & (size - 1);
function dab(channel, x, y, radius, value) {
    const reach = radius + 0.5;
    for (let j = Math.ceil(y - reach); j <= y + reach; j++) {
        for (let i = Math.ceil(x - reach); i <= x + reach; i++) {
            const coverage = Math.min(1, reach - Math.hypot(i - x, j - y));
            const k = (wrap(j) * size + wrap(i)) * 4 + channel;
            pixels[k] = Math.max(pixels[k], Math.round(255 * coverage * value));
        }
    }
}

// Small satellites travel farther than the mass of each splash.
for (let i = 0; i < 1650; i++) {
    const x = random() * size, y = random() * size;
    const r = 1.2 + 12 * random() ** 3;
    const richness = between(0.48, 1);
    const a = between(-1.4, -0.22);
    for (let k = 0; k < 32; k++) {
        const travel = r * (random() ** 3 * 17 - 0.55);
        const spread = travel * between(-0.32, 0.32) + r * between(-0.75, 0.75);
        const dx = Math.cos(a) * travel - Math.sin(a) * spread;
        const dy = Math.sin(a) * travel + Math.cos(a) * spread;
        dab(0, x + dx, y + dy, 0.46 + r * between(0.15, 0.71) / (1 + Math.abs(travel) * 0.2), richness);
    }
}
for (let i = 0; i < 55000; i++) {
    dab(0, random() * size, random() * size, between(0.36, 1.65), between(0.4, 1));
}

// Bundles of twigs leave intermittent, nearly parallel scoring.
for (let i = 0; i < 95; i++) {
    const x = random() * size, y = random() * size;
    const slope = between(-0.22, 0.22);
    const curve = between(-0.06, 0.06);
    const length = between(40, 570);
    for (let j = 0; j < 4; j++) {
        const radius = between(0.35, 1.55);
        const start = between(0, length * 0.4);
        const level = between(0.34, 0.98);
        const offset = between(-24, 24);
        let wander = 0;
        for (let k = start; k < length; k++) {
            const t = (k - start) / (length - start);
            wander += between(-0.13, 0.13);
            const v = y + offset + slope * k + length * curve * t * t + wander;
            const pressure = Math.sin(t * Math.PI) * (0.73 + 0.27 * Math.cos(t * 21 + offset));
            dab(1, x + k, v, radius * pressure, level * Math.sqrt(pressure));
        }
    }
}
for (let i = 0; i < 10000; i++) {
    const x = random() * size, y = random() * size;
    const r = 0.55 + 2.3 * random() ** 5;
    for (let j = 0; j < 4; j++) dab(1, x + r * between(-1.8, 1.8), y + r * random(), r * random(), between(0.45, 1));
}

for (let i = 0; i < 1550; i++) {
    let x = random() * size;
    const y = random() * size;
    const length = between(15, 420);
    const radius = between(0.6, 4.5);
    const flow = between(0.25, 0.95);
    for (let k = 0; k < length; k++) {
        x += between(-0.2, 0.2);
        const t = k / length;
        dab(2, x, y + k, radius * (1.2 - t * 0.75), flow * (1 - t * 0.72));
    }
    dab(2, x, y + length, radius, flow * 0.65);
}
writeFileSync(new URL("../assets/scans/truck-wear.png", import.meta.url), encode(size, size, 4, pixels, 6));
