uniform vec2 nudge;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLocal;
varying vec3 vLocalNormal;
void main() {
    vLocal = position;
    vLocalNormal = normal;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
    gl_Position.xy += nudge * gl_Position.w;
}
