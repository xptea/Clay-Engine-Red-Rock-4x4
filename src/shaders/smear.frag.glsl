// Motion blur along each pixel's own velocity: the camera's from depth, a
// moving object's from the motion target.
uniform sampler2D plate;
uniform sampler2D plateDepth;
uniform sampler2D motion;
uniform vec3 oldEye;
uniform vec3 oldRight;
uniform vec3 oldUp;
uniform vec3 oldForward;
uniform vec2 oldLens;
uniform float shutter;
vec2 speed(vec2 uv) {
    vec4 own = textureLod(motion, uv, 0.0);
    if (own.a > 0.5) return own.xy;
    vec3 q = eye + rayAt(uv + nudge * 0.5) * reach(textureLod(plateDepth, uv, 0.0).r) - oldEye;
    float z = dot(q, oldForward);
    if (z <= 0.0) return vec2(0.0);
    return uv - (vec2(dot(q, oldRight), dot(q, oldUp)) / (z * oldLens) * 0.5 + 0.5);
}
void main() {
    float spin = dots(gl_FragCoord.xy + 5.0) - 0.5;
    vec2 mine = speed(vUv) * shutter;
    // Fast neighbours smear over this pixel too.
    vec2 v = mine;
    for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854;
        vec2 o = speed(vUv + vec2(cos(a), sin(a)) * texel * 14.0) * shutter;
        if (dot(o, o) > dot(v, v)) v = o;
    }
    float len = length(v / texel);
    vec3 c = textureLod(plate, vUv, 0.0).rgb;
    if (len < 0.6) { gl_FragColor = vec4(c, 1.0); return; }
    v *= min(1.0, 60.0 / len);
    float z0 = textureLod(plateDepth, vUv, 0.0).r;
    float own = length(mine / texel);
    vec3 sum = c;
    float total = 1.0;
    for (int i = 0; i < 14; i++) {
        float f = (float(i) + 0.5 + spin) / 14.0 - 0.5;
        vec2 uv = vUv + v * f;
        if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) continue;
        float there = length(speed(uv) * shutter / texel);
        float far = abs(f) * len;
        float front = textureLod(plateDepth, uv, 0.0).r > z0 * 1.02 ? there : own;
        float w = smoothstep(far - 1.5, far + 1.5, max(front, min(own, there)));
        sum += textureLod(plate, uv, 0.0).rgb * w;
        total += w;
    }
    gl_FragColor = vec4(sum / total, 1.0);
}
