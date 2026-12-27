import { Group, Object3D } from "three";
import * as s from "clay/modeling";
import { add, flush, FRONT, REAR, TAIL, NOSE, WHEEL, v2, block, across, pipe } from "./truckkit";
import { cab, forget, hull, skin } from "./truckhull";

// The VOID's bodywork. Openings are outlines pushed through the shape, and
// `skin` fills them with glass, lamps and seams that follow the surface.
export const top = (inset: number): s.Part => cab(inset);
export const low = (inset: number): s.Part => hull(inset);
const long = (inset: number): s.Part => cab(inset, -1420);

// An outline seen from the side, as (Y, Z), pushed through both flanks.
export function flank(name: string, outline: s.Profile, from = -1000, wide = 2000): s.Part {
    return s.at(s.extrude(name, outline, wide), { x: from, rx: 90, rz: 90 });
}
// An outline seen from the front, as (X, Z), pushed from `y` towards the tail.
export function face(name: string, outline: s.Profile, y: number, deep: number): s.Part {
    return s.at(s.extrude(name, outline, deep), { y, rx: 90 });
}
function band(outline: s.Profile, wide: number): s.Profile {
    return s.subtractProfiles(s.offset(outline, wide / 2), s.offset(outline, -wide / 2));
}
const DOOR = s.poly([v2(-318, 668), v2(640, 668), v2(706, 740), v2(735, 1000), v2(726, 1238), v2(402, 1690), v2(330, 1716), v2(-318, 1716)], 42);
const SIDE = s.poly([v2(-262, 1262), v2(590, 1262), v2(352, 1602), v2(300, 1640), v2(-262, 1640)], 38);
const SCREEN = s.poly([v2(-640, 1262), v2(640, 1262), v2(562, 1690), v2(-562, 1690)], 60);
const BACK = s.rect(1010, 300, 60);
const HOOD = s.poly([v2(-560, 905), v2(560, 905), v2(596, 1300), v2(560, 1880), v2(-560, 1880), v2(-596, 1300)], 50);

// Hollows for the lamps and the grille, which the trim fills.
export function strip(grow: number, name: string): s.Part { return s.at(s.fillet(s.box(name, 2000, 440, 158 + grow * 2), 20), { y: NOSE - 60, z: 905 - grow }); }
export function mouth(grow: number, name: string): s.Part { return s.at(s.fillet(s.box(name, 1010 + grow * 2, 400, 112 + grow * 2), 34), { y: NOSE - 40, z: 762 - grow }); }
export function corner(x: number, h: number, z: number, name: string): s.Part { return block(name, 196, 300, h, x * 756, TAIL + 40, z, 10); }

function shell(): void {
    const body = hull();
    const tools: s.Part[] = [];
    for (const y of [FRONT, REAR]) tools.push(across("arch", 936, 2200, 0, y, WHEEL));
    tools.push(block("cockpit", 1370, 1090, 900, 0, 165, 690), block("bed", 1290, 1470, 900, 0, -1220, 775, 40));
    // Real gaps, a few millimetres wide, round every panel that opens.
    tools.push(skin(low, -4, 14, flank("doorgap", band(DOOR, 7))));
    tools.push(skin(low, -4, 16, s.at(s.extrude("hoodgap", band(HOOD, 8), 500), { z: 960 })));
    tools.push(skin(low, -4, 14, face("gategap", s.atProfile(band(s.rect(1236, 500, 26), 8), { y: 960 }), -1900, 300)));
    tools.push(skin(low, -4, 8, s.at(s.tube("flapgap", 176, 166, 200), { x: 700, y: -1770, z: 1060, ry: 90 })));
    tools.push(skin(low, -6, 60, strip(0, "band")), skin(low, -6, 70, mouth(0, "mouth")));
    for (const x of [-1, 1]) tools.push(skin(low, -6, 40, corner(x, 262, 876, "lampwell")));
    add("paint", s.cut(body, ...tools));
}

function cabin(): void {
    const shell = cab();
    s.cut(shell, cab(40));
    s.cut(shell, flank("sidehole", SIDE), face("screenhole", SCREEN, 1100, 840), face("backhole", s.atProfile(BACK, { y: 1470 }), -200, 400));
    s.cut(shell, skin(top, -4, 12, flank("doorgap", band(DOOR, 7))));
    add("paint", shell);
    // Sails run the cab's own sides back over the bed and die into its rails.
    const curve = s.spline([v2(-1330, 1246), v2(-1130, 1290), v2(-820, 1428), v2(-560, 1590), v2(-330, 1712)].map(p => new s.Frame().origin.clone().set(p.x, p.y, 0)));
    if (curve instanceof s.Path) {
        const sail = s.poly([v2(-330, 1190), v2(-1330, 1190), curve]);
        const slot = s.poly([v2(-470, 1296), v2(-900, 1296), v2(-700, 1420), v2(-470, 1545)], 34);
        add("paint", skin(long, 1, 46, flank("sail", s.subtractProfiles(sail, slot))));
        add("trim", skin(long, 10, 34, flank("sailmesh", s.offset(slot, 6))));
    }
    // Glass, and the black rubber round it.
    const holes: [string, (grow: number, name: string) => s.Part][] = [
        ["side", (grow: number, name: string): s.Part => flank(name, s.offset(SIDE, grow))],
        ["screen", (grow: number, name: string): s.Part => face(name, s.offset(SCREEN, grow), 1100, 840)],
        ["back", (grow: number, name: string): s.Part => face(name, s.atProfile(s.offset(BACK, grow), { y: 1470 }), -200, 400)],
    ];
    for (const [name, hole] of holes) {
        add("glass", skin(top, 9, 14, hole(4, name + "glass")));
        const seal = skin(top, -4, 20, hole(name === "screen" ? 24 : 15, name + "seal"));
        s.cut(seal, hole(-9, name + "clear"));
        add("trim", seal);
    }
    // Pillar between the door glass and the fixed quarter behind it.
    add("trim", skin(top, -3, 24, flank("pillar", s.atProfile(s.rect(44, 420), { x: -120, y: 1450 }))));
    // Three long ribs stiffen the roof.
    for (const x of [-250, 0, 250]) add("paint", skin(top, -9, 12, s.at(s.fillet(s.box("rooframp", 90, 420, 300), 40, "side"), { x, y: -10, z: 1650 })));
    // Cowl, wipers and washer jets.
    add("trim", skin(low, -6, 10, block("cowl", 1130, 74, 400, 0, 852, 1000, 20)));
    for (const x of [-560, -40]) {
        const n = (u: number): number => 840 - u * u * 0.00013;
        add("trim", pipe("wiperarm", 14, 30, [[x + 20, n(x) + 6, 1262], [x + 50, n(x + 50) - 8, 1290], [x + 270, n(x + 270) - 42, 1326]]), s.at(s.cylinder("wipernut", 34, 26), { x: x + 20, y: n(x), z: 1246 }));
        add("rubber", pipe("wiperblade", 12, 20, [[x + 30, n(x + 30) - 22, 1296], [x + 270, n(x + 270) - 42, 1318], [x + 520, n(x + 520) - 58, 1338]]));
    }
}

export default function bake(): Object3D {
    shell();
    cabin();
    forget();
    const all = new Group();
    all.name = "body";
    flush("", all);
    return all;
}
