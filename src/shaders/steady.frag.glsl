uniform sampler2D plate;
uniform sampler2D plateDepth;
uniform sampler2D motion;
uniform sampler2D raw;     // the scene as drawn; alpha says what bends in the wind
uniform vec2 grid;         // one pixel of the screen; texel is one of the scene
uniform float oldClock;
uniform sampler2D past;
uniform vec3 oldEye;
uniform vec3 oldRight;
uniform vec3 oldUp;
uniform vec3 oldForward;
uniform vec2 oldLens;
uniform float fresh;

// Temporal anti-aliasing. Each frame samples a slightly different point inside
// every pixel; this follows the point back to last frame and averages.
vec3 squash(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 expand(vec3 c) { return c / max(0.002, 1.0 - max(c.r, max(c.g, c.b))); }
vec3 split(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), 0.5 * (c.r - c.b), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 join(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
vec3 now(vec2 uv) { return split(squash(textureLod(plate, uv, 0.0).rgb)); }
vec3 was(vec2 uv) { return textureLod(past, uv, 0.0).rgb; }
vec3 sharpPast(vec2 uv) {
    vec2 at = uv / grid;
    vec2 mid = floor(at - 0.5) + 0.5;
    vec2 f = at - mid;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
    vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2;
    vec2 a = (mid - 1.0) * grid;
    vec2 b = (mid + w2 / w12) * grid;
    vec2 c = (mid + 2.0) * grid;
    vec3 sum = was(vec2(b.x, a.y)) * w12.x * w0.y + was(vec2(a.x, b.y)) * w0.x * w12.y
             + was(b) * w12.x * w12.y + was(vec2(c.x, b.y)) * w3.x * w12.y + was(vec2(b.x, c.y)) * w12.x * w3.y;
    float total = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
    return max(sum / total, 0.0);
}
void main() {
    vec3 mean = vec3(0.0);
    vec3 square = vec3(0.0);
    vec3 blend = vec3(0.0);
    float weight = 0.0;
    float nearest = 0.0;
    vec2 closest = vUv;
    vec2 shift = nudge * 0.5 / texel;
    vec2 spot = vUv / texel;
    vec2 base = floor(spot) + 0.5;
    float trust = 0.0;
    float part = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        vec2 tap = (base + o) * texel;
        vec3 c = now(tap);
        mean += c;
        square += c * c;
        vec2 d = base - spot + o - shift;
        float w = exp(-2.2 * dot(d, d));
        blend += c * w;
        weight += w;
        trust = max(trust, w);
        float z = textureLod(plateDepth, tap, 0.0).r;
        part = max(part, texelFetch(raw, clamp(ivec2(base + o), ivec2(0), textureSize(raw, 0) - 1), 0).a);
        if (z > nearest) { nearest = z; closest = tap; }
    }
    vec3 fine = blend / weight;
    mean /= 9.0;
    vec3 spread = sqrt(max(vec3(0.0), square / 9.0 - mean * mean));
    vec3 q = eye + rayAt(vUv + nudge * 0.5) * reach(nearest) - oldEye;
    // Plants: undo what the wind did since the last frame.
    if (part > 1.0) {
        float slow = step(2.5, part);
        float far = min(1.0, part - 1.0 - slow * 2.0);
        far = max(far, 0.0);
        far *= far * 0.45;
        vec2 p = (eye + rayAt(closest) * reach(nearest)).xz;
        p -= wind(p, clock, slow).xz * far;
        q += (wind(p, oldClock, slow) - wind(p, clock, slow)) * far;
    }
    float oldZ = dot(q, oldForward);
    vec2 oldUv = vec2(dot(q, oldRight), dot(q, oldUp)) / (oldZ * oldLens) * 0.5 + 0.5;
    vec4 own = textureLod(motion, closest, 0.0);
    if (own.a > 0.5) oldUv = vUv - own.xy;
    vec3 result = fine;
    if (fresh < 0.5 && oldZ > 0.0 && oldUv.x > 0.0 && oldUv.y > 0.0 && oldUv.x < 1.0 && oldUv.y < 1.0) {
        // The sharp filter would etch the clouds' noise into a lattice.
        vec3 kept = split(squash(nearest <= 0.0 ? was(oldUv) : sharpPast(oldUv)));
        // Moving parts keep only about three frames: grass and leaves uncover each
        // other so fast that older ones smear. Four samples a pixel make up for it.
        // Still parts of the picture may lean on their history for longer, which
        // is what keeps far windows, needles and rock from sparkling.
        float pace = length((vUv - oldUv) / grid);
        vec3 span = spread * mix(2.4, 1.15, smoothstep(0.3, 5.0, pace)) + 0.0012;
        // Clouds are drawn with noise that only settles over many frames.
        if (nearest <= 0.0) span = span * 1.6 + 0.002;
        vec3 off = (kept - mean) / span;
        float far = max(abs(off.x), max(abs(off.y), abs(off.z)));
        if (far > 1.0) kept = mean + (kept - mean) / far;
        // With fewer lines than the screen, most frames say little about this pixel.
        float say = texel.y > grid.y * 1.01 ? mix(0.25, 1.0, trust) : 1.0;
        // Distant foliage shifts by a fraction of a pixel in the wind. Give
        // it more samples during travel, backing off again on quick pans.
        float distant = smoothstep(20.0, 65.0, reach(nearest)) * (1.0 - smoothstep(4.0, 12.0, pace));
        float moving = part > 1.0 ? mix(0.35, 0.18, distant) : 0.24;
        result = mix(kept, fine, mix(0.055, moving, smoothstep(0.0, 2.5, pace)) * say);
    }
    gl_FragColor = vec4(expand(max(join(result), 0.0)), 1.0);
}
