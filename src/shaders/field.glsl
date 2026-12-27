// The land around the trail, one texel a metre: height, distance right of the
// trail, distance from the creek's edge, water level.
uniform sampler2D field;
// Rows past 2048 hold the far land, 12 m a step, four values to a texel.
const float HALF = 1024.0;
const float FAR_HALF = 6144.0;
vec4 fieldAt(ivec2 p) { return texelFetch(field, clamp(p, ivec2(0), ivec2(2047)), 0); }
vec4 fieldLinear(vec2 at) {
    vec2 q = at + HALF - 0.5;
    ivec2 i = ivec2(floor(q));
    vec2 f = q - floor(q);
    return mix(mix(fieldAt(i), fieldAt(i + ivec2(1, 0)), f.x), mix(fieldAt(i + ivec2(0, 1)), fieldAt(i + ivec2(1, 1)), f.x), f.y);
}
// Quadratic B-spline: smooth enough to stand on.
vec4 fieldSmooth(vec2 at) {
    vec2 q = at + HALF - 0.5;
    vec2 c = floor(q + 0.5);
    vec2 f = q - c;
    ivec2 i = ivec2(c);
    vec3 wx = vec3(0.5 * (0.5 - f.x) * (0.5 - f.x), 0.75 - f.x * f.x, 0.5 * (0.5 + f.x) * (0.5 + f.x));
    vec3 wy = vec3(0.5 * (0.5 - f.y) * (0.5 - f.y), 0.75 - f.y * f.y, 0.5 * (0.5 + f.y) * (0.5 + f.y));
    vec4 h = vec4(0.0);
    for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) h += wx[a + 1] * wy[b + 1] * fieldAt(i + ivec2(a, b));
    return h;
}
float farAt(ivec2 p) {
    p = clamp(p, ivec2(0), ivec2(1023));
    vec4 c = texelFetch(field, ivec2(p.x / 2, 2048 + p.y / 2), 0);
    int k = p.x % 2 + (p.y % 2) * 2;
    return k == 0 ? c.r : k == 1 ? c.g : k == 2 ? c.b : c.a;
}
float farHeight(vec2 at) {
    vec2 q = (at + FAR_HALF) / 12.0 - 0.5;
    ivec2 i = ivec2(floor(q));
    vec2 f = q - floor(q);
    return mix(mix(farAt(i), farAt(i + ivec2(1, 0)), f.x), mix(farAt(i + ivec2(0, 1)), farAt(i + ivec2(1, 1)), f.x), f.y);
}
float nearShare(vec2 at) { vec2 e = abs(at) / HALF; return 1.0 - smoothstep(0.95, 0.995, max(e.x, e.y)); }
// Clods along the edges of the ruts: seen, but too small to feel.
float clods(vec2 at, float d) {
    float t = abs(abs(d) - 0.80);
    float band = smoothstep(0.13, 0.26, t) * (1.0 - smoothstep(0.40, 0.85, t));
    float a = speckle(at * 5.3 + 3.0);
    float b = speckle(at * 13.0 + 11.0);
    return (smoothstep(0.42, 0.85, a) * 0.055 + smoothstep(0.45, 0.8, b) * 0.022) * (0.25 + 0.75 * band) * (1.0 - smoothstep(1.7, 2.6, abs(d)));
}
// Distance to the nearest crack between drying plates of mud, and a tone per plate.
vec2 plates(vec2 p) {
    vec2 cell = floor(p);
    float a = 9.0;
    float b = 9.0;
    float tone = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = cell + vec2(float(x), float(y));
        vec3 r = textureLod(grain, (g + 0.5) / 256.0, 0.0).rgb;
        float d = length(g + 0.15 + 0.7 * r.rg - p);
        if (d < a) { b = a; a = d; tone = r.b; } else b = min(b, d);
    }
    return vec2(b - a, tone);
}
// Wheel ruts and trodden lumps. src/world/land.ts holds the same function.
float ruts(vec2 at, float d) {
    float a = abs(d);
    if (a > 2.6) return 0.0;
    float t = abs(a - 0.80);
    float deep = 0.035 + 0.17 * smoothstep(0.45, 0.72, speckle(at * 0.052));
    float lane = 1.0 - smoothstep(0.10, 0.30, t);
    float crumbs = speckle(at * 2.3);
    float berm = smoothstep(0.17, 0.31, t) * (1.0 - smoothstep(0.34, 0.60, t));
    float lumps = (speckle(at * 0.93 + 31.0) - 0.5) * 0.07;
    return (berm * deep * (0.15 + 0.85 * crumbs) - lane * deep + lumps) * (1.0 - smoothstep(1.9, 2.6, a));
}
