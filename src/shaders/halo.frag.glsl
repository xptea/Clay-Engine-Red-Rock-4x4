// One step of the bloom pyramid. mode 0 shrinks, mode 1 grows and adds.
uniform sampler2D plate;
uniform sampler2D under;
uniform vec2 grid;
uniform float mode;
varying vec2 vUv;
vec3 take(vec2 o) { return min(textureLod(plate, vUv + o * grid, 0.0).rgb, vec3(60.0)); }
void main() {
    if (mode < 0.5) {
        vec3 c = take(vec2(0.0)) * 0.125;
        c += (take(vec2(-1.0, -1.0)) + take(vec2(1.0, -1.0)) + take(vec2(-1.0, 1.0)) + take(vec2(1.0, 1.0))) * 0.125;
        c += (take(vec2(-2.0, 0.0)) + take(vec2(2.0, 0.0)) + take(vec2(0.0, -2.0)) + take(vec2(0.0, 2.0))) * 0.0625;
        c += (take(vec2(-2.0, -2.0)) + take(vec2(2.0, -2.0)) + take(vec2(-2.0, 2.0)) + take(vec2(2.0, 2.0))) * 0.03125;
        gl_FragColor = vec4(c, 1.0);
        return;
    }
    vec3 c = take(vec2(0.0)) * 4.0;
    c += (take(vec2(-1.0, 0.0)) + take(vec2(1.0, 0.0)) + take(vec2(0.0, -1.0)) + take(vec2(0.0, 1.0))) * 2.0;
    c += take(vec2(-1.0, -1.0)) + take(vec2(1.0, -1.0)) + take(vec2(-1.0, 1.0)) + take(vec2(1.0, 1.0));
    gl_FragColor = vec4(mix(textureLod(under, vUv, 0.0).rgb, c / 16.0, 0.62), 1.0);
}
