import "../../index.css";
import "./hud.css";
import page from "./hud.html";
import { trail, TRAIL } from "../world/land";
import { seen, truck } from "../truck/drive";

const root = document.createElement("div");
root.className = "hud";
document.body.appendChild(root);
root.innerHTML = page;
function part(id: string): HTMLElement {
    const e = document.getElementById(id);
    if (e === undefined) throw new Error("No " + id);
    return e;
}
// Rev counter: 0 at lower left, 6 at lower right, once round the top.
const START = -125;
const SWEEP = 250;
const RED = 4.55;
function spot(rpm: number, r: number): string {
    const a = (START + SWEEP * rpm / 6) * Math.PI / 180;
    return (Math.sin(a) * r).toFixed(2) + " " + (-Math.cos(a) * r).toFixed(2);
}
function arc(from: number, to: number, r: number): string {
    return "M" + spot(from, r) + " A" + r + " " + r + " 0 " + ((to - from) * SWEEP / 6 > 180 ? 1 : 0) + " 1 " + spot(to, r);
}
let marks = "";
for (let i = 0; i <= 12; i++) {
    const v = i / 2;
    marks += "<path d=\"M" + spot(v, i % 2 === 0 ? 109 : 107) + " L" + spot(v, 99) + "\" stroke=\"#fff\" stroke-opacity=\"" + (i % 2 === 0 ? 1 : 0.6) + "\" stroke-width=\"" + (i % 2 === 0 ? 2.6 : 1.8) + "\"/>";
    if (i % 2 === 0) {
        const a = (START + SWEEP * v / 6) * Math.PI / 180;
        marks += "<text x=\"" + (Math.sin(a) * 86).toFixed(1) + "\" y=\"" + (-Math.cos(a) * 86 + 5).toFixed(1) + "\" text-anchor=\"middle\" font-family=\"Inter Tight\" font-size=\"14\" font-weight=\"600\" fill=\"#fff\">" + v + "</text>";
    }
}
part("face").innerHTML = "<path d=\"" + arc(0, 6, 118) + "\" fill=\"none\" stroke=\"#1c1613\" stroke-opacity=\"0.6\" stroke-width=\"8\"/><path d=\"" + arc(0, RED, 118) + "\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\"0.16\" stroke-width=\"4.5\"/><path d=\"" + arc(RED, 6, 118) + "\" fill=\"none\" stroke=\"#f0353c\" stroke-width=\"4.5\"/><path id=\"fill\" d=\"" + arc(0, 1, 118) + "\" fill=\"none\" stroke=\"#fff\" stroke-width=\"4.5\"/><path id=\"needle\" d=\"M0 -121 V-98\" stroke=\"#fff\" stroke-width=\"3.2\"/>" + marks;

// Compass tape: 15 degrees to a tick, letters every 45.
const STEP = 0.0806;           // rem per degree
const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
let tape = "";
for (let d = -180; d <= 540; d += 15) {
    const x = (d * STEP).toFixed(3);
    if (d % 45 === 0) tape += "<span id=\"way" + d + "\" style=\"left:" + x + "rem\">" + names[(d / 45 + 16) % 8] + "</span>";
    else tape += "<i id=\"way" + d + "\" style=\"left:" + x + "rem\"></i>";
}
const strip = part("strip");
strip.innerHTML = tape;

const stops: { at: number; mark: HTMLElement }[] = [];
for (let d = -180; d <= 540; d += 15) stops.push({ at: d, mark: part("way" + d) });
const said = new Map<string, string>();
function say(id: string, text: string): void {
    if (said.get(id) === text) return;
    said.set(id, text);
    part(id).textContent = text;
}
const sheet = part("sheet");
const rim = part("rim");
const n = part("n");
const end = part("end");
const needle = part("needle");
const fill = part("fill");
const way = part("way");
const fuel = part("fuel");
const veil = part("veil");
let last = -1;
export function setVeil(opacity: number): void {
    veil.style.opacity = opacity.toFixed(3);
}
export function setStats(text: string): void {
    say("stats", text);
}
const METRE = 60 / 2560;   // rem on the map per metre
export function hud(clock: number): void {
    const h = seen.yaw;
    const deg = (h * 180 / Math.PI + 360) % 360;
    strip.style.transform = "translateX(" + (-deg * STEP).toFixed(3) + "rem)";
    for (const s of stops) {
        const off = Math.abs(s.at - deg);
        if (off < 90) s.mark.style.opacity = Math.max(0, Math.min(1, (64 - off) / 26)).toFixed(2);
    }
    // The day runs a minute to every 2.6 seconds, as in the film.
    const minutes = 9 * 60 + 49 + Math.floor(clock / 2.6);
    const hour = Math.floor(minutes / 60) % 24;
    say("hour", ((hour + 11) % 12 + 1) + ":" + String(minutes % 60).padStart(2, "0") + (hour < 12 ? " AM" : " PM"));
    const feet = Math.round(4354 + (truck.pos.y - 0.95) * 3.28);
    say("feet", Math.floor(feet / 1000) + "," + String(feet % 1000).padStart(3, "0") + " ft");
    // The trail is far longer than the stretch built here, so miles start at five.
    say("miles", (5.0 - truck.along / 1609).toFixed(1) + " mi to go");
    const x = seen.pos.x + 1280;
    const z = seen.pos.z + 1280;
    sheet.style.transformOrigin = (x * METRE).toFixed(3) + "rem " + (z * METRE).toFixed(3) + "rem";
    sheet.style.transform = "translate(" + (-x * METRE).toFixed(3) + "rem, " + (-z * METRE).toFixed(3) + "rem) rotate(" + (-deg).toFixed(2) + "deg)";
    rim.setAttribute("transform", "rotate(" + (-deg).toFixed(2) + ")");
    n.style.transform = "translate(" + (-Math.sin(h) * 3.98).toFixed(3) + "rem, " + (-Math.cos(h) * 3.98).toFixed(3) + "rem)";
    const k = Math.min(TRAIL - 1, Math.floor(truck.along) + 420) * 3;
    const to = Math.atan2(trail[k] - truck.pos.x, -(trail[k + 1] - truck.pos.z)) - h;
    end.setAttribute("cx", (Math.sin(to) * 98).toFixed(1));
    end.setAttribute("cy", (-Math.cos(to) * 98).toFixed(1));
    const a = Math.min(TRAIL - 1, Math.floor(truck.along) + 40) * 3;
    const aim = Math.atan2(trail[a] - truck.pos.x, -(trail[a + 1] - truck.pos.z)) - h;
    way.style.transform = "rotate(" + (aim * 180 / Math.PI).toFixed(1) + "deg)";
    const rev = Math.max(0.02, Math.min(6, truck.rpm / 1000));
    if (Math.abs(rev - last) > 0.004) {
        last = rev;
        fill.setAttribute("d", arc(0, rev, 118));
        needle.setAttribute("transform", "rotate(" + (START + SWEEP * rev / 6).toFixed(2) + ")");
    }
    say("mph", String(Math.round(Math.abs(truck.speed) * 2.237)));
    say("gear", truck.gear === 0 ? "R" : String(truck.gear));
    say("road", truck.wet > 0.02 ? "Wet 4x4 Trail" : "4x4 Trail");
    say("trip", (truck.travelled / 1609).toFixed(1) + " mi");
    fuel.style.width = Math.max(4, 100 - truck.travelled / 1609 * 4).toFixed(1) + "%";
}
