// clay test tests/cover.ts --size 2560x1440
// The lettering is visible only to the capture camera. All scenery is live.
import { audio } from "clay";
import type { Page } from "clay/test";
import { game, jump, unveil } from "../main";
import { camera, cut, force } from "../src/film/film";
import { close } from "../src/film/chase";

audio.muted = true;

function lettering(): string {
    const shapes = new Map<string, string>();
    shapes.set("R", "M0 0H63L80 17V52L65 67L83 112H53L39 72H27V112H0Z M27 23V49H48L53 44V28L48 23Z");
    shapes.set("E", "M0 0H72V24H27V44H65V67H27V88H72V112H0Z");
    shapes.set("D", "M0 0H60L81 21V91L60 112H0Z M27 24V88H47L54 81V31L47 24Z");
    shapes.set("O", "M20 0H62L82 20V92L62 112H20L0 92V20Z M34 24L27 31V81L34 88H48L55 81V31L48 24Z");
    shapes.set("C", "M20 0H61L80 19V42H53V31L46 24H34L27 31V81L34 88H46L53 81V70H80V93L61 112H20L0 92V20Z");
    shapes.set("K", "M0 0H27V43L51 0H83L50 53L84 112H51L27 68V112H0Z");
    shapes.set("4", "M0 63L35 0H66L27 65H49V43H75V65H86V88H75V112H48V88H0Z");
    shapes.set("x", "M0 32H30L41 53L53 32H82L57 71L83 112H53L41 89L29 112H0L25 71Z");
    const positions = [0, 91, 172, 285, 376, 467, 556, 673, 765, 854];
    let edge = "";
    let fill = "";
    let i = 0;
    for (const c of "REDROCK4x4") {
        const ink = i < 7 ? "#fff2d4" : "#ffac36";
        const path = '<path transform="translate(' + positions[i] + ' 0)" fill-rule="evenodd" d="' + shapes.get(c)! + '" ';
        edge += path + 'fill="#211710" stroke="#211710" stroke-width="12" stroke-linejoin="round"/>';
        fill += path + 'fill="' + ink + '"/>';
        i++;
    }
    return '<svg width="100%" height="100%" viewBox="0 0 1280 720"><g transform="translate(150 62) scale(1.065) skewX(-11)"><g transform="translate(3 6)">' + edge + '</g>' + edge + fill + '</g></svg>';
}

export default async function shoot(page: Page): Promise<void> {
    while (!game.ready) await page.step(1);
    force(2160);
    document.getElementById("stats")!.parentElement!.style.opacity = "0";
    game.auto = true;
    jump(184, 7);
    unveil();
    await page.step(23);
    close.on = true;
    close.from.set(3.95, 1.02, -5.22);
    close.at.set(-0.25, 1.56, 0);
    camera.fov = 30;
    cut();
    const title = document.createElement("div");
    title.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;";
    title.innerHTML = lettering();
    document.body.appendChild(title);
    await page.step(23);
    await page.screenshot({ path: "red-rock-4x4.png" });
}
