uniform sampler2D plateDepth;
uniform vec2 clip;
uniform vec2 grid;
varying vec2 vPart;
varying vec3 vWorld;
varying vec2 vLook;
varying float vKind;
float deepAt(float d) { return clip.x * clip.y / (clip.x + d * (clip.y - clip.x)); }
void main() {
    float r = length(vPart);
    if (r > 1.0) discard;
    float there = deepAt(textureLod(plateDepth, gl_FragCoord.xy * grid, 0.0).r);
    float here = deepAt(gl_FragCoord.z);
    float soft = vKind < 1.5 ? 0.02 : 0.45;
    float a = vLook.x * clamp((there - here) / soft + (vKind < 1.5 ? 1.0 : 0.0), 0.0, 1.0);
    if (a <= 0.002) discard;
    float sun = landMask(vWorld.xz).r * objectSun(vWorld, 0.1, 0.05, vLook.y, 1.0);
    vec3 sky = skyLight(vec3(0.0, 1.0, 0.0));
    // Near the ground most shade light has bounced off red soil.
    vec3 bounced = luma(sky) * vec3(1.30, 0.92, 0.70);
    vec3 c;
    if (vKind < 0.5) {
        // A drop is mostly sky and glint, stained by silt.
        a *= smoothstep(1.0, 0.45, r);
        c = vec3(0.40, 0.27, 0.18) * (sunLight * sun * 0.55 + sky * 0.9);
        c += sunLight * sun * smoothstep(0.45, 0.0, length(vPart - vec2(0.2, 0.35))) * 0.10;
    } else if (vKind < 1.5) {
        a *= smoothstep(1.0, 0.7, r);
        c = vec3(0.27, 0.130, 0.078) * (sunLight * sun * 0.7 + bounced * 0.9);
    } else {
        float n = volume(vec3(vPart * 1.7 + vLook.y * 40.0, vLook.y * 91.0)) * 0.6 + volume(vec3(vPart * 4.3 + vLook.y * 17.0, vLook.y * 33.0)) * 0.4;
        a *= smoothstep(1.0, 0.1, r + (0.5 - n) * 1.1);
        vec3 tint = vKind < 2.5 ? vec3(0.46, 0.235, 0.150) : vec3(0.47, 0.335, 0.235);
        c = tint * (sunLight * sun * 0.6 + (vKind < 2.5 ? bounced * 0.42 : mix(sky, bounced, 0.5) * 0.9));
        if (vKind < 2.5) a *= 0.22 + 0.78 * sun;
    }
    gl_FragColor = vec4(c, a);
}
