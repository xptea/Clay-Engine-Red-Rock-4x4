#define PI 3.14159265
uniform float clock;
uniform float tick;
uniform vec3 sunDir;
uniform vec3 sunLight;     // radiance of a white card facing the sun
uniform sampler2D grain;
uniform sampler2D envSoft; // sky light, already gathered over the hemisphere
uniform sampler2D mask;    // sun past the ridges, open sky, damp, green
uniform sampler2D cover;   // what plants do to the ground's light: sun let through, open sky, straw, green
uniform sampler2D sunNear; // depth from the sun: close and sharp, redrawn each frame
uniform sampler2D sunClose; // the truck alone, finest of all, redrawn each frame
uniform vec4 closeEye;
uniform sampler2D sunWide; // the same for the wider valley, redrawn as the truck moves on
uniform vec4 nearEye;      // sun camera position, half width
uniform vec4 wideEye;
uniform vec3 sunRight;
uniform vec3 sunUp;
uniform vec2 sunReach;     // depth range of each map

float sat(float v) { return clamp(v, 0.0, 1.0); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// Interleaved gradient noise, turned every frame so the temporal pass can average it.
float dots(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))) + 0.61803399 * mod(tick, 256.0)); }
float volume(vec3 p) {
    vec3 i = floor(p);
    vec3 f = p - i;
    f = f * f * (3.0 - 2.0 * f);
    vec2 two = textureLod(grain, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0, 0.0).yx;
    return mix(two.x, two.y, f.z);
}
// Flat noise. src/world/shared.ts holds the same function for the physics.
float speckle(vec2 p) {
    vec2 i = floor(p);
    vec2 f = p - i;
    f = f * f * (3.0 - 2.0 * f);
    return textureLod(grain, (i + f + 0.5) / 256.0, 0.0).g;
}
// Wind at a place and time, as a fraction of how far a thing can bend: gusts roll
// down the canyon, everything leans with them and swings back. slow is 1 for
// trees. The anti-aliasing calls this too, to follow what moved.
vec3 wind(vec2 p, float t, float slow) {
    vec2 blow = vec2(0.80, 0.60);
    float gust = 0.62 * speckle(p * 0.035 - blow * t * 0.22) + 0.38 * speckle(p * 0.11 - blow * t * 0.55 + 7.3);
    gust = smoothstep(0.24, 0.76, gust);
    float rate = mix(2.7, 1.35, slow);
    float k = mix(1.15, 0.30, slow);
    float swing = 0.17 * sin(t * rate - dot(p, vec2(0.9, 0.5)) * k) + 0.07 * sin(t * rate * 1.71 - dot(p, vec2(0.4, 1.3)) * k + 2.0);
    float across = 0.11 * sin(t * rate * 0.83 + dot(p, vec2(-0.7, 1.1)) * k);
    float force = 0.28 + 0.72 * gust;
    float along = 0.08 + 0.52 * gust + force * swing;
    return vec3(blow.x * along - blow.y * across * force, -0.30 * along * along, blow.y * along + blow.x * across * force);
}
// Metres a point on a plant can bend: nothing at the root, most at the tips.
float bend(vec3 p, vec4 crown, float size) {
    if (crown.w <= 0.0) return 0.0;
    float up = max(0.0, p.y) / (crown.x + crown.z);
    float out_ = min(1.0, length(p.xz) / crown.y);
    return min(crown.w * size * pow(up, 1.5) * (0.65 + 0.35 * out_), 0.45);
}
float fbm(vec3 p) { return (0.5 * volume(p) + 0.25 * volume(p * 2.03 + 11.7) + 0.125 * volume(p * 4.09 + 3.1) + 0.0625 * volume(p * 8.2 + 7.9)) / 0.9375; }
vec2 equirect(vec3 d) { return vec2(atan(d.z, d.x) / (2.0 * PI) + 0.5, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / PI); }
vec3 skyLight(vec3 n) { return textureLod(envSoft, equirect(n), 0.0).rgb; }
vec4 landMask(vec2 at) { return textureLod(mask, clamp(at / 2048.0 + 0.5, 0.001, 0.999), 0.0); }

// Leaves and grass take four samples in place of twelve; the temporal pass evens them out.
bool quick = false;
float cast(sampler2D map, vec4 lamp, float reach, vec3 p, float soft, float bias, float turn) {
    vec3 q = p - lamp.xyz;
    vec2 uv = vec2(dot(q, sunRight), dot(q, sunUp)) / lamp.w * 0.5 + 0.5;
    float z = 1.0 - (dot(q, -sunDir) - bias - 1.0) / (reach - 1.0);
    float c = cos(turn);
    float s = sin(turn);
    // The sun is a disc: the farther off whatever blocks it, the softer the edge.
    float gap = 0.0;
    float found = 0.0;
    float search = max(soft, 0.12);
    if (!quick) for (int i = 0; i < 4; i++) {
        float a = float(i) * 2.39996 + 1.0;
        vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 4.0);
        float there = textureLod(map, uv + vec2(o.x * c - o.y * s, o.x * s + o.y * c) * search / lamp.w * 0.5, 0.0).r;
        if (there > z) { gap += there - z; found += 1.0; }
    }
    float reach_ = found > 0.0 ? clamp(gap / found * reach * 0.016, soft, 0.45) : soft;
    float lit = 0.0;
    float most = quick ? 4.0 : 8.0;
    for (int i = 0; i < 8; i++) {
        if (float(i) >= most) break;
        float a = float(i) * 2.39996;
        vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / most);
        lit += step(textureLod(map, uv + vec2(o.x * c - o.y * s, o.x * s + o.y * c) * reach_ / lamp.w * 0.5, 0.0).r, z);
    }
    return lit / most;
}
float edgeOf(vec3 p, vec4 lamp) { vec3 q = p - lamp.xyz; return max(abs(dot(q, sunRight)), abs(dot(q, sunUp))) / lamp.w; }
vec4 groundCover(vec2 at, float lod) { return textureLod(cover, clamp(at / 2048.0 + 0.5, 0.001, 0.999), lod); }
// Warm light thrown up by sunlit red ground nearby. Shaded ground throws none.
vec3 bounce(vec2 at, float sunny) {
    float open = textureLod(cover, clamp(at / 2048.0 + 0.5, 0.001, 0.999), 3.5).r;
    return sunLight * vec3(0.200, 0.098, 0.056) * sunDir.y * open * open * (0.25 + 0.75 * sunny);
}
// Sun reaching a point past trees, rocks and the truck. far is what to believe
// where the maps end.
float objectSun(vec3 p, float soft, float bias, float noise, float far) {
    float turn = noise * 6.2832;
    float c = edgeOf(p, closeEye);
    if (c < 0.80) return cast(sunClose, closeEye, sunReach.x, p, soft, bias, turn);
    if (c < 0.97) return mix(cast(sunClose, closeEye, sunReach.x, p, soft, bias, turn), cast(sunNear, nearEye, sunReach.x, p, soft, bias, turn), smoothstep(0.80, 0.97, c));
    float n = edgeOf(p, nearEye);
    float w = smoothstep(0.70, 0.97, n);
    float a = w < 1.0 ? cast(sunNear, nearEye, sunReach.x, p, soft, bias, turn) : 0.0;
    if (w <= 0.0) return a;
    float e = edgeOf(p, wideEye);
    float b = e < 0.99 ? cast(sunWide, wideEye, sunReach.y, p, max(soft, 0.16), bias + 0.12, turn) : far;
    return mix(a, mix(b, far, smoothstep(0.60, 0.98, e)), w);
}
float ggx(float nh, float rough) { float a = rough * rough; float d = nh * nh * (a * a - 1.0) + 1.0; return a * a / (PI * d * d); }
vec3 encode(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
// Alpha carries the share of light that came straight from the sun, so contact
// shadows and occlusion can each dim the right part.
vec4 finish(vec3 direct, vec3 rest) { float a = luma(direct); float b = luma(rest); return vec4(max(direct + rest, 0.0), 0.02 + 0.96 * a / max(1e-5, a + b)); }
