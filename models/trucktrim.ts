import { Group, Object3D, Vector2 } from "three";
import * as s from "clay/modeling";
import { add, flush, FRONT, REAR, TAIL, NOSE, WHEEL, v2, block, across, pipe, onTail, ringOf } from "./truckkit";
import { forget, skin } from "./truckhull";
import { corner, low, mouth, strip } from "./truckbody";

// The truck's name, and where each letter sits so that the gaps look even.
const NAME = "VOID";
const SET = [-318, -58, 134, 322];

// What is fitted to the shell: arches, lamps, bed, bumpers, hitch and mirrors.
// Swollen arches in body colour with a rubber lip, inner liners and flaps.
function arches(): void {
    for (const y of [FRONT, REAR]) for (const x of [-1, 1]) {
        const swell = s.poly([v2(470, 0), v2(470, 128), v2(478, 142), v2(494, 149), v2(520, 146), v2(556, 128), v2(596, 98), v2(630, 62), v2(652, 30), v2(660, 0)]);
        const wing = s.shade(s.at(s.revolve("swell", swell), { x: x * 772, y, z: WHEEL, ry: x * 90 }), 50);
        s.cut(wing, block("ground", 700, 1500, 1200, x * 850, y, WHEEL - 1108));
        add("paint", wing);
        const lip = s.at(s.revolve("lip", s.poly([v2(456, -30), v2(456, 140), v2(462, 152), v2(478, 150), v2(478, -30)])), { x: x * 772, y, z: WHEEL, ry: x * 90 });
        s.cut(lip, block("ground", 700, 1500, 1200, x * 850, y, WHEEL - 1112));
        add("rubber", lip);
        add("rubber", s.at(s.box("flap", 250, 12, 330), { x: x * 790, y: y - 505, z: 300, rx: 5 }));
        add("steel", block("flapbar", 230, 5, 26, x * 790, y - 509, 580, 2));
    }
    for (const y of [FRONT, REAR]) {
        const liner = s.at(s.tube("liner", 944, 920, 1580), { x: -790, y, z: WHEEL, ry: 90 });
        s.cut(liner, block("linerfloor", 1700, 1400, 740, 0, y, WHEEL - 700), block("linergap", 860, 1400, 900, 0, y, WHEEL - 200));
        add("rubber", liner);
        for (const x of [-1, 1]) {
            const wall = s.at(s.cylinder("tub", 942, 14), { x: x * 430 - 7, y, z: WHEEL, ry: 90 });
            s.cut(wall, block("tubfloor", 200, 1400, 740, x * 430, y, WHEEL - 700));
            add("rubber", wall);
        }
    }
}

// A black band wraps the nose, with square lamps behind clear covers.
function lampsFront(): void {
    add("gloss", skin(low, 46, 66, strip(8, "bandback")));
    add("trim", skin(low, -1, 50, s.cut(strip(0, "bandrim"), s.at(s.fillet(s.box("bandhole", 2100, 700, 138), 16), { y: NOSE - 60, z: 915 }))));
    for (const x of [-1, 1]) {
        for (const i of [0, 1]) {
            const at = x * (506 + i * 128);
            add("chrome", skin(low, 34, 50, block("reflector", 108, 500, 112, at, NOSE - 60, 928, 12)));
            add("trim", skin(low, 14, 40, s.cut(block("hoodcell", 118, 500, 124, at, NOSE - 60, 922, 14), block("hoodhole", 100, 900, 104, at, NOSE - 60, 932, 12))));
            add("lamp", skin(low, 24, 30, block("headlamp", 104, 500, 108, at, NOSE - 60, 930, 12)));
        }
        add("lens", skin(low, 12, 40, block("daylight", 20, 500, 118, x * 426, NOSE - 60, 925, 4)));
        add("amber", skin(low, 4, 40, block("marker", 200, 118, 112, x * 800, NOSE - 178, 928, 8)));
    }
    for (let i = 0; i < 6; i++) add("trim", block("bandslat", 800, 14, 6, 0, NOSE - 44, 925 + i * 22));
    // Seen from the front the name runs towards -X.
    for (let i = 0; i < 4; i++) add("cream", s.at(s.extrude("nose" + i, s.offset(s.text(NAME.charAt(i), 112), 2.5), 22), { x: -SET[i] * 0.44, y: NOSE - 34, z: 984, rx: 90, rz: 180 }));
    // The lower grille: a deep mouth with upright bars.
    add("dark", skin(low, 60, 76, mouth(10, "mouthback")));
    for (let i = 0; i < 17; i++) add("trim", block("bar", 12, 46, 116, -480 + i * 60, NOSE - 36, 760, 3));
}

// Three stacked bars at each corner, wrapped round onto the flank.
function lampsRear(): void {
    for (const x of [-1, 1]) {
        add("gloss", skin(low, 30, 48, corner(x, 270, 872, "lampback")));
        for (let i = 0; i < 3; i++) add("tail", skin(low, 3, 38, block("taillamp", 180, 284, 48, x * 756, TAIL + 40, 946 + i * 60, 8)));
        add("lens", skin(low, 6, 38, block("reverse", 180, 284, 44, x * 756, TAIL + 40, 887, 8)));
    }
}

function tail(): void {
    // Raised letters on the gate, its handle, and rubber along the rails.
    for (let i = 0; i < 4; i++) add("cream", onTail("gate" + i, s.offset(s.text(NAME.charAt(i), 262), 6), 10, SET[i], TAIL + 5, 958));
    add("trim", s.at(s.fillet(s.box("handle", 210, 16, 46), 7), { y: TAIL - 5, z: 1144 }));
    add("steel", block("handlebar", 170, 14, 12, 0, TAIL - 14, 1162, 4));
    for (const x of [-1, 1]) add("rack", skin(low, -9, 12, block("railcap", 96, 690, 300, x * 696, -1645, 1200, 12)));
    add("rack", skin(low, -9, 12, block("gatecap", 1290, 86, 300, 0, TAIL + 48, 1200, 12)));
    // Bed liner: ribbed floor, walls and boxed-in wheel tubs.
    const lining = block("lining", 1296, 1476, 470, 0, -1220, 768, 40);
    s.cut(lining, block("liningroom", 1274, 1454, 600, 0, -1220, 792, 34));
    add("rack", lining);
    for (let i = 0; i < 15; i++) add("rack", block("floorrib", 42, 1430, 10, -560 + i * 80, -1220, 790, 4));
    for (const x of [-1, 1]) add("rack", block("tubbox", 214, 900, 214, x * 538, REAR, 780, 30));
    for (const x of [-1, 1]) for (const y of [-620, -1880]) add("steel", s.at(s.torus("tie", 62, 11), { x: x * 628, y, z: 1120, ry: 90 }));
}

function bumpers(): void {
    const front = skin(low, -120, -40, s.at(s.fillet(s.box("frontcut", 2300, 330, 176), 26), { y: NOSE + 40, z: 548 }));
    s.cut(front, block("winchmouth", 380, 400, 84, 0, NOSE + 60, 592, 14));
    for (const x of [-1, 1]) s.cut(front, s.at(s.cylinder("foghole", 104, 300), { x: x * 560, y: NOSE + 200, z: 636, rx: 90 }));
    add("bumper", front);
    add("bumper", block("frontbeam", 1240, 100, 130, 0, NOSE + 10, 566, 10));
    add("steel", block("fairlead", 290, 22, 62, 0, NOSE + 112, 603, 8));
    add("dark", block("fairslot", 210, 26, 24, 0, NOSE + 113, 622, 6), block("winch", 370, 60, 80, 0, NOSE + 70, 594));
    add("saffron", s.at(s.torus("hook", 58, 15), { y: NOSE + 138, z: 604, rx: 80 }));
    add("dark", pipe("hoop", 54, 90, [[-400, NOSE + 92, 700], [-360, NOSE + 98, 866], [360, NOSE + 98, 866], [400, NOSE + 92, 700]]));
    for (const x of [-1, 1]) {
        add("dark", s.at(s.cylinder("fogcan", 100, 40), { x: x * 560, y: NOSE + 86, z: 636, rx: 90 }));
        add("lamp", s.at(s.cylinder("fog", 88, 8), { x: x * 560, y: NOSE + 90, z: 636, rx: 90 }));
        add("steel", s.at(s.tube("fogrim", 100, 86, 14), { x: x * 560, y: NOSE + 96, z: 636, rx: 90 }));
        add("saffron", s.cut(block("tow", 26, 110, 84, x * 330, NOSE + 140, 582, 8), s.at(s.cylinder("toweye", 40, 90), { x: x * 330 - 45, y: NOSE + 158, z: 624, ry: 90 })));
        for (const u of [0, 1]) add("steel", s.at(s.cylinder("bolt", 24, 12), { x: x * (250 + u * 185), y: NOSE + 126, z: 690, rx: 90 }));
    }
    add("bumper", s.at(s.chamfer(s.box("skid", 700, 420, 12), 4), { y: NOSE - 104, z: 452, rx: 26 }), block("skidback", 700, 500, 10, 0, NOSE - 530, 352));
    for (const x of [-240, -120, 0, 120, 240]) add("dark", s.at(s.fillet(s.box("skidslot", 50, 200, 16), 7), { x, y: NOSE - 104, z: 451, rx: 26 }));

    const rear = skin(low, -128, -40, s.at(s.fillet(s.box("rearcut", 2300, 330, 168), 24), { y: TAIL - 40, z: 578 }));
    s.cut(rear, block("platewell", 400, 90, 128, 0, TAIL - 137, 604, 10));
    add("bumper", rear);
    add("bumper", block("rearbeam", 1260, 90, 130, 0, TAIL - 20, 590, 10));
    add("dark", block("platebed", 420, 30, 140, 0, TAIL - 82, 598));
    add("plate", onTail("plate", s.rect(376, 104, 10), 5, 0, TAIL - 97, 668));
    add("ink", onTail("number", s.offset(s.text("CLAY ENGINE", 68), 1.6), 3, 0, TAIL - 101, 666));
    for (const x of [-1, 1]) {
        add("steel", onTail("platebolt", s.circle(9), 8, x * 172, TAIL - 100, 706));
        add("lens", block("platelamp", 40, 16, 12, x * 90, TAIL - 104, 722, 3));
        // Grip pads on the step and tow eyes under it.
        for (let i = 0; i < 6; i++) add("rubber", block("grip", 300, 7, 6, x * 520, TAIL - 48 - i * 13, 744, 2));
        add("saffron", s.cut(block("rearhook", 26, 96, 80, x * 470, TAIL - 150, 590, 8), s.at(s.cylinder("reareye", 40, 90), { x: x * 470 - 45, y: TAIL - 166, z: 630, ry: 90 })));
        // The hitch: plates off the chassis rails carry a cross tube.
        add("dark", block("drop", 14, 230, 190, x * 477, TAIL + 45, 468, 5), block("frontdrop", 14, 260, 130, x * 477, 2010, 520, 5), block("gusset", 10, 170, 66, x * 36, TAIL - 70, 530, 3));
        for (const [y, z] of [[-10, 620], [90, 620], [90, 575]]) add("steel", s.at(s.cylinder("dropbolt", 24, 10), { x: x > 0 ? 484 : -494, y: TAIL + y, z, ry: 90 }));
        add("steel", s.at(s.torus("chaineye", 62, 13), { x: x * 104, y: TAIL - 160, z: 450, ry: 90 }));
    }
    add("dark", across("hitchtube", 74, 966, 0, TAIL + 5, 505), block("receiver", 80, 270, 80, 0, TAIL - 85, 465, 8), block("collar", 100, 26, 100, 0, TAIL - 208, 455, 10), block("chainplate", 270, 14, 62, 0, TAIL - 160, 430, 6));
    add("steel", block("drawbar", 50, 170, 50, 0, TAIL - 280, 480, 6), s.at(s.cylinder("ballneck", 30, 26), { y: TAIL - 328, z: 528 }), s.at(s.sphere("ball", 54), { y: TAIL - 328, z: 547 }), across("hitchpin", 15, 150, 0, TAIL - 180, 505));
}

function trimmings(): void {
    for (const x of [-1, 1]) {
        // Door pull in a scooped recess, hinges, and a plain rock rail.
        add("trim", skin(low, -3, 10, s.at(s.fillet(s.box("scoop", 300, 170, 54), 24), { x: x * 850, y: -205, z: 1062 })));
        add("steel", s.at(s.fillet(s.box("pull", 16, 128, 22), 7), { x: x * 838, y: -205, z: 1078 }));
        add("rack", s.at(s.fillet(s.box("rail", 96, 1420, 74), 20), { x: x * 806, y: 20, z: 512 }));
        for (let i = 0; i < 9; i++) add("steel", block("railgrip", 60, 70, 5, x * 812, -520 + i * 134, 585, 2));
        for (const y of [-420, 20, 460]) add("dark", block("outrigger", 330, 60, 50, x * 620, y, 530, 6));
        // Mirror: a rounded shell on a flat arm.
        add("trim", pipe("arm", 26, 26, [[x * 742, 560, 1268], [x * 850, 572, 1300], [x * 918, 566, 1340]]));
        const plan: Vector2[] = [v2(500, 60), v2(512, 150), v2(545, 196), v2(585, 176), v2(622, 90), v2(630, 20)];
        const shellTop: Vector2[] = plan.map((p, i) => v2(p.x, 80 - i * 4));
        const shellLow: Vector2[] = plan.map((p, i) => v2(p.x, -78 + i * 5));
        const mirror = s.body("mirror", plan, shellTop, shellLow, 3.4);
        s.cut(mirror, block("mirrorcut", 400, 60, 300, 0, 498, -150));
        add("paint", s.at(mirror, { x: x * 962, z: 1392 }));
        add("chrome", s.at(s.fillet(s.box("mirrorglass", 172, 5, 128), 2), { x: x * 962, y: 526, z: 1329 }));
        add("trim", s.at(s.extrude("mirrorrim", ringOf(188, 146, 34, 12), 10), { x: x * 962, y: 531, z: 1392, rx: 90 }));
        // Hood pins.
        add("steel", skin(low, -13, 4, s.at(s.cylinder("pin", 30, 500), { x: x * 470, y: 1800, z: 900 })));
    }
}

export default function bake(): Object3D {
    s.detail(32);
    arches();
    lampsFront();
    lampsRear();
    tail();
    bumpers();
    trimmings();
    forget();
    const all = new Group();
    all.name = "fittings";
    flush("", all);
    return all;
}
