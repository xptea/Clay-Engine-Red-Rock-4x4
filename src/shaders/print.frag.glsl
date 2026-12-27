uniform sampler2D plate;
uniform sampler2D halo;
uniform float exposure;
uniform float bloom;
uniform vec3 shadowTint;
uniform vec3 lightTint;
uniform vec3 look;       // contrast, saturation, vignette
uniform float fade;
uniform float sharpen;
vec3 aces(vec3 c) {
    c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
    vec3 a = c * (c + 0.0245786) - 0.000090537;
    vec3 b = c * (0.983729 * c + 0.4329510) + 0.238081;
    c = a / b;
    return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
vec3 squash(vec3 c) { return c / (1.0 + c); }
void main() {
    vec3 c = textureLod(plate, vUv, 0.0).rgb;
    // Sharpen in a compressed range so bright edges never ring.
    vec3 s = squash(c * exposure);
    vec3 l = squash(textureLod(plate, vUv - vec2(texel.x, 0.0), 0.0).rgb * exposure);
    vec3 r = squash(textureLod(plate, vUv + vec2(texel.x, 0.0), 0.0).rgb * exposure);
    vec3 b = squash(textureLod(plate, vUv - vec2(0.0, texel.y), 0.0).rgb * exposure);
    vec3 t = squash(textureLod(plate, vUv + vec2(0.0, texel.y), 0.0).rgb * exposure);
    vec3 lo = min(s, min(min(l, r), min(b, t)));
    vec3 hi = max(s, max(max(l, r), max(b, t)));
    s = clamp(s + (s * 4.0 - l - r - b - t) * sharpen, lo, hi);
    c = s / max(vec3(0.002), 1.0 - s);
    c = mix(c, textureLod(halo, vUv, 0.0).rgb * exposure, bloom);

    vec2 e = vUv - 0.5;
    c *= mix(1.0, smoothstep(1.05, 0.25, length(e * vec2(1.25, 1.0))), look.z);
    c = aces(c * 1.25);
    float y = luma(c);
    c = mix(vec3(y), c, look.y);
    c *= mix(shadowTint, lightTint, smoothstep(0.0, 0.75, y));
    c = mix(c, c * c * (3.0 - 2.0 * c), look.x);
    c = encode(max(c, 0.0));
    float speck = hash12(gl_FragCoord.xy + mod(tick, 61.0) * 7.13) + hash12(gl_FragCoord.yx + mod(tick, 53.0) * 3.7) - 1.0;
    c += speck * (0.010 * (1.0 - 0.6 * y) + 0.0025);
    gl_FragColor = vec4(c * fade, 1.0);
}
