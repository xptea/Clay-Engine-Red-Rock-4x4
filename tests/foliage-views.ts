// Same four views for comparing placement, shadows and fast turns while driving.
import { audio } from "clay";
import type { Page } from "clay/test";
import { game, jump, unveil } from "../main";
audio.muted = true;
export default async function run(page: Page): Promise<void> {
    while (!game.ready) await page.step(1);
    unveil();
    game.auto = true;
    const sheet = page.sheet({ columns: 2 });
    for (const metres of [20, 175, 950, 1570]) {
        jump(metres, 6);
        await page.step(35);
        sheet.add(await page.capture(), { caption: metres + " m" });
        await page.mouse.move(100, 175);
        await page.mouse.down();
        for (let i = 0; i < 14; i++) {
            await page.mouse.move(100 + (i + 1) * 22, 175);
            await page.step(1);
        }
        sheet.add(await page.capture(), { caption: "Turn at " + metres + " m" });
        await page.mouse.up();
    }
    await sheet.save({ path: "foliage.png" });
}
