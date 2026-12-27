// Cosine-gathers the panorama for diffuse light.
uniform sampler2D source;
varying vec2 vUv;
vec2 wrap(vec3 d) { return vec2(atan(d.z, d.x) / 6.2831853 + 0.5, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265); }
void main() {
    float a = (vUv.x - 0.5) * 6.2831853;
    float e = (vUv.y - 0.5) * 3.14159265;
    vec3 n = vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e));
    vec3 t = normalize(cross(abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), n));
    vec3 b = cross(n, t);
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 384; i++) {
        float u = (float(i) + 0.5) / 384.0;
        float p = float(i) * 2.3999632;
        float r = sqrt(u);
        vec3 d = t * cos(p) * r + b * sin(p) * r + n * sqrt(1.0 - u);
        sum += min(textureLod(source, wrap(d), 0.0).rgb, vec3(14.0));
    }
    sum /= 384.0;
    // Shade in a red canyon is far less blue than the bare sky: walls and ground
    // on every side throw warm light back.
    float grey = dot(sum, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor = vec4(mix(vec3(grey), sum, 0.62) * vec3(1.04, 1.0, 0.95) * 1.90, 1.0);
}
