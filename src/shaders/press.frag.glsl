// Rolls the tyres over the ground. Red: height, metres, below zero in the track
// and above it in the soil squeezed out beside. Green: lugs. Blue: rolled over.
uniform sampler2D before;
uniform vec2 middle;      // centre of the sheet, in texels of land
uniform vec2 oldMiddle;
uniform vec4 strokes[4];  // each wheel's path this frame: from, to
uniform vec4 marks[4];    // depth, unused, metres rolled, touching
uniform vec4 ways[4];     // which way each wheel points
varying vec2 vUv;
const float SIZE = 2048.0;
void main() {
    vec2 t = floor(vUv * SIZE);
    vec2 cell = middle + mod(t - middle + SIZE * 0.5, SIZE) - SIZE * 0.5;
    vec2 off = cell - oldMiddle;
    vec4 c = any(greaterThanEqual(off, vec2(SIZE * 0.5))) || any(lessThan(off, vec2(-SIZE * 0.5))) ? vec4(0.0) : texelFetch(before, ivec2(t), 0);
    vec2 at = (cell + 0.5) * 0.025;
    for (int i = 0; i < 4; i++) {
        if (marks[i].w < 0.5) continue;
        vec2 q = at - strokes[i].zw;
        vec2 way = ways[i].xy;
        float s = dot(q, way);
        float v = dot(q, vec2(-way.y, way.x));
        vec2 path = strokes[i].zw - strokes[i].xy;
        float run = dot(path, way);
        float low = min(0.0, -run);
        float high = max(0.0, -run);
        if (abs(v) > 0.5 || s < low - 0.2 || s > high + 0.2) continue;
        float crumb = speckle(at * 11.0);
        float v_ = abs(v) + (speckle(at * 7.0) - 0.5) * 0.035;
        float inside = smoothstep(low - 0.15, low - 0.09, s) * (1.0 - smoothstep(high + 0.09, high + 0.15, s));
        float lane = (1.0 - smoothstep(0.118, 0.150, v_)) * inside;
        float d = marks[i].x;
        c.r = mix(c.r, min(c.r, -d * (0.86 + 0.28 * speckle(at * 3.1))), lane);
        float berm = smoothstep(0.125, 0.180, v_) * (1.0 - smoothstep(0.20, 0.34, v_)) * inside;
        if (c.r > -0.004) c.r = max(c.r, berm * d * 0.62 * (0.25 + 1.0 * crumb));
        // Lugs in two staggered rows, slanting outwards.
        float u = (marks[i].z + s + abs(v) * 0.45 + (v > 0.0 ? 0.0425 : 0.0)) / 0.085;
        float lug = smoothstep(0.18, 0.42, abs(fract(u) - 0.5) * 2.0) * smoothstep(0.004, 0.016, abs(v));
        c.g = mix(c.g, lug, lane);
        c.b = max(c.b, lane);
    }
    gl_FragColor = c;
}
