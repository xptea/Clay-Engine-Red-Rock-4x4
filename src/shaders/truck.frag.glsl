uniform sampler2D env;
uniform vec4 truckAt;
uniform sampler2D wearMap;
uniform sampler2D gritMap;
uniform vec4 surface;    // enamel, powder coat, canvas, tyre
uniform vec3 paint;
uniform vec4 finish_;    // roughness, metal, clear coat, how readily it takes mud
uniform vec4 trait;      // 1 glass, glow, inside the cabin, wheel
uniform float muddy;     // grows with the drive
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLocal;
varying vec3 vLocalNormal;
// Anchor the maps to the part, including when a wheel spins. Feather the
// projections over curved edges and keep the rain tracks upright on the doors.
vec3 projectWear(sampler2D tex, vec3 p, vec3 weights) {
    return texture2D(tex, p.zy, -0.35).rgb * weights.x
         + texture2D(tex, p.xz + 0.37, -0.35).rgb * weights.y
         + texture2D(tex, p.xy + 0.65, -0.35).rgb * weights.z;
}
vec3 around(vec3 d, float blur) {
    vec3 sky = mix(textureLod(env, equirect(d), 0.0).rgb, textureLod(envSoft, equirect(d), 0.0).rgb, blur);
    // Sample the sun and foliage reflected from the bank beside the truck.
    vec2 at = vWorld.xz + d.xz * 6.5;
    vec4 bank = groundCover(at, 1.0 + blur * 3.0);
    float ridge = volume(vec3(d.xz * 6.0, d.y * 3.0)) * 0.26;
    float leaves = speckle(at * 2.1 + d.y * 5.0) - 0.5;
    float shade = sat(1.0 - bank.g + bank.a * 0.6 + leaves * (1.0 - blur));
    vec3 trees = sunLight * mix(vec3(0.134, 0.069, 0.039), vec3(0.020, 0.026, 0.014), shade);
    vec3 floor_ = sunLight * vec3(0.12, 0.059, 0.032) * (0.32 + 0.68 * bank.r);
    float horizon = d.y - ridge - shade * 0.18;
    vec3 c = mix(trees, sky, smoothstep(-0.05 - blur * 0.4, 0.07 + blur * 0.35, horizon));
    return mix(floor_, c, smoothstep(-0.27 - blur * 0.2, -0.03 + blur * 0.18, d.y));
}
void main() {
    float noise = dots(gl_FragCoord.xy);
    vec3 ray = normalize(vWorld - cameraPosition);
    vec3 n = normalize(vNormalW);
    if (dot(n, ray) > 0.0) n = -n;
    float fres = pow(1.0 - sat(-dot(n, ray)), 5.0);
    vec3 r = reflect(ray, n);
    vec4 m = landMask(vWorld.xz);
    float sun = m.r;
    if (sun > 0.0) sun *= objectSun(vWorld + n * 0.02, 0.018, 0.02, noise, 1.0);
    vec3 half_ = normalize(sunDir - ray);
    float nh = sat(dot(n, half_));
    vec3 weights = pow(abs(vLocalNormal), vec3(6.0));
    weights /= max(0.0001, weights.x + weights.y + weights.z);
    vec3 wear = projectWear(wearMap, vLocal / 2.4, weights);
    if (trait.x > 0.5) {
        float smudge = fbm(vLocal * vec3(2.3, 3.7, 2.3)) + 0.3 * smoothstep(1.55, 1.15, vLocal.y);
        float film = sat(smudge * 1.05 - 0.35 + wear.b * 0.19 + wear.r * 0.30) * muddy;
        if (vLocal.z < -0.3 && abs(vLocalNormal.x) < 0.55) {
            // The wipers keep two fans clear; dust builds up outside them.
            float a_ = length((vLocal.xy - vec2(-0.54, 1.25)) * vec2(1.0, 1.3));
            float b_ = length((vLocal.xy - vec2(-0.02, 1.25)) * vec2(1.0, 1.3));
            float swept = max(smoothstep(0.53, 0.49, a_) * smoothstep(0.09, 0.13, a_), smoothstep(0.53, 0.49, b_) * smoothstep(0.09, 0.13, b_));
            film = mix(sat(0.42 + 0.5 * smudge) * 0.46, film * 0.25, swept);
        }
        vec3 film_ = vec3(0.16, 0.108, 0.070) * film;
        vec3 seen_ = around(normalize(r + (vec3(volume(vLocal * 2.1), volume(vLocal * 2.1 + 7.0), 0.5) - 0.5) * 0.035), 0.04);
        seen_ = mix(seen_, vec3(luma(seen_)), 0.70) * vec3(0.67, 0.88, 0.98);
        // Tinted, dusty in the corners, and it mirrors the trees and sky behind the camera.
        float cover = sat(0.53 + 0.26 * film + 0.47 * fres);
        gl_FragColor = finish(sunLight * sun * (0.045 * ggx(nh, 0.15) + film_ * sat(dot(n, sunDir))), film_ * skyLight(n) + seen_ * (0.16 + 0.84 * fres));
        gl_FragColor = vec4(gl_FragColor.rgb / cover, cover);
        return;
    }
    // What the surface is: painted panels, coated steel and trim, or a wheel.
    bool wheel = trait.w > 0.5;
    bool painted = surface.x > 0.5;
    bool tyre = surface.w > 0.5;
    vec3 p = vLocal;
    float px = length(fwidth(p));
    float up = p.y;
    float closeUp = 1.0 - smoothstep(0.003, 0.015, px);
    vec3 grit = projectWear(gritMap, p * 1.45, weights);
    float fleck = dot(grit.xy - 0.5, vec2(1.1, 0.8));
    float blot = fbm(p * vec3(3.1, 2.3, 3.1) + 5.0);
    float spat = fbm(p * 18.0 + blot * 1.7);
    float fine = volume(p * 85.0);
    float grain_ = (volume(p * 235.0) - 0.5) * closeUp;
    float streaks = volume(p * vec3(30.0, 1.8, 30.0)) - 0.5;
    float vertical = 1.0 - weights.y;
    float side = weights.x;
    float radius = length(p.xz);
    float wall = weights.y * smoothstep(0.244, 0.28, radius) * (1.0 - smoothstep(0.355, 0.39, radius));

    // Dirt fans out behind each wheel. A thin deposit spreads farther up
    // the body than the clumps. Let clean paint show between the drops.
    float axle = p.z < -0.4 ? -1.29 : 1.25;
    float arch = length(vec2(p.z - axle, up - 0.52));
    float fan = side * (1.0 - smoothstep(0.48, 0.85, arch));
    float spray = sat((1.04 - up) * 1.85 + fan * 0.61 + 0.85 * (blot - 0.5));
    float sediment = 0.64 * spat + 0.24 * fine + 0.12 * blot + fleck * 0.24;
    float drops = sat(wear.r * 1.6 + wear.b * 0.14 * vertical);
    float mud = smoothstep(0.67, 0.90, sediment + spray * 0.37) * spray;
    mud = max(mud, drops * (0.22 + 0.95 * spray) * (1.0 - smoothstep(1.0, 1.61, up)));
    float dust = 0.065 + 0.42 * spray + 0.30 * max(0.0, vLocalNormal.y)
               + (blot - 0.5) * 0.38 + (spat - 0.5) * 0.28 + 0.28 * wear.r;
    dust += vertical * (0.11 * streaks + 0.26 * wear.b);
    float seam = 1.0;

    float lip = 0.0;
    float letters = 0.0;
    if (wheel) {
        float tread = smoothstep(0.373, 0.41, radius);
        float recess = 1.0 - smoothstep(0.412, 0.42, radius);
        mud = tread * (0.21 + 0.65 * recess) * smoothstep(0.32, 0.65, sediment);
        mud = max(mud, drops * (0.46 + 0.30 * blot));
        dust = 0.14 + 0.52 * abs(blot - 0.32) + 0.5 * wear.r + (fine - 0.5) * 0.16;
        dust += 0.45 * (1.0 - smoothstep(0.005, 0.038, abs(radius - 0.258)));
        lip = surface.y * smoothstep(0.212, 0.224, radius) * smoothstep(0.11, 0.12, p.y);
        // Existing embossed tread branding, picked out by dirt on the tops.
        if (tyre) letters = wall * smoothstep(0.1461, 0.1469, p.y) * (1.0 - smoothstep(0.35, 0.36, radius));
    }
    mud = sat(mud * finish_.w * (0.37 + 1.02 * muddy));
    dust = sat(dust * finish_.w * (0.41 + muddy)) * (1.0 - mud);

    // Chipped enamel, exposed steel and scrub marks from branches.
    float bend = length(fwidth(n)) / max(px, 1e-5);
    float edge = max(1.0 - seam, smoothstep(16.0, 68.0, bend));
    float scuff = sat(wear.g * (painted ? 1.4 : 0.95) + edge * 0.63 + lip * 0.83);
    float chip = scuff * smoothstep(0.32, 0.65, sediment + 0.16 * wear.g) * (surface.x + surface.y);
    float bare = chip * (1.0 - mud);
    float tall = mud * (0.0009 + 0.0017 * spat + 0.0011 * fine + 0.0015 * fleck);
    tall += (grain_ * 0.0006 + fleck * 0.00045) * (0.23 + 0.72 * surface.y + 0.60 * surface.w + dust);
    tall -= chip * 0.00038 + (1.0 - seam) * 0.0018;
    float weave = sin(p.z * 930.0 + p.x * 945.0) * sin(p.y * 1080.0 + p.x * 180.0) * closeUp;
    tall += surface.z * (weave * 0.00032 + (spat - 0.5) * 0.003);
    vec3 sx = dFdx(vWorld);
    vec3 sy = dFdy(vWorld);
    vec3 r1 = cross(sy, n);
    vec3 r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec3 slope = sign(det) * (dFdx(tall) * r1 + dFdy(tall) * r2);
    n = normalize(max(abs(det), 1e-12) * n - slope * (0.33 + 0.45 * closeUp));
    if (painted) {
        vec3 ripple = vec3(volume(p * 3.4), volume(p * 3.4 + 9.0), volume(p * 3.4 + 21.0)) - 0.5;
        n = normalize(n + ripple * 0.071);
    }
    fres = pow(1.0 - sat(-dot(n, ray)), 5.0);
    r = reflect(ray, n);
    nh = sat(dot(n, half_));

    // Where parts meet, light does not reach: seams, behind the spare, under the rack.
    float shut = 1.0;
    if (!wheel) {
        // The gate darkens towards the step, and round its own edge.
        if (p.z > 1.95 && up < 1.24) {
            vec2 q = abs(p.xy - vec2(0.0, 0.96)) - vec2(0.618, 0.25);
            shut *= mix(0.62, 1.0, smoothstep(0.004, 0.030, abs(max(q.x, q.y))));
            shut *= mix(0.45, 1.0, smoothstep(0.70, 0.84, up));
        }
        // Down in the bed the walls and the load hide most of the sky.
        if (abs(p.x) < 0.655 && p.z > 0.44 && p.z < 1.965 && up > 0.75) shut *= mix(0.22, 1.0, smoothstep(0.78, 1.27, up));
    }

    shut *= 0.58 + 0.42 * seam;
    vec3 coat_ = paint;
    float matte = 0.0;
    float patina = (blot - 0.5) * 0.72 + (spat - 0.5) * 0.38 + fleck * 0.42 + 0.32 * grain_;
    if (painted) {
        // Sun-bleached enamel with a darker rolled edge at the gutter.
        float fade = smoothstep(0.36, 0.72, blot + 0.20 * streaks);
        coat_ *= 0.97 + 0.48 * patina + 0.12 * fade;
        coat_ = mix(coat_, vec3(luma(paint)) * 1.35, 0.15 * fade);
        // Three slanted bands behind the door, and an anti-glare panel on the hood.
        float slant = p.z - (up - 0.9) * 0.55;
        float w_ = px * 0.7 + 0.0006;
        float flank = smoothstep(0.25, 0.4, side) * smoothstep(0.55, 0.57, abs(p.x));
        coat_ = mix(coat_, vec3(0.66, 0.57, 0.40), flank * smoothstep(0.026 + w_, 0.026 - w_, abs(slant - 0.430)));
        coat_ = mix(coat_, vec3(0.60, 0.245, 0.016), flank * smoothstep(0.018 + w_, 0.018 - w_, abs(slant - 0.492)));
        coat_ = mix(coat_, vec3(0.36, 0.060, 0.014), flank * smoothstep(0.011 + w_, 0.011 - w_, abs(slant - 0.539)));
        vec2 hood_ = abs(p.xz - vec2(0.0, -1.385)) - vec2(0.395, 0.375);
        float panel = length(max(hood_, 0.0)) + min(max(hood_.x, hood_.y), 0.0) - 0.045;
        matte = weights.y * step(0.95, up) * step(up, 1.4) * smoothstep(w_, -w_, panel);
        coat_ = mix(coat_, vec3(0.016) * (1.0 + patina), matte);
        float run = vertical * (0.43 * wear.b + 0.11 * streaks) * smoothstep(1.10, 1.45, up);
        coat_ *= 1.0 - 0.42 * run;
    }
    if (surface.z > 0.5) {
        // Faded cloth, with dark folds where the straps draw tight.
        float straps = 1.0 - smoothstep(0.015, 0.049, min(abs(abs(p.x) - 0.38), abs(p.x)));
        coat_ *= (0.94 + patina + 0.18 * weave) * (1.0 - 0.42 * straps);
    }
    if (tyre) {
        float ribs = 0.5 + 0.5 * cos(radius * 725.0);
        coat_ *= 0.94 + patina * 0.69 + wall * ribs * 0.41 * closeUp;
        coat_ = mix(coat_, vec3(0.34, 0.295, 0.216), letters * (0.68 + 0.3 * patina));
    }
    coat_ *= 1.0 + surface.y * (patina + 0.24 * wear.b);
    vec3 worn = mix(vec3(0.15, 0.075, 0.037), vec3(0.39, 0.39, 0.36), smoothstep(0.38, 0.70, spat + 0.38 * scuff));
    coat_ = mix(coat_, worn, chip * 0.70);
    // Fresnel lens facets, with a dark ring and a silver centre in each round reflector.
    if (trait.y > 0.015) {
        float rib = sin(up * 358.0) * sin((p.x + p.z) * 233.0);
        if (p.z < 0.0) {
            // Four round lamps on the roof, square ones in the nose, fog lamps in the bumper.
            float ax = abs(p.x);
            bool square = up > 0.75 && up < 1.5;
            vec2 centre = up > 1.5 ? vec2(ax < 0.23 ? 0.115 : 0.345, 1.884) : square ? vec2(ax < 0.57 ? 0.506 : 0.634, 0.984) : vec2(0.56, 0.636);
            vec2 lens = (vec2(ax, up) - centre) / (up > 1.5 ? 0.083 : square ? 0.054 : 0.045);
            float d = square ? max(abs(lens.x), abs(lens.y)) : length(lens);
            float rim = smoothstep(0.66, 0.91, d);
            float bulb = 1.0 - smoothstep(0.15, 0.26, d);
            float flute = sin(p.x * 575.0 + 1.2 * floor(lens.y * 3.0));
            float band = smoothstep(-0.10, 0.08, lens.y + 0.14 * flute + 0.15 * lens.x);
            coat_ *= 0.18 + 0.69 * band + 0.32 * rim + 0.36 * bulb;
            rib = 0.31 * flute + 0.17 * rib;
        }
        coat_ *= 0.77 + 0.47 * rib;
    }

    vec3 soil = mix(vec3(0.068, 0.031, 0.018), vec3(0.245, 0.118, 0.062), smoothstep(0.26, 0.73, sediment));
    vec3 powder = vec3(0.31, 0.177, 0.094) * (0.90 + 0.67 * patina);
    vec3 albedo = mix(mix(coat_, powder, dust * (wheel ? 0.39 : 0.52)), soil, mud);
    float slick = mud * smoothstep(0.53, 0.70, spat * 0.6 + blot * 0.4);
    float rough = finish_.x + patina * 0.27 + dust * 0.46 + 0.10 * wear.b;
    rough = mix(rough, 0.34, bare);
    rough = mix(mix(clamp(rough, 0.14, 0.97), 0.91, mud), 0.35, slick);
    float metal = mix(finish_.y, 0.84, bare) * (1.0 - mud) * (1.0 - 0.83 * dust);
    rough = mix(rough, max(rough, 0.62), matte);
    float coat = max(finish_.z * (1.0 - matte) * (1.0 - mud) * (1.0 - sat(dust * 1.6 + bare)), slick * 0.50);
    // Wheel positions are axle-relative. Use the world height for occlusion
    // so the spare gets sky light and the shadow stays below a spinning wheel.
    float height = wheel ? vWorld.y - truckAt.z : up;
    float low = smoothstep(-0.1, 0.9, height);
    float open = m.g * mix(1.0, 0.26 + 0.74 * low, step(n.y, 0.4)) * shut;
    if (trait.z > 0.5) open = m.g * (0.25 + 0.55 * smoothstep(0.9, 1.7, up));
    vec3 base = mix(vec3(tyre ? 0.022 : 0.04), albedo, metal);
    vec3 under = bounce(vWorld.xz, m.r) * sat(0.5 - 0.5 * n.y) * shut;
    vec3 shine = base + (max(vec3(1.0 - rough), base) - base) * fres * (1.0 - 0.75 * rough);
    float lit = sat(dot(n, sunDir)) * mix(1.0, shut, 0.65);
    float gloss = ggx(nh, max(0.19, rough));
    vec3 direct = sunLight * sun * lit * (albedo * (1.0 - metal) + shine * gloss * 0.66 + coat * 0.035 * ggx(nh, 0.21 + 0.35 * dust));
    vec3 rest = albedo * (1.0 - metal) * (skyLight(n) * open * mix(0.45, 1.0, groundCover(vWorld.xz, 1.0).g) + under);
    rest += around(r, smoothstep(0.12, 0.72, rough)) * open * (shine * (1.0 - 0.6 * rough) + coat * (0.04 + 0.96 * fres) * 0.85);
    rest += coat_ * trait.y;
    gl_FragColor = finish(direct, rest);
}
