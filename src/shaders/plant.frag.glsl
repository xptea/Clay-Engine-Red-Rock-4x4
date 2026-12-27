uniform sampler2D leaves;
uniform sampler2D skinColor;
uniform sampler2D skinRelief;
uniform vec3 toneLow;    // deep, shaded or young
uniform vec3 toneHigh;   // sunlit tips
uniform vec3 toneOther;  // the odd plant, or the seed heads
uniform vec3 glowing;    // light that passes through
uniform float pixelCone;
uniform vec4 truckAt;    // x, z, height, reach
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vLump;
varying float vBend;
varying vec2 vPart;
varying vec4 vSeed;
varying float vDeep;
varying float vShare;
varying vec3 vWay;
uniform float thick;     // how much light a metre of this crown takes
void main() {
    float noise = dots(gl_FragCoord.xy);
    // Both levels use complementary coverage, independent of the alpha test.
    // Sharing the same threshold with leaf opacity biases a fading crown.
    float bandNoise = fract(noise * 11.0 + 0.37);
    if ((vShare < 1.0 ? step(bandNoise, vShare) : step(vShare - 1.0, bandNoise)) < 0.5) discard;
    vec3 look = vWorld - cameraPosition;
    float range = length(look);
    // Leaves right at the lens, or between it and the truck, thin out.
    if (smoothstep(0.5, 2.2, range) < noise * 0.98 + 0.01) discard;
    vec3 car = vec3(truckAt.x, truckAt.z + 1.2, truckAt.y) - cameraPosition;
    float car2 = dot(car, car);
    if (dot(look, look) < 0.64 * car2 + 1.9 * 1.9) {
        float share = dot(look, car) / max(car2, 0.0001);
        float veil = (1.0 - smoothstep(1.1, 1.9, length(look - car * share))) * step(0.0, share) * (1.0 - smoothstep(0.62, 0.80, share)) * smoothstep(0.9, 1.4, vWorld.y - truckAt.z);
        if (veil * 0.9 > noise) discard;
    }
    vec3 ray = look / range;
    float px = range * pixelCone;
    vec3 n = normalize(vNormalW);
    vec4 m = landMask(vWorld.xz);
    vec3 half_ = normalize(sunDir - ray);
    vec3 albedo;
    vec3 through = vec3(0.0);
    float open = 1.0;
    float gloss = 0.0;
    float soft = 0.06;
    float bias = 0.05;
    float wrapL = 0.0;
    if (kind < 0.5) {
        // Retain near detail but prefilter leaves smaller than a pixel.
        vec4 t = texture2D(leaves, vPart, mix(-0.9, -0.18, smoothstep(16.0, 68.0, range)));
        vec2 g = fwidth(vPart) * vec2(2048.0, 2048.0);
        float lod = max(0.0, log2(max(g.x, g.y)));
        // Up close leaves have hard edges; only far off is a pixel partly leaf.
        float a = mix((t.a - 0.42) / max(fwidth(t.a), 0.02) + 0.5, t.a * 1.15, smoothstep(1.2, 3.8, lod));
        if (a < 0.04 + 0.92 * noise) discard;
        vec3 side = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (dot(side, ray) > 0.0) side = -side;
        // A spray seen edge on would be a straight spike.
        if (-dot(side, ray) < 0.10 + 0.22 * noise) discard;
        vec2 tilt = (t.rg - 0.5) * 2.0;
        vec3 across = normalize(cross(side, vec3(0.0, 1.0, 0.01)));
        vec3 leaf = normalize(side * 0.40 + across * tilt.x * 1.25 + cross(across, side) * tilt.y * 1.25);
        // Each lump of the crown shades as one round mass; single leaves only ruffle it.
        float lump = mix(smoothstep(0.30, 1.0, vLump), 1.0, 0.45 * smoothstep(15.0, 70.0, range));
        n = normalize(leaf * mix(0.60, 0.26, smoothstep(12.0, 80.0, range)) + n);
        float bright = t.b;
        float tip = smoothstep(0.35, 1.0, vDeep) * (0.35 + 0.65 * bright) * (0.35 + 0.65 * lump);
        albedo = mix(toneLow, toneHigh, tip);
        albedo = mix(albedo, toneOther, smoothstep(0.62, 0.95, vSeed.x) * 0.8);
        albedo *= (0.40 + 0.92 * bright * bright) * (0.82 + 0.36 * vSeed.z);
        through = glowing * (0.35 + 0.65 * bright) * (0.75 + 0.5 * vSeed.y);
        open = (0.30 + 0.70 * exp(-vWay.y * thick * 0.7)) * (0.42 + 0.58 * lump);
        gloss = 0.035;
        soft = 0.16 + px * 1.2;
        bias = 0.16 + px;
        wrapL = 0.28;
    } else if (kind < 1.5) {
        float up = sat(vPart.x);
        float head = vPart.y;
        n = normalize((dot(n, ray) > 0.0 ? -n : n) * 0.5 + vec3(0.0, 1.0, 0.0));
        albedo = mix(toneLow, toneHigh, smoothstep(0.0, 0.75, up));
        albedo = mix(albedo, toneOther, head * smoothstep(0.5, 0.75, up));
        albedo *= (0.72 + 0.56 * vSeed.x) * (0.55 + 0.72 * vLump);
        // The odd green blade among the dry ones.
        albedo = mix(albedo, albedo * vec3(0.62, 0.86, 0.55), smoothstep(0.55, 0.9, vSeed.y) * (1.0 - up) * (1.0 - head));
        through = glowing * (0.3 + 0.7 * up);
        open = mix(0.36, 1.0, smoothstep(0.0, 0.6, up));
        soft = 0.09;
        bias = 0.11;
        wrapL = 0.35;
    } else {
        // Bark and stone take a scan laid on by world direction.
        vec3 w = pow(abs(n), vec3(4.0));
        w /= w.x + w.y + w.z;
        float s = kind < 2.5 ? 0.9 : 0.55;
        vec2 a = vWorld.zy * s;
        vec2 b = vWorld.xy * s + 0.37;
        vec2 c = vWorld.xz * s + 0.71;
        vec3 t = texture2D(skinColor, a).rgb * w.x + texture2D(skinColor, b).rgb * w.z + texture2D(skinColor, c).rgb * w.y;
        vec4 f = texture2D(skinRelief, a) * w.x + texture2D(skinRelief, b) * w.z + texture2D(skinRelief, c) * w.y;
        n = normalize(n + (vec3(0.0, f.y, f.x) * 2.0 - vec3(0.0, 1.0, 1.0)) * w.x + (vec3(f.x, f.y, 0.0) * 2.0 - vec3(1.0, 1.0, 0.0)) * w.z * 0.9);
        float k = luma(t) * 2.4;
        albedo = mix(toneLow, toneHigh, sat(k * 0.8 + vSeed.x * 0.4 - 0.2)) * (0.45 + 0.85 * k);
        if (kind > 2.5) {
            albedo = mix(albedo, toneOther * (0.5 + 0.7 * k), smoothstep(0.55, 0.85, vSeed.y));
            float bed = speckle(vec2(vWorld.y * 7.0 + 0.6 * vSeed.x, vSeed.z * 30.0));
            albedo *= 0.75 + 0.45 * bed;
            // Red dust settles on top, creek damp darkens the foot.
            albedo = mix(albedo, vec3(0.46, 0.20, 0.12) * (0.6 + 0.6 * k), smoothstep(0.55, 0.95, n.y) * 0.45);
        }
        open = f.z * mix(0.55, 1.0, sat(n.y * 0.5 + 0.6));
        bias = 0.05;
    }
    float sun = m.r;
    vec4 stand = groundCover(vWorld.xz, 1.0);
    // Low in a thicket little sky is left; tops stand clear of it.
    open *= mix(mix(0.30, 1.0, stand.g), 1.0, sat(vWay.z / 4.5));
    quick = kind < 1.5;
    if (sun > 0.0) sun *= objectSun(vWorld + n * 0.03, soft, bias, noise, 1.0);
    if (kind < 0.5) {
        float past = exp(-vWay.x * thick);
        sun *= mix(past, 1.0, 0.34);
        through *= 0.5 + 0.5 * past;
    }
    float facing = sat((dot(n, sunDir) + wrapL) / (1.0 + wrapL));
    float behind = pow(sat(dot(ray, sunDir) * 0.5 + 0.5), 3.0);
    vec3 direct = sunLight * sun * (albedo * facing + through * (0.42 + 0.58 * behind) * open + gloss * ggx(sat(dot(n, half_)), 0.5));
    vec3 warm = bounce(vWorld.xz, m.r) * sat(0.5 - 0.5 * n.y) * (0.35 + 0.65 * open);
    vec3 rest = (albedo * (kind < 1.5 ? 1.35 : 1.0) + through * 0.55) * (skyLight(n) * m.g * open + warm);
    gl_FragColor = finish(direct, rest);
    // Plants keep how far they bend in the wind here, above 1, not their share of
    // sunlight: 1 to 2 for grass and shrubs, 3 to 4 for trees. It must stay smooth,
    // since multisampling averages it. steady.frag reads it.
    gl_FragColor.a = 1.0 + sqrt(min(1.0, abs(vBend) / 0.45)) + (vBend < 0.0 ? 2.0 : 0.0);
}
