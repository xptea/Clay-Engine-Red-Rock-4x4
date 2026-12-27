// Single scattering through air, haze and ozone, with a cheap second bounce.
uniform vec3 skySun;
uniform float skyPower;
uniform float skyHaze;
uniform float skyEye;
uniform vec3 duskTop;      // extra glow for twilight and night
uniform vec3 duskLow;
uniform vec3 duskWarm;
uniform vec3 skyTint;
const float EARTH = 6371000.0;
const vec3 RAY = vec3(5.8e-6, 13.5e-6, 33.1e-6);
const vec3 OZONE = vec3(0.65e-6, 1.88e-6, 0.085e-6);
vec3 airAt(float h) { return vec3(exp(-h / 8000.0), exp(-h / 1200.0), max(0.0, 1.0 - abs(h - 25000.0) / 15000.0)); }
float shellExit(vec3 p, vec3 d, float r) {
    float b = dot(p, d);
    float c = dot(p, p) - r * r;
    float q = b * b - c;
    return q < 0.0 ? -1.0 : -b + sqrt(q);
}
vec3 sunThrough(vec3 p) {
    float reach = shellExit(p, skySun, EARTH + 60000.0);
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 8; i++) {
        float f = (float(i) + 0.5) / 8.0;
        float t = reach * f * f;
        float h = length(p + skySun * t) - EARTH;
        if (h < -2000.0) return vec3(0.0);
        sum += airAt(max(h, 0.0)) * (2.0 * f / 8.0) * reach;
    }
    return exp(-(RAY * sum.x + 4.4e-6 * skyHaze * sum.y + OZONE * sum.z));
}
vec3 atmosphere(vec3 dir) {
    vec3 d = normalize(vec3(dir.x, max(dir.y, -0.02), dir.z));
    vec3 p = vec3(0.0, EARTH + skyEye, 0.0);
    float reach = shellExit(p, d, EARTH + 60000.0);
    float ground = dot(p, d) < 0.0 ? shellExit(p, d, EARTH) : -1.0;
    vec3 depth = vec3(0.0);
    vec3 blue = vec3(0.0);
    vec3 white = vec3(0.0);
    vec3 again = vec3(0.0);
    for (int i = 0; i < 24; i++) {
        float f = (float(i) + 0.5) / 24.0;
        float t = reach * f * f;
        float step_ = 2.0 * f / 24.0 * reach;
        vec3 q = p + d * t;
        vec3 air = airAt(max(0.0, length(q) - EARTH));
        depth += air * step_;
        vec3 through = exp(-(RAY * depth.x + 4.4e-6 * skyHaze * depth.y + OZONE * depth.z));
        vec3 sun = sunThrough(q) * through * step_;
        blue += sun * air.x;
        white += sun * air.y;
        again += through * step_ * air.x * exp(-RAY * 30000.0 * exp(-max(0.0, skySun.y) * 9.0));
    }
    float m = dot(d, skySun);
    float g = 0.80;
    float ray = 0.0597 * (1.0 + m * m);
    float mie = 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * m, 1.5);
    vec3 sky = blue * RAY * ray + white * 4.4e-6 * skyHaze * mie + again * RAY * 0.010 * smoothstep(-0.12, 0.25, skySun.y);
    return sky * skyPower * 3.14159265 * skyTint;
}
vec3 skyColour(vec3 dir) {
    float up = clamp(dir.y, 0.0, 1.0);
    vec3 c = atmosphere(dir);
    c += mix(duskLow, duskTop, pow(up, 0.55));
    c += duskWarm * exp(-up * 9.0) * pow(0.5 + 0.5 * dot(normalize(dir.xz + 1e-5), normalize(skySun.xz)), 2.0);
    return c;
}
