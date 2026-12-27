uniform vec2 nudge;
#ifdef PLANT_BATCH
attribute vec3 plantRoot;
attribute vec3 plantSpin;
#endif
uniform vec4 band;       // where this level of detail begins and ends, and half the blend at each
uniform vec4 crown;      // middle height, reach across, reach up, sway
uniform float pixelCone;
uniform vec4 truckAt;    // grass bows away from the truck: x, z, y, reach
varying float vLump;
varying float vBend;     // how far it can bend, metres; below zero for trees, which swing slowly
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec2 vPart;
varying vec4 vSeed;
varying float vDeep;
varying float vShare;
varying vec3 vWay;       // metres of crown towards the sun, metres of crown overhead, height above the root
float through(vec3 o, vec3 way) {
    float a = dot(way, way);
    float b = dot(o, way);
    float d = b * b - a * (dot(o, o) - 1.0);
    return d <= 0.0 ? 0.0 : max(0.0, (sqrt(d) - b) / a);
}
void main() {
#ifdef PLANT_BATCH
    vec3 origin = plantRoot;
    mat3 basis = mat3(vec3(plantSpin.x, 0.0, -plantSpin.y), vec3(0.0, plantSpin.z, 0.0), vec3(plantSpin.y, 0.0, plantSpin.x));
    float size = plantSpin.z;
#else
    vec3 origin = modelMatrix[3].xyz;
    mat3 basis = mat3(modelMatrix);
    float size = length(modelMatrix[1].xyz);
#endif
    float gap = distance(origin, cameraPosition);
    vShare = smoothstep(band.x - band.z, band.x + band.z, gap) + smoothstep(band.y - band.w, band.y + band.w, gap);
    // A fixed cell can straddle several bands. Reject whole instances before
    // evaluating wind, crown lighting and twig movement.
    if (vShare <= 0.0 || vShare >= 2.0) {
        gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
        return;
    }
    // Use one distance per clump. Testing a waving vertex independently can
    // clip a blade's tip and leave its base connected to the clip plane.
    float usual = max(0.0002, mod(floor(uv.y / 512.0), 128.0) * 0.0002 * size);
    float least = 0.55 * gap * pixelCone;
    if (kind > 0.5 && kind < 1.5 && usual <= least * (floor(uv.y / 65536.0) / 128.0)) {
        gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
        return;
    }
    vSeed = vec4(textureLod(grain, (floor(origin.xz * 3.0) + 0.5) / 256.0, 0.0).rgb, size);
    vec3 world = basis * position + origin;
    vNormalW = normalize(basis * normal);
    vLump = floor(uv.x) / 15.0;
    float h = max(0.0, position.y);
    vDeep = 0.0;
    vWay = vec3(0.0, 0.0, h * size);
    float slow = step(1.0, crown.x);
    float far = bend(position, crown, size);
    vec3 blown = (kind < 0.5 || far > 0.0) ? wind(world.xz, clock, slow) : vec3(0.0);
    vPart = kind < 0.5 ? fract(uv) : uv;
    if (kind < 0.5) {
        // Only leaves use the two paths through the crown.
        vec3 radii = vec3(crown.y, crown.z, crown.y);
        vec3 out_ = (position - vec3(0.0, crown.x, 0.0)) / radii;
        vDeep = min(1.2, length(out_));
        vec3 toSun = vec3(dot(sunDir, normalize(basis[0])), sunDir.y, dot(sunDir, normalize(basis[2])));
        vWay.xy = vec2(through(out_ * 0.96, toSun / radii), through(out_ * 0.96, vec3(0.0, 1.0, 0.0) / radii)) * size;
        // Leaves tremble on their twigs, more in a gust.
        float beat = clock * (0.9 + 0.5 * vSeed.x) + vSeed.y * 6.28 + (origin.x + origin.z) * 0.05;
        float shiver = 0.010 * (0.3 + length(blown.xz)) * min(1.0, h);
        world += vec3(sin(beat * 6.1 + position.z * 7.0), sin(beat * 7.3 + position.x * 9.0 + position.z * 5.0), sin(beat * 5.3 + position.x * 7.0)) * shiver;
    }
    world += blown * far;
    vBend = slow > 0.5 ? -far : far;
    if (kind > 0.5 && kind < 1.5) {
        // The blade's own half width, which side of it this is, and its turn to be dropped.
        float bits = uv.y;
        float half_ = mod(floor(bits / 4.0), 128.0) * 0.0002 * size;
        // No blade is drawn thinner than a pixel. Fewer stand in for the rest, so a
        // clump keeps its weight and its edges can be smoothed.
        vec2 side = normalize(vec2(-vNormalW.z, vNormalW.x) + 1e-5);
        world.xz += side * (mod(floor(bits / 2.0), 2.0) * 2.0 - 1.0) * max(0.0, least * clamp(1.3 * half_ / usual, 0.25, 1.0) - half_);
        vLump = fract(floor(bits / 65536.0) * 0.377);
        vPart = vec2(uv.x, mod(bits, 2.0));
        vec2 q = world.xz - truckAt.xy;
        float d = length(q);
        float push = (1.0 - smoothstep(0.75, 1.45, d)) * h * size * step(abs(origin.y - truckAt.z), 2.0);
        world.xz += q / max(d, 0.1) * push * 0.55;
        world.y -= push * 0.72;
    }
    vWorld = world;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    gl_Position.xy += nudge * gl_Position.w;
}
