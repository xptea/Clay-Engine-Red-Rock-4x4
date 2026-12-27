uniform vec2 nudge;
// One patch of the quadtree: 64 x 64 cells with a skirt that hides seams.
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
float tall(vec2 at, float cell) {
    float share = nearShare(at);
    if (share >= 1.0 && cell < 1.3) {
        vec4 f = fieldSmooth(at);
        float h = f.r;
        if (cell < 0.5) h += ruts(at, f.g) * (1.0 - smoothstep(0.25, 0.5, cell)) + pressed(at).r * (1.0 - smoothstep(0.08, 0.22, cell));
        return f.b < 4.0 ? max(h, f.a) : h;
    }
    float o = (share > 0.0 ? cell : max(cell, 12.0)) * 0.30;
    vec2 a = at + vec2(o, o * 0.4);
    vec2 b = at - vec2(o, o * 0.4);
    if (share <= 0.0) return 0.5 * (farHeight(a) + farHeight(b));
    vec4 f = 0.5 * (fieldLinear(a) + fieldLinear(b));
    float h = f.b < 4.0 ? max(f.r, f.a) : f.r;
    return share >= 1.0 ? h : mix(0.5 * (farHeight(a) + farHeight(b)), h, share);
}
void main() {
    vec2 g = (position.xz + 0.5) * 66.0 - 1.0;
    vec2 k = clamp(floor(g + 0.5), 0.0, 64.0);
    float size = length(modelMatrix[0].xyz);
    vec2 at = modelMatrix[3].xz + (k / 64.0 - 0.5) * size;
    float cell = size / 64.0;
    float h = tall(at, cell);
    // Odd points slide onto the coarser surface before a patch gives way to it.
    float gap = distance(vec3(at.x, h, at.y), cameraPosition) * modelMatrix[1].y / size;
    float melt = smoothstep(1.45, 1.92, gap);
    vec2 odd = mod(k, 2.0);
    if (melt > 0.0 && odd.x + odd.y > 0.5) h = mix(h, 0.5 * (tall(at - odd * cell, cell * 2.0) + tall(at + odd * cell, cell * 2.0)), melt);
    bool skirt = any(lessThan(g, vec2(-0.5))) || any(greaterThan(g, vec2(64.5)));
    vWorld = vec3(at.x, h, at.y);
    if (skirt) h -= cell * 6.0;
    vCell = cell;
    gl_Position = projectionMatrix * viewMatrix * vec4(at.x, h, at.y, 1.0);
    gl_Position.xy += nudge * gl_Position.w;
}
