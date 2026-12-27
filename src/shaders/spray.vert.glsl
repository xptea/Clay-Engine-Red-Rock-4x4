// One drop, clod or puff, turned to the camera and drawn out along its path.
attribute vec4 spot;       // where, size
attribute vec4 pace;       // velocity, kind: 0 drop, 1 clod, 2 dust, 3 spume
attribute vec2 look;       // opacity, seed
varying vec2 vPart;
varying vec3 vWorld;
varying vec2 vLook;
varying float vKind;
void main() {
    vec3 toEye = normalize(cameraPosition - spot.xyz);
    vec3 way = pace.xyz * (pace.w < 0.5 ? 0.030 : pace.w < 1.5 ? 0.012 : 0.0);
    vec3 across = way - toEye * dot(way, toEye);
    float far = length(across);
    vec3 up = far > spot.w * 0.1 ? across / far : vec3(0.0, 1.0, 0.0);
    vec3 side = normalize(cross(up, toEye));
    up = cross(toEye, side);
    vec3 p = spot.xyz + side * position.x * spot.w + up * position.y * (spot.w + far);
    vPart = position.xy * 2.0;
    vWorld = p;
    vLook = look;
    vKind = pace.w;
    gl_Position = look.x > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(0.0, 0.0, -2.0, 1.0);
}
