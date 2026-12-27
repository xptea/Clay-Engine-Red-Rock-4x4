uniform sampler2D relief;     // slope of the near land, and how hollow it is
uniform sampler2D reliefLow;
uniform sampler2D dirtColor;
uniform sampler2D dirtRelief;
uniform sampler2D cliffColor;
uniform sampler2D cliffRelief;
uniform sampler2D past;       // last frame, its depth in alpha, for reflections
uniform float reflectionReady;
uniform vec2 oldNudge;
uniform vec3 oldEye;
uniform vec3 oldRight;
uniform vec3 oldUp;
uniform vec3 oldForward;
uniform vec2 oldLens;
uniform vec2 pastClip;
uniform vec4 wakes[32];       // where wheels churned the water: x, z, age, strength
uniform float pixelCone;
varying vec3 vWorld;
varying float vCell;
uniform sampler2D press;      // tyre tracks: height, lugs, rolled over
uniform vec2 pressMiddle;
vec3 pressed(vec2 at) {
    vec2 e = abs(at - pressMiddle);
    float k = 1.0 - smoothstep(22.0, 25.0, max(e.x, e.y));
    return k > 0.0 ? textureLod(press, at / 51.2, 0.0).rgb * k : vec3(0.0);
}
float dent(vec2 at) { vec3 c = pressed(at); return c.r + c.g * c.b * clamp(-c.r * 0.32, 0.004, 0.014); }
vec3 bent;

struct Skin { vec4 tone; vec4 fold; };
Skin wrap(sampler2D tone, sampler2D fold, vec3 p, vec3 lean, float scale, float strength) {
    vec3 w = pow(abs(lean), vec3(5.0));
    w /= w.x + w.y + w.z;
    vec2 a = p.zy * scale;
    vec2 b = p.xy * scale + 0.37;
    vec2 c = p.xz * scale + 0.71;
    Skin s;
    // A touch finer than usual, for the temporal pass to average.
    s.tone = texture2D(tone, a, -0.6) * w.x + texture2D(tone, b, -0.6) * w.z + texture2D(tone, c, -0.6) * w.y;
    vec4 fa = texture2D(fold, a, -0.6);
    vec4 fb = texture2D(fold, b, -0.6);
    vec4 fc = texture2D(fold, c, -0.6);
    s.fold = fa * w.x + fb * w.z + fc * w.y;
    vec2 ta = fa.xy * 2.0 - 1.0;
    vec2 tb = fb.xy * 2.0 - 1.0;
    vec2 tc = fc.xy * 2.0 - 1.0;
    bent += strength * (vec3(0.0, ta.y, ta.x) * w.x + vec3(tb.x, tb.y, 0.0) * w.z + vec3(tc.x, 0.0, -tc.y) * w.y);
    return s;
}
// What the water mirrors: last frame where the ray lands on screen, else sky.
vec3 mirrored(vec3 from, vec3 dir, float noise) {
    // Banks and thickets stand between the water and the low sky.
    vec3 sky = mix(sunLight * vec3(0.040, 0.036, 0.019), skyLight(normalize(vec3(dir.x, max(dir.y, 0.10), dir.z))) * 1.1, smoothstep(0.10, 0.42, dir.y));
    if (reflectionReady < 0.5) return sky;
    float t = 0.35 + 0.5 * noise;
    for (int i = 0; i < 18; i++) {
        vec3 q = from + dir * t - oldEye;
        float z = dot(q, oldForward);
        if (z < 0.3) break;
        vec2 uv = (vec2(dot(q, oldRight), dot(q, oldUp)) / (z * oldLens) + oldNudge) * 0.5 + 0.5;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0) break;
        vec4 hit = textureLod(past, uv, 0.0);
        float d = hit.a;
        float there = d <= 0.0 ? 1e6 : pastClip.x * pastClip.y / (pastClip.x + d * (pastClip.y - pastClip.x));
        if (there < z && z - there < 0.8 + t * 0.6) {
            vec2 e = smoothstep(vec2(0.0), vec2(0.08), uv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - uv);
            return mix(sky, min(hit.rgb, vec3(6.0)), e.x * e.y);
        }
        t *= 1.0 + 0.32;
    }
    return sky;
}
// Small waves in broken patches. Each octave is turned and drifts its own way,
// or the noise's grid would line them up like wood grain.
vec2 ripple(vec2 p, vec2 flow, float t, float px) {
    vec2 sum = vec2(0.0);
    p += (vec2(speckle(p * 0.55 - flow * t * 0.18), speckle(p * 0.55 + 9.0 - flow * t * 0.18)) - 0.5) * 0.9;
    float f = 1.7;
    float a = 0.30;
    mat2 turn = mat2(0.7986, 0.6018, -0.6018, 0.7986);
    mat2 all = mat2(1.0);
    for (int i = 0; i < 6; i++) {
        vec2 way = all * (flow * (0.55 + 0.16 * float(i)) + vec2(sin(float(i) * 2.4), cos(float(i) * 2.4)) * 0.22);
        vec2 r = (all * p - way * t) * f + float(i) * 7.3;
        float keep = 1.0 - smoothstep(0.22, 0.75, px * f);
        if (keep <= 0.0) break;
        float e = 0.35;
        vec2 g = vec2(speckle(r + vec2(e, 0.0)) - speckle(r - vec2(e, 0.0)), speckle(r + vec2(0.0, e)) - speckle(r - vec2(0.0, e))) / (2.0 * e);
        sum += a * keep * (g * all);
        f *= 1.83;
        a *= 0.80;
        all = turn * all;
    }
    return sum;
}
void main() {
    vec3 toEye = cameraPosition - vWorld;
    float range = length(toEye);
    vec3 v = toEye / range;
    float px = range * pixelCone;
    vec2 at = vWorld.xz;
    float near = nearShare(at);
    float noise = dots(gl_FragCoord.xy);
    vec4 land = near >= 1.0 && px < 0.35 ? fieldSmooth(at) : near > 0.0 ? fieldLinear(at) : vec4(vWorld.y, 99.0, 99.0, -99.0);
    vec3 real = normalize(cross(dFdy(vWorld), dFdx(vWorld)));
    if (real.y < 0.0) real = -real;
    vec4 m = landMask(at);
    if (near <= 0.0) m = vec4(1.0, 0.9, 0.0, 0.0);
    // Slope from the map. The ruts are finer than it, so they add their own.
    vec4 r = mix(texture2D(relief, at / 2048.0 + 0.5), texture2D(reliefLow, at / 2048.0 + 0.5), smoothstep(1.2, 5.0, px));
    vec3 n = near > 0.0 ? normalize(vec3(r.x, sqrt(max(0.02, 1.0 - dot(r.xy, r.xy))), r.y)) : real;
    float rut = 0.0;
    if (near >= 1.0 && abs(land.g) < 2.6 && px < 0.2) {
        float e = max(0.04, px * 1.5);
        rut = ruts(at, land.g);
        vec2 gd = vec2(fieldLinear(at + vec2(0.5, 0.0)).g - fieldLinear(at - vec2(0.5, 0.0)).g, fieldLinear(at + vec2(0.0, 0.5)).g - fieldLinear(at - vec2(0.0, 0.5)).g);
        float crumb = clods(at, land.g);
        vec2 slope = vec2(ruts(at + vec2(e, 0.0), land.g + gd.x * e), ruts(at + vec2(0.0, e), land.g + gd.y * e)) - rut;
        slope += vec2(clods(at + vec2(e, 0.0), land.g + gd.x * e), clods(at + vec2(0.0, e), land.g + gd.y * e)) - crumb;
        n = normalize(n - vec3(slope.x, 0.0, slope.y) / e * (1.0 - smoothstep(0.05, 0.2, px)));
    }
    vec3 dug = near >= 1.0 && px < 0.06 ? pressed(at) : vec3(0.0);
    float track = sat(-dug.r / 0.055);
    if (dot(abs(dug), vec3(1.0)) > 0.0005) {
        float e = max(0.0125, px * 1.2);
        vec2 slope = vec2(dent(at + vec2(e, 0.0)) - dent(at - vec2(e, 0.0)), dent(at + vec2(0.0, e)) - dent(at - vec2(0.0, e))) / (2.0 * e);
        n = normalize(n - vec3(slope.x, 0.0, slope.y) * (1.0 - smoothstep(0.02, 0.06, px)));
    }
    float wall = smoothstep(0.66, 0.40, real.y);
    vec3 lean = normalize(mix(n, vec3(real.x, 0.0, real.z) + 1e-4, wall));
    n = normalize(mix(n, normalize(real + vec3(0.0, 0.05, 0.0)), wall));
    float y = vWorld.y;
    float rise = near > 0.0 ? y - land.a : y + 8.0;
    float h = land.r + rut + dug.r;
    float deep = land.b < 4.0 && near >= 1.0 ? land.a - h : -9.0;
    bent = n;
    float blot = fbm(vec3(at * 0.045, 2.0));
    float blot2 = fbm(vec3(at * 0.42, 5.0));

    vec3 albedo;
    float rough = 0.92;
    float cavity = 1.0;
    float hill = smoothstep(7.0, 20.0, rise);
    if (hill < 1.0) {
        // Valley floor: red sand, trodden earth, damp banks and gravel.
        float close = 1.0 - smoothstep(0.03, 0.25, px);
        Skin a = wrap(dirtColor, dirtRelief, vec3(at.x, y, at.y), lean, 1.0 / 5.5, 0.55);
        Skin b = wrap(dirtColor, dirtRelief, vec3(at.y, y, -at.x) + 3.0, lean, 1.0 / 1.35, 0.85 * close);
        float k = luma(a.tone.rgb) * 1.4 + 0.75 * (luma(b.tone.rgb) - 0.25) * close;
        // Sand grains and pebbles, as fine as the pixels allow.
        float grit = (1.0 - smoothstep(0.004, 0.016, px)) * (speckle(at * 61.0) - 0.5) * 0.55 + (1.0 - smoothstep(0.012, 0.05, px)) * (smoothstep(0.70, 0.86, speckle(at * 19.0)) - 0.12) * 0.42;
        k += grit * 0.34;
        vec3 sand = mix(vec3(0.470, 0.186, 0.084), vec3(0.560, 0.260, 0.130), smoothstep(0.35, 0.68, blot));
        sand = mix(sand, vec3(0.360, 0.128, 0.068), smoothstep(0.50, 0.75, blot2) * 0.55);
        albedo = sand * (0.55 + 1.15 * k);
        float road = 1.0 - smoothstep(1.3, 2.4 + blot2, abs(land.g));
        albedo = mix(albedo, vec3(0.50, 0.228, 0.112) * (0.66 + 0.85 * k), road * 0.7);
        cavity = mix(1.0, a.fold.z * b.fold.z, 0.6);
        // Flats that the creek floods dry out in cracked plates.
        float dried = smoothstep(0.42, 0.58, fbm(vec3(at * 0.11, 12.0))) * smoothstep(0.10, 0.45, m.b) * (1.0 - smoothstep(0.80, 0.98, m.b)) * smoothstep(0.95, 0.985, real.y) * smoothstep(0.9, 1.7, abs(land.g)) * (1.0 - smoothstep(0.02, 0.07, px));
        if (dried > 0.01) {
            vec2 q = at * 3.6 + (vec2(speckle(at * 2.6), speckle(at * 2.6 + 5.0)) - 0.5) * 0.7;
            vec2 plate = plates(q);
            float gap = 1.0 - smoothstep(0.015 + px * 2.0, 0.09 + px * 5.0, plate.x);
            albedo *= 1.0 + dried * (0.24 * (plate.y - 0.4) + 0.12 * smoothstep(0.05, 0.3, plate.x));
            albedo *= 1.0 - 0.62 * gap * dried;
            cavity *= 1.0 - 0.6 * gap * dried;
        }
        // Leaf litter under the bushes.
        float litter = smoothstep(0.45, 0.85, m.a * 0.7 + (blot2 - 0.5)) * (1.0 - road);
        albedo = mix(albedo, vec3(0.165, 0.092, 0.050) * (0.6 + 1.4 * luma(b.tone.rgb)), litter * 0.55);
        // Damp darkens and shines, most of all in the ruts beside the creek.
        float soak = smoothstep(-0.02, -0.12, rut) * smoothstep(0.35, 0.62, blot);
        float damp = sat(max(m.b * 1.15 - 0.25 + (blot2 - 0.5) * 0.7, soak * 0.8) * smoothstep(1.0, 0.05, h - land.a - 0.25 * soak));
        damp = max(damp, smoothstep(0.24, 0.02, h - land.a));
        damp = max(damp, soak * 0.55);
        // Rolled soil is packed smooth and brings its damp up.
        damp = max(damp, dug.b * smoothstep(0.25, 1.0, track) * 0.80);
        cavity *= 1.0 - dug.b * (0.16 + 0.34 * track) * (1.0 - 0.75 * dug.g);
        albedo *= mix(vec3(1.0), vec3(0.50, 0.44, 0.40), damp);
        albedo *= 1.0 - 0.10 * dug.b;
        rough = mix(0.92, 0.34, damp * damp);
    } else albedo = vec3(0.3);
    if (hill > 0.0) {
        // Talus and walls, coloured by bed: red ledges, purple and grey shale, then
        // a tall orange cliff streaked with varnish under a pale cap.
        Skin a = wrap(cliffColor, cliffRelief, vWorld, lean, 1.0 / 34.0, 0.8);
        Skin b = wrap(dirtColor, dirtRelief, vWorld, lean, 1.0 / 7.0, 0.55 * (1.0 - smoothstep(0.1, 0.7, px)));
        Skin c = wrap(cliffColor, cliffRelief, vWorld + 91.0, lean, 1.0 / 130.0, 0.5);
        float warp = (fbm(vWorld * vec3(0.012, 0.02, 0.012)) - 0.5) * 16.0;
        float bed = rise + warp;
        vec3 shale = mix(vec3(0.300, 0.110, 0.070), vec3(0.330, 0.165, 0.125), smoothstep(18.0, 40.0, bed));
        shale = mix(shale, vec3(0.330, 0.235, 0.190), smoothstep(46.0, 54.0, bed) * (1.0 - smoothstep(62.0, 72.0, bed)) * 0.75);
        shale = mix(shale, vec3(0.265, 0.150, 0.150), smoothstep(62.0, 70.0, bed) * (1.0 - smoothstep(78.0, 86.0, bed)) * 0.8);
        shale = mix(shale, vec3(0.375, 0.150, 0.088), smoothstep(84.0, 96.0, bed));
        float stripe = volume(vec3(bed * 0.42, warp * 0.1, 3.0)) * 0.6 + volume(vec3(bed * 1.3, 0.0, 7.0)) * 0.4;
        shale *= 0.72 + 0.56 * stripe;
        // Rubble from the wall above lies over it in fans.
        float fan = smoothstep(0.46, 0.66, fbm(vec3(at * 0.021, 9.0)) + 0.12 * (1.0 - wall));
        shale = mix(shale, vec3(0.360, 0.150, 0.092) * (0.7 + 0.6 * blot2), fan * 0.65 * (1.0 - wall));
        float streak = volume(vec3(vWorld.x * 0.16, y * 0.010, vWorld.z * 0.16)) * 0.6 + volume(vec3(vWorld.x * 0.55, y * 0.022, vWorld.z * 0.55)) * 0.4;
        vec3 face = mix(vec3(0.480, 0.190, 0.098), vec3(0.560, 0.268, 0.160), smoothstep(0.35, 0.7, streak));
        face = mix(face, vec3(0.185, 0.082, 0.058), smoothstep(0.60, 0.80, volume(vec3(vWorld.x * 0.11 + 9.0, y * 0.007, vWorld.z * 0.11))) * 0.75);
        face *= 0.80 + 0.40 * volume(vec3(at * 0.02, y * 0.16));
        float high = smoothstep(90.0, 104.0, rise);
        vec3 cap = vec3(0.500, 0.285, 0.190);
        vec3 rock = mix(shale, face, max(wall * high, wall * 0.35));
        rock = mix(rock, cap * (0.75 + 0.5 * blot), high * (1.0 - wall) * smoothstep(182.0, 204.0, rise));
        float k = luma(a.tone.rgb) * 1.5 + (luma(b.tone.rgb) - 0.25) * 0.8 + (luma(c.tone.rgb) - 0.3) * 0.8;
        rock *= 0.45 + 1.10 * k;
        // Far scrub reads as a green-grey dusting on the slopes.
        float scrub = smoothstep(0.56, 0.72, fbm(vec3(at * 0.09, 4.0))) * (1.0 - wall) * (1.0 - high) * smoothstep(60.0, 240.0, range);
        rock = mix(rock, vec3(0.120, 0.120, 0.065), scrub * 0.45);
        albedo = mix(albedo, rock, hill);
        cavity = mix(cavity, a.fold.z * mix(1.0, b.fold.z, 0.6) * c.fold.z, hill);
        // Vertical joints in the big walls.
        float joint = abs(fract((vWorld.x + vWorld.z) * 0.085 + 0.6 * streak + blot) - 0.5) * 2.0;
        cavity *= mix(1.0, smoothstep(0.0, 0.16, joint) * 0.5 + 0.5, wall * high * hill);
    }
    cavity *= 1.0 - 0.45 * sat(r.z * 1.4) * near;
    // What grows here still colours the ground once single blades are too small.
    vec4 stand = near > 0.0 ? groundCover(at, clamp(log2(max(px, 0.001)), 0.0, 5.0)) : vec4(1.0, 1.0, 0.0, 0.0);
    float gone = smoothstep(180.0, 420.0, range) * near;
    albedo = mix(albedo, vec3(0.300, 0.215, 0.105), sat(stand.b * 1.3) * gone * 0.75);
    albedo = mix(albedo, vec3(0.105, 0.115, 0.055), sat(stand.a * 1.2) * gone * 0.6);
    vec3 N = normalize(bent);
    float sun = m.r;
    if (sun > 0.0) sun *= objectSun(vWorld + n * (0.03 + px * 0.6), 0.05 + px * 0.5, 0.05 + px * 0.8, noise, stand.r * stand.r);
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 around = sunLight * vec3(0.34, 0.16, 0.10) * 0.55 * (0.35 + 0.65 * (1.0 - m.g));
    vec3 half_ = normalize(v + sunDir);
    float fres = 0.04 + 0.96 * pow(1.0 - sat(dot(half_, v)), 5.0);
    float facing = sat(dot(N, sunDir));
    vec3 direct = sunLight * sun * facing * (albedo + fres * ggx(sat(dot(N, half_)), max(0.22, rough)) * PI * 0.25);
    around += bounce(at, m.r) * sat(0.9 - n.y);
    float sky = m.g * stand.g;
    vec3 rest = albedo * (skyLight(N) * sky + around * mix(0.45, 1.0, stand.g)) * cavity;
    // A wall in shade still faces a whole sunlit canyon.
    rest += albedo * sunLight * vec3(0.105, 0.066, 0.048) * hill * (0.4 + 0.6 * wall) * cavity;
    if (rough < 0.7) {
        float shine = (0.03 + 0.97 * pow(1.0 - sat(dot(N, v)), 5.0)) * smoothstep(0.7, 0.34, rough) * 0.7;
        rest = mix(rest, (skyLight(reflect(-v, N)) * 0.55 + around * 0.5) * sky, shine);
    }

    if (deep > 0.0) {
        // Silty water: opaque within a hand's depth, bright where it catches sky.
        vec2 gd = vec2(fieldLinear(at + vec2(1.5, 0.0)).g - fieldLinear(at - vec2(1.5, 0.0)).g, fieldLinear(at + vec2(0.0, 1.5)).g - fieldLinear(at - vec2(0.0, 1.5)).g);
        vec2 flow = normalize(vec2(gd.y, -gd.x) + 1e-4);
        vec2 slope = ripple(at, flow, clock * 0.85, px) * (0.24 + 0.52 * smoothstep(0.35, 0.72, speckle(at * 0.23 - flow * clock * 0.08) * 0.6 + speckle(at * 0.61 + 3.0) * 0.4) + 0.16 * smoothstep(0.22, 0.05, deep));
        float foam = 0.0;
        for (int i = 0; i < 32; i++) {
            if (wakes[i].w <= 0.0) continue;
            vec2 q = at - wakes[i].xy;
            float d = length(q);
            float age = wakes[i].z;
            float wide = 0.34 + age * 0.85;
            if (d > wide * 2.2 + 0.4) continue;
            float power = wakes[i].w * exp(-age * 1.7);
            float offset = (d - wide) / (0.13 + age * 0.12);
            float ring = exp(-offset * offset);
            slope += q / max(d, 0.05) * ring * power * 0.55 * cos((d - wide) * 9.0);
            foam += power * (0.14 * ring + 0.30 * exp(-d * d / (wide * wide * 0.4)));
        }
        vec3 wn = normalize(vec3(-slope.x, 1.0, -slope.y));
        float thick = 1.0 - exp(-deep * 8.0);
        vec3 silt = mix(vec3(0.092, 0.052, 0.029), vec3(0.128, 0.072, 0.039), speckle(at * 0.33 - flow * clock * 0.05));
        vec3 bodyDirect = sunLight * sun * sat(dot(wn, sunDir) * 0.85 + 0.12) * mix(albedo * 0.7, silt, thick);
        vec3 bodyRest = (skyLight(up) * sky + around) * mix(albedo * 0.7, silt, thick);
        vec2 lace = at + slope * 0.10 - flow * clock * 0.25;
        lace += (vec2(speckle(lace * 3.1), speckle(lace * 3.1 + 17.0)) - 0.5) * 0.5;
        // Foam breaks into cells: bright where two noises meet.
        float cell = 1.0 - abs(speckle(lace * 6.3) * 0.62 + speckle(mat2(0.8, 0.6, -0.6, 0.8) * lace * 14.7 + 7.0) * 0.38 - 0.5) * 3.4;
        float churn = cell * 0.55 + speckle(lace * 37.0 + 3.0) * 0.25 + speckle(lace * 83.0) * 0.20;
        // Foam opens and closes as it drifts, or it would slide along like a decal.
        churn += (volume(vec3(lace * 2.2, clock * 0.9)) - 0.5) * 0.34;
        float white = smoothstep(0.0, 0.42, churn - 0.92 + min(0.75, foam) * 0.80) * 0.62;
        vec3 froth = vec3(0.64, 0.54, 0.44);
        bodyDirect = mix(bodyDirect, sunLight * sun * froth * 0.62, white);
        bodyRest = mix(bodyRest, froth * skyLight(up), white);
        // Rough water shows more sky than a flat sheet: its far slopes tip towards you.
        float f = 0.045 + 0.955 * pow(1.0 - sat(dot(wn, v)), 4.2);
        f = min(f, 0.62) * (1.0 - white * 0.85);
        vec3 dir = reflect(-v, normalize(vec3(-slope.x * 0.9, 1.0, -slope.y * 0.9)));
        dir.y = abs(dir.y) + 0.02;
        vec3 glass = mirrored(vWorld, normalize(dir), noise) * vec3(1.0, 0.92, 0.82);
        float spark = ggx(sat(dot(wn, half_)), 0.16) * fres * 0.6 * (1.0 - white);
        float edge = smoothstep(0.0, 0.025, deep);
        direct = mix(direct * vec3(0.55, 0.5, 0.46), bodyDirect * (1.0 - f) + sunLight * sun * spark, edge);
        rest = mix(rest * vec3(0.55, 0.5, 0.46), bodyRest * (1.0 - f) + glass * f, edge);
    }
    gl_FragColor = finish(direct, rest);
}
