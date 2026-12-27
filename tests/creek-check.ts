// Target the first crossing and force the same scale changes as the governor.
import { audio } from "clay";
import type { Page } from "clay/test";
import { game, jump, unveil } from "../main";
import { force, lines } from "../src/film/film";
import { truck } from "../src/truck/drive";
audio.muted = true;
export default async function check(page: Page): Promise<void> {
    while (!game.ready) await page.step(1);
    jump(138, 7);
    unveil();
    game.auto = true;
    await page.step(102);
    await page.screenshot({ path: "distance.png" });
    await page.step(60);
    await page.screenshot({ path: "approach.png" });
    await page.step(40);
    await page.screenshot({ path: "entry.png" });
    await page.step(126);
    const light: number[] = [];
    for (let i = 0; i < 26; i++) {
        if (i === 5) force(929);
        if (i === 15) force(1080);
        await page.step(1);
        if (lines() !== (i >= 5 && i < 15 ? 929 : 1080)) throw new Error("Expected a 1080p output and two changes in scene resolution");
        const frame = await page.capture();
        let sum = 0;
        let count = 0;
        for (let y = 675; y < 1010; y += 9) for (let x = 430; x < 1490; x += 9) {
            if (x > 700 && x < 1220 && y < 920) continue;
            const c = frame.pixel(x, y);
            const v = 0.21*c[0] + 0.72*c[1] + 0.07*c[2];
            sum += v;
            count++;
        }
        light.push(sum / count);
        console.log("WATER", i, truck.along, lines(), light[i].toFixed(2));
        if (i >= 4 && i <= 6 || i >= 14 && i <= 16) await page.screenshot({ path: "scale" + i + ".png" });
    }
    for (const i of [5, 15]) {
        const peak = light[i] - (light[i - 1] + light[i + 1]) * 0.5;
        console.log("Water brightness change", i, peak.toFixed(3));
        if (Math.abs(peak) > 4) throw new Error("Creek brightness jumped during a render scale change");
    }
}
