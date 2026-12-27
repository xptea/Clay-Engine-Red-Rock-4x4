// Slope of the near land: normal x and z, then how far it sits below its surroundings.
varying vec2 vUv;
float take(ivec2 p) { return fieldAt(p).r; }
void main() {
    ivec2 p = ivec2(vUv * 2048.0);
    float l = take(p - ivec2(1, 0)), r = take(p + ivec2(1, 0)), u = take(p - ivec2(0, 1)), b = take(p + ivec2(0, 1));
    float lu = take(p - ivec2(1)), rb = take(p + ivec2(1)), ru = take(p + ivec2(1, -1)), lb = take(p + ivec2(-1, 1));
    float gx = ((r - l) * 2.0 + (ru - lu) + (rb - lb)) / 8.0;
    float gz = ((b - u) * 2.0 + (lb - lu) + (rb - ru)) / 8.0;
    vec3 n = normalize(vec3(-gx, 1.0, -gz));
    float wide = 0.0;
    for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; wide += take(p + ivec2(round(vec2(cos(a), sin(a)) * 5.0))); }
    gl_FragColor = vec4(n.x, n.z, clamp((wide / 8.0 - take(p)) / 5.0, -1.0, 1.0), 1.0);
}
