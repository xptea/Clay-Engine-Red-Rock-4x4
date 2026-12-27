uniform sampler2D plateDepth;
uniform vec4 contact;    // occlusion radius per metre away, most, shadow length per metre, thickness
float zAt(vec2 uv) { return reach(textureLod(plateDepth, uv, 0.0).r); }
vec3 at(vec2 uv) { return rayAt(uv) * zAt(uv); }
void main() {
    float d = textureLod(plateDepth, vUv, 0.0).r;
    if (d <= 0.0) { gl_FragColor = vec4(1.0); return; }
    float z = reach(d);
    vec3 p = rayAt(vUv) * z;
    vec3 l = at(vUv - vec2(texel.x, 0.0)) - p;
    vec3 r = at(vUv + vec2(texel.x, 0.0)) - p;
    vec3 b = at(vUv - vec2(0.0, texel.y)) - p;
    vec3 t = at(vUv + vec2(0.0, texel.y)) - p;
    vec3 dx = abs(dot(l, eyeForward)) < abs(dot(r, eyeForward)) ? -l : r;
    vec3 dy = abs(dot(b, eyeForward)) < abs(dot(t, eyeForward)) ? -b : t;
    vec3 n = normalize(cross(dx, dy));
    vec3 v = -normalize(p);
    float noise = dots(gl_FragCoord.xy);
    float noise2 = fract(noise * 7.31 + 0.37);

    // Horizon search along two directions through the pixel.
    float world = min(contact.y, z * contact.x);
    float radius = world / (z * lens.y) * 0.5;
    float open = 0.0;
    for (int s = 0; s < 2; s++) {
        float a = (float(s) + noise) * 1.5707963;
        vec2 dir = vec2(cos(a) * lens.y / lens.x, sin(a));
        vec3 side = eyeRight * cos(a) + eyeUp * sin(a);
        vec3 axis = normalize(cross(side, v));
        vec3 flat_ = n - axis * dot(n, axis);
        float len = length(flat_);
        vec3 tangent = normalize(cross(v, axis));
        float tilt = sign(dot(tangent, flat_)) * acos(clamp(dot(flat_, v) / max(1e-4, len), -1.0, 1.0));
        float h[2];
        for (int e = 0; e < 2; e++) {
            float way = e == 0 ? -1.0 : 1.0;
            float best = cos(tilt + way * 1.5707963);
            float ground = best;
            for (int i = 0; i < 5; i++) {
                float f = (float(i) + 0.3 + 0.7 * noise2) / 5.0;
                vec2 uv = vUv + dir * way * radius * f * f + sign(way) * dir * texel.y;
                vec3 q = at(clamp(uv, vec2(0.0), vec2(1.0))) - p;
                float dist = length(q);
                float fall = sat(1.0 - dist / world);
                best = max(best, mix(ground, dot(q, v) / max(1e-4, dist), sqrt(fall)));
            }
            h[e] = way * acos(clamp(best, -1.0, 1.0));
        }
        float ca = cos(tilt);
        float sa = sin(tilt);
        open += len * 0.25 * ((ca + 2.0 * h[0] * sa - cos(2.0 * h[0] - tilt)) + (ca + 2.0 * h[1] * sa - cos(2.0 * h[1] - tilt)));
    }
    open = sat(open * 0.5);

    // Short march toward the sun for the contact shadows no map can hold.
    float lit = 1.0;
    if (sunDir.y > -0.05 && contact.z > 0.0) {
        float stretch = min(z * contact.z, 40.0);
        vec3 from = p + n * z * 0.0012;
        for (int i = 0; i < 14; i++) {
            float f = (float(i) + noise) / 14.0;
            vec3 q = from + sunDir * stretch * f * f;
            vec2 uv = filmAt(q + eye);
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
            float mine = dot(q, eyeForward);
            float gap = mine - zAt(uv);
            if (gap > z * 0.0010 && gap < stretch * contact.w) { lit = 0.0; break; }
        }
    }
    gl_FragColor = vec4(open, lit, 0.0, 1.0);
}
