// The sky as a panorama. The lower half is sunlit red ground.
uniform vec3 groundGlow;
varying vec2 vUv;
void main() {
    float a = (vUv.x - 0.5) * 6.2831853;
    float e = (vUv.y - 0.5) * 3.14159265;
    vec3 d = vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e));
    vec3 c = d.y > 0.0 ? skyColour(d) : mix(skyColour(normalize(vec3(d.x, 0.004, d.z))), groundGlow, smoothstep(0.0, -0.10, d.y));
    gl_FragColor = vec4(min(c, vec3(60.0)), 1.0);
}
