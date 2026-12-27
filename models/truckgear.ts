import { Group, Object3D, Vector3 } from "three";
import * as s from "clay/modeling";
import { add, flush, FRONT, REAR, TAIL, v2, block, across, pipe, ringOf } from "./truckkit";

// What it carries: rally lamps, cabin, running gear and the load in the bed.
function lamps(): void {
    // A low hoop over the screen with four round lamps on it.
    add("rack", pipe("lampbar", 42, 60, [[-575, 270, 1742], [-540, 296, 1880], [540, 296, 1880], [575, 270, 1742]]));
    for (const x of [-1, 1]) add("rack", block("lampfoot", 60, 90, 16, x * 576, 262, 1732, 6));
    for (const x of [-345, -115, 115, 345]) {
        const can = s.revolve("can", s.poly([v2(0, -78), v2(48, -72), v2(82, -34), v2(90, 0), v2(90, 14), v2(82, 14), v2(82, 2), v2(0, 2)], 6));
        add("dark", s.at(can, { x, y: 336, z: 1884, rx: -90 }));
        add("chrome", s.at(s.tube("lamprim", 184, 164, 10), { x, y: 356, z: 1884, rx: 90 }));
        add("lamp", s.at(s.dome("rally", 166, 14), { x, y: 340, z: 1884, rx: -90 }));
        add("dark", block("lampstem", 26, 26, 60, x, 300, 1800, 4));
    }
    // Whip aerial on the right rear corner of the cab.
    add("trim", s.at(s.cylinder("aerialfoot", 40, 40), { x: 520, y: -300, z: 1744 }), s.wire("aerial", new s.Path([new Vector3(520, -300, 1780), new Vector3(525, -330, 2060), new Vector3(535, -400, 2380)]), { diameters: [[0, 11], [1, 4]] }));
}

function seat(x: number): void {
    add("cabin", s.at(s.fillet(s.box("cushion", 500, 500, 150), 50), { x, y: 40, z: 830, rx: 5 }), s.at(s.fillet(s.box("squab", 480, 130, 580), 48), { x, y: -205, z: 910, rx: 12 }), s.at(s.fillet(s.box("rest", 260, 90, 160), 38), { x, y: -330, z: 1490, rx: 8 }));
    for (const k of [-1, 1]) add("cabin", s.at(s.fillet(s.box("bolster", 80, 150, 480), 34), { x: x + k * 225, y: -165, z: 930, rx: 12 }), s.at(s.fillet(s.box("thigh", 76, 480, 90), 32), { x: x + k * 225, y: 40, z: 910, rx: 5 }));
    // Pleats, belt and frame.
    for (let i = 0; i < 6; i++) add("dark", s.at(s.box("pleat", 320, 4, 5), { x, y: -148 - i * 15, z: 1010 + i * 66, rx: 12 }));
    add("dark", block("runner", 420, 460, 120, x, 30, 710), pipe("belt", 16, 20, [[x > 0 ? 610 : -610, -330, 1500], [x + (x > 0 ? 120 : -120), -170, 1400], [x + (x > 0 ? -190 : 190), -90, 990]]));
}
function inside(): void {
    add("dark", block("floor", 1360, 1080, 24, 0, 165, 690));
    seat(-365);
    seat(365);
    const dash = s.at(s.extrude("dash", s.poly([v2(505, 960), v2(470, 1080), v2(450, 1190), v2(500, 1232), v2(600, 1244), v2(700, 1232), v2(700, 960)], 22), 1360), { x: -680, rx: 90, rz: 90 });
    add("cabin", dash);
    add("dark", s.at(s.fillet(s.box("binnacle", 380, 150, 90), 30), { x: -365, y: 520, z: 1196 }), block("console", 230, 560, 190, 0, 220, 710, 30), block("screenpad", 280, 26, 170, 0, 462, 1090, 10));
    add("dark", s.at(s.torus("steering", 370, 30), { x: -365, y: 330, z: 1130, rx: 64 }), pipe("column", 46, 1, [[-365, 345, 1136], [-365, 520, 1060]]), s.at(s.box("spoke", 340, 34, 14), { x: -365, y: 338, z: 1136, rx: 64 }), s.at(s.box("spoke2", 34, 180, 14), { x: -365, y: 304, z: 1056, rx: 64 }), pipe("lever", 20, 20, [[0, 260, 890], [-10, 230, 1090]]), s.at(s.sphere("knob", 54), { x: -10, y: 228, z: 1080 }));
    // A roll hoop behind the seats.
    add("rack", pipe("hoop", 46, 90, [[-610, -345, 720], [-560, -345, 1722], [560, -345, 1722], [610, -345, 720]]), across("hoopbar", 36, 1170, 0, -345, 1240));
    add("dark", s.at(s.fillet(s.box("inner", 210, 20, 64), 9), { x: 0, y: 385, z: 1610, rx: 14 }));
}

function below(): void {
    for (const x of [-1, 1]) {
        add("dark", block("chassis", 80, 3950, 110, x * 430, 0, 540));
        for (const y of [FRONT, REAR]) {
            // Coils, long-travel dampers with side cans, and trailing arms.
            add("saffron", s.at(s.wire("coil", s.helix(116, 50, 300), { diameter: 18 }), { x: x * 560, y, z: 478 }));
            add("dark", s.at(s.cylinder("coilseat", 150, 16), { x: x * 560, y, z: 466 }), s.at(s.cylinder("coilcup", 150, 16), { x: x * 560, y, z: 776 }));
            add("dark", s.at(s.cylinder("damper", 54, 380), { x: x * 470, y: y + 170, z: 420, rx: 12 }));
            add("dark", pipe("arm", 56, 1, [[x * 540, y, 400], [x * 440, y + (y > 0 ? -820 : 820), 540]]), s.at(s.cylinder("brake", 320, 30), { x: x * 632 - 15, y, z: 430, ry: 90 }));
        }
    }
    add("dark", across("axlefront", 92, 1290, 0, FRONT, 430), across("axlerear", 100, 1290, 0, REAR, 430), s.at(s.sphere("difffront", 280), { x: 170, y: FRONT, z: 290 }), s.at(s.sphere("diffrear", 300), { y: REAR, z: 280 }), s.at(s.box("guard", 300, 340, 8), { x: 170, y: FRONT, z: 292 }), pipe("shaft", 62, 1, [[40, -1120, 450], [40, 60, 560]]), pipe("shaftfront", 50, 1, [[170, 1160, 450], [140, 460, 540]]), block("gearbox", 320, 860, 200, 20, 420, 470, 40), block("tank", 700, 420, 180, 0, -1760, 560, 40), pipe("tierod", 36, 1, [[-600, FRONT - 150, 420], [600, FRONT - 150, 420]]));
    // The exhaust leaves ahead of the right rear wheel.
    add("steel", pipe("exhaust", 58, 90, [[300, 700, 500], [330, -300, 500], [560, -560, 490], [800, -620, 490]]), s.at(s.fillet(s.cylinder("silencer", 170, 560), 24), { x: 325, y: 150, z: 500, rx: 90 }));
}

function can(x: number, y: number, finish: string): void {
    const z = 800;
    const body = s.fillet(s.box("can", 170, 350, 400), 36);
    add(finish, s.at(body, { x, y, z }));
    // Pressed cross on both faces, three handles, and a spout.
    for (const k of [-1, 1]) for (const a of [-1, 1]) add(finish, s.at(s.fillet(s.box("press", 12, 380, 30), 5), { x: x + k * 85, y, z: z + 185, rx: a * 47 }));
    for (const k of [-46, 0, 46]) add(finish, pipe("grab", 20, 22, [[x + k, y - 95, z + 390], [x + k, y - 80, z + 452], [x + k, y + 60, z + 452], [x + k, y + 75, z + 390]]));
    add("steel", s.at(s.cylinder("spout", 62, 40), { x, y: y + 130, z: z + 388 }));
}
function load(): void {
    // The spare leans on a frame behind the cab, and the game puts the wheel there.
    add("rack", pipe("frame", 46, 50, [[-560, -500, 800], [-560, -470, 1360], [560, -470, 1360], [560, -500, 800]]), pipe("leg", 40, 30, [[-240, -480, 1340], [-240, -1090, 830]]), across("sparebar", 40, 1120, 0, -478, 1120));
    for (let i = 0; i < 11; i++) add("rack", pipe("mesh", 9, 1, [[-500 + i * 100, -482, 1130], [-500 + i * 100, -472, 1350]]));
    // Two aluminium cases on the right, strapped down.
    const boxes: [number, number, number, number, number, number][] = [[330, -760, 800, 500, 400, 330], [330, -760, 1136, 460, 380, 230]];
    for (const [x, y, z, w, d, h] of boxes) {
        add("case", block("case", w, d, h, x, y, z, 14), block("lid", w + 10, d + 10, 16, x, y, z + h - 66, 5));
        for (const a of [-1, 1]) for (const b of [-1, 1]) add("dark", block("cap", 46, 46, h + 6, x + a * (w / 2 - 18), y + b * (d / 2 - 18), z - 3, 12));
        for (let i = 0; i < 5; i++) add("case", block("flute", 10, d - 110, 6, x - w / 2 + 90 + i * (w - 180) / 4, y, z + h - 2, 2));
        for (const a of [-1, 1]) add("steel", block("catch", 44, 14, 60, x + a * w * 0.27, y - d / 2 - 6, z + h - 100, 4));
        add("dark", pipe("casegrip", 16, 16, [[x - 60, y - d / 2 - 4, z + 90], [x - 56, y - d / 2 - 28, z + 84], [x + 56, y - d / 2 - 28, z + 84], [x + 60, y - d / 2 - 4, z + 90]]));
    }
    for (const x of [190, 470]) add("saffron", s.at(s.extrude("strap", ringOf(424, 590, 14, 5), 34), { x: x - 17, y: -760, z: 1085, rx: 90, rz: 90 }));
    can(210, -1290, "saffron");
    can(400, -1290, "olive");
    // Canvas roll across the back, buckled in three places.
    const roll = s.at(s.fillet(s.cylinder("roll", 250, 1130), 30), { x: -565, y: -1810, z: 925, ry: 90 });
    add("canvas", s.displace(roll, 7, 130, { octaves: 2, seed: 4, step: 42 }));
    for (const x of [-380, 0, 380]) add("leather", s.at(s.tube("rollstrap", 274, 250, 40), { x: x - 20, y: -1810, z: 925, ry: 90 }), block("rollbuckle", 52, 12, 44, x, TAIL + 100, 955, 4));
    // A shovel along the left rail, rope beside it.
    add("wood", s.at(s.cylinder("shaft", 36, 620), { x: -596, y: -1720, z: 1130, rx: -90 }), across("grip", 34, 120, -596, -1092, 1130));
    add("steel", s.at(s.fillet(s.box("blade", 8, 270, 200), 3), { x: -602, y: -1828, z: 1030 }), s.at(s.cylinder("socket", 46, 110), { x: -596, y: -1760, z: 1130, rx: -90 }));
    for (const y of [-1560, -1200]) add("rack", block("clip", 60, 30, 60, -616, y, 1100, 6));
    for (let i = 0; i < 4; i++) add("rope", s.at(s.torus("rope", 300 - (i % 2) * 14, 30), { x: -210, y: -1420, z: 800 + i * 25 }));
}

export default function bake(): Object3D {
    s.detail(36);
    lamps();
    s.detail(18);
    inside();
    below();
    load();
    const all = new Group();
    all.name = "gear";
    flush("", all);
    return all;
}
