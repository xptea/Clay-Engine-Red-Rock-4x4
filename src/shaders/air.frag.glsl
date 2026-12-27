// Puts sky behind the land, small fair-weather clouds in it, and air in front.
uniform sampler2D plate;
uniform sampler2D plateDepth;
uniform sampler2D occlusion;
uniform sampler2D motion;
uniform sampler2D env;
uniform vec3 haze;        // blue per metre, dust per metre, dust height
float puff(vec3 p) {
    vec3 q = vec3(p.x + clock * 5.0, p.y, p.z + clock * 2.0);
    float up = (p.y - 1500.0) / 420.0;
    // Bend the coverage map, or its grid shows as square clouds.
    q.xz += (vec2(fbm(q * 0.0017), fbm(q * 0.0017 + 31.0)) - 0.5) * 900.0;
    float where = volume(vec3(q.xz * 0.00115, 1.0)) * 0.65 + volume(vec3(q.xz * 0.0028, 5.0)) * 0.35;
    float lump = fbm(q * vec3(0.0030, 0.0042, 0.0030));
    float shape = smoothstep(0.0, 0.10, up) * (1.0 - up * up);
    return sat((where - 0.71) * 2.6 * shape + (lump - 0.58) * 2.2 * shape - 0.06);
}
void main() {
    vec4 c = texelFetch(plate, ivec2(gl_FragCoord.xy), 0);
    c.a = c.a >= 1.0 ? 0.5 : sat((c.a - 0.02) / 0.96);
    float d = textureLod(plateDepth, vUv, 0.0).r;
    vec3 ray = rayAt(vUv);
    float stretch = length(ray);
    vec3 dir = ray / stretch;
    float m = dot(dir, sunDir);
    vec3 horizon = textureLod(env, equirect(normalize(vec3(dir.x, 0.035, dir.z))), 0.0).rgb;
    vec3 tint;
    if (d <= 0.0) {
        tint = textureLod(env, equirect(normalize(vec3(dir.x, max(dir.y, 0.010), dir.z))), 0.0).rgb * vec3(0.34, 0.56, 0.90);
        tint += sunLight * (smoothstep(0.99996, 0.99999, m) * 200.0 + pow(sat(m), 600.0) * 0.8);
        if (dir.y > 0.03) {
            float a = 1500.0 / dir.y;
            float b = 1920.0 / dir.y;
            float through = 1.0;
            vec3 glow = vec3(0.0);
            float spin = dots(gl_FragCoord.xy + 13.0);
            float gap = (b - a) / 30.0;
            for (int i = 0; i < 30 && through > 0.03; i++) {
                vec3 p = dir * (a + gap * (float(i) + spin));
                float q = puff(p);
                if (q <= 0.0) continue;
                float shade = puff(p + sunDir * 70.0) + puff(p + sunDir * 170.0);
                float part = exp(-q * min(gap, 260.0) * 0.022);
                float lit = exp(-shade * 1.5);
                vec3 glowing = sunLight * (0.17 + 0.62 * lit) * (0.62 + 0.38 * sat((p.y - 1500.0) / 260.0)) + skyLight(vec3(0.0, 1.0, 0.0)) * (0.35 + 0.4 * sat((p.y - 1500.0) / 420.0));
                glow += through * (1.0 - part) * glowing;
                through *= part;
            }
            // Thin high streaks.
            vec2 w = dir.xz / dir.y;
            float wisp = smoothstep(0.56, 0.86, fbm(vec3(w.x * 0.9 + w.y * 0.35, w.y * 3.4 - w.x * 0.8, 6.0))) * smoothstep(0.05, 0.25, dir.y);
            tint = mix(tint, sunLight * 0.75, wisp * 0.22);
            float fade = smoothstep(0.03, 0.10, dir.y);
            tint = mix(tint, tint * through + glow, fade);
        }
    } else {
        float range = reach(d) * stretch;
        vec2 o = textureLod(occlusion, vUv, 0.0).rg;
        // Glass shows what is behind it, but does not take its contact shadows.
        float own = texelFetch(motion, ivec2(gl_FragCoord.xy), 0).a;
        if (own > 0.5 && own < 0.9) o = vec2(1.0);
        vec3 self = c.rgb / (c.rgb + 0.6);
        vec3 ao = mix(vec3(o.x), vec3(1.0), self * 0.3 * o.x);
        tint = c.rgb * (c.a * o.y + (1.0 - c.a) * ao);
        vec3 p = eye + dir * range;
        float thin = haze.y * (1.0 - exp(-max(1.0, abs(p.y - eye.y)) / haze.z)) / (max(1.0, abs(p.y - eye.y)) / haze.z) * exp(-max(0.0, min(p.y, eye.y)) / haze.z);
        vec3 dim = vec3(0.45, 0.62, 0.85) * haze.x + thin;
        vec3 part = exp(-dim * range);
        vec3 glow = horizon * vec3(0.78, 0.76, 0.72) + sunLight * 0.10 * pow(sat(m * 0.5 + 0.5), 6.0);
        tint = tint * part + glow * (1.0 - part);
    }
    // Next frame's water reads the depth from alpha.
    gl_FragColor = vec4(min(max(tint, 0.0), vec3(200.0)), d);
}
